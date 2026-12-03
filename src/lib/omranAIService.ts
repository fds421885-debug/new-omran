import {
  PlatformAIConfig,
  DEFAULT_AI_CONFIG,
  AIGroupKeyAllocation,
  GOOGLE_GEMINI_MODELS,
  AIUsageMetrics,
  DEFAULT_AI_USAGE_METRICS
} from '../types';
import { ApiConfig } from './apiConfig';
import { doc, setDoc } from 'firebase/firestore';

export function sanitizeGeminiModelName(modelName?: string): string {
  if (!modelName) return 'gemini-3.8-flash';
  const m = modelName.trim().toLowerCase();
  if (
    m === 'gemini-2.5-flash' ||
    m === 'gemini-1.5-flash' ||
    m === 'gemini-2.0-flash' ||
    m === 'gemini-flash' ||
    m === 'gemini-2.5-pro' ||
    m === 'gemini-1.5-pro' ||
    m === 'gemini-2.0-pro'
  ) {
    return 'gemini-3.8-flash';
  }
  if (m === 'gemini-2.0-flash-lite' || m === 'gemini-flash-lite' || m === 'gemini-lite') {
    return 'gemini-3.1-flash-lite';
  }
  return modelName.trim();
}

export interface GenerateContentOptions {
  prompt: string;
  systemInstruction?: string;
  role?: 'supervisors' | 'teachers' | 'public_placement' | 'assistant' | 'developer';
  userId?: string;
  complexId?: string;
  halaqahId?: string;
  modelOverride?: string;
  temperature?: number;
  maxOutputTokens?: number;
  jsonMode?: boolean;
}

export class OmranAIService {
  private static cachedConfig: PlatformAIConfig | null = null;
  private static usageMetrics: AIUsageMetrics | null = null;
  private static listeners: Array<(config: PlatformAIConfig) => void> = [];
  private static usageListeners: Array<(metrics: AIUsageMetrics) => void> = [];

  /**
   * Subscribe to AI Config updates across the platform
   */
  static subscribe(listener: (config: PlatformAIConfig) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  /**
   * Subscribe to real-time AI Usage & Quota updates
   */
  static subscribeUsage(listener: (metrics: AIUsageMetrics) => void): () => void {
    this.usageListeners.push(listener);
    return () => {
      this.usageListeners = this.usageListeners.filter(l => l !== listener);
    };
  }

  private static notifyListeners(config: PlatformAIConfig) {
    this.listeners.forEach(l => {
      try {
        l(config);
      } catch (e) {
        console.warn('[OmranAIService] Listener notification error:', e);
      }
    });
  }

  private static notifyUsageListeners(metrics: AIUsageMetrics) {
    this.usageListeners.forEach(l => {
      try {
        l(metrics);
      } catch (e) {
        console.warn('[OmranAIService] Usage listener notification error:', e);
      }
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('omran:ai-usage-updated', { detail: metrics }));
    }
  }

  private static readonly USAGE_STORAGE_KEY = 'omran_ai_usage_metrics_v1';

  private static getLocalDateKey(): string {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private static readStoredUsageMetrics(): AIUsageMetrics | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(this.USAGE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return parsed as AIUsageMetrics;
      }
    } catch {
      // Ignore storage access/parse errors
    }
    return null;
  }

  private static writeStoredUsageMetrics(metrics: AIUsageMetrics): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(this.USAGE_STORAGE_KEY, JSON.stringify(metrics));
    } catch {
      // Ignore storage quota/private mode errors
    }
  }

  /**
   * Compute 100% accurate daily, remaining, percentage, and rolling 60s RPM bounds
   */
  static getComputedUsageStats(metricsInput?: AIUsageMetrics | null) {
    const metrics = metricsInput || this.getUsageMetrics();
    const now = Date.now();
    const dailyLimit = Math.max(1, Number(metrics.dailyLimit) || 1500);
    const requestsToday = Math.max(0, Number(metrics.dailyRequestsCount ?? metrics.requestsToday) || 0);
    const remainingToday = Math.max(0, dailyLimit - requestsToday);
    const rpmLimit = Math.max(1, Number(metrics.rpmLimit) || 15);
    const activeTimestamps = Array.isArray(metrics.recentTimestamps)
      ? metrics.recentTimestamps.filter(t => typeof t === 'number' && t <= now && now - t < 60000)
      : [];
    const rpmUsed = activeTimestamps.length;
    const rpmRemaining = Math.max(0, rpmLimit - rpmUsed);
    const rawPct = requestsToday === 0 ? 0 : (requestsToday / dailyLimit) * 100;
    const percentUsed = requestsToday === 0 ? 0 : Math.min(100, Math.round(rawPct));
    const percentUsedBar = requestsToday === 0 ? 0 : Math.min(100, Math.max(1, Math.round(rawPct * 10) / 10));
    const percentRemaining = Math.max(0, 100 - percentUsed);

    return {
      dailyLimit,
      requestsToday,
      remainingToday,
      rpmLimit,
      rpmUsed,
      rpmRemaining,
      percentUsed,
      percentUsedBar,
      percentRemaining,
      isNearLimit: percentUsed >= 85,
      isDailyExceeded: requestsToday >= dailyLimit,
      isRpmExceeded: rpmUsed >= rpmLimit,
      tier: metrics.tier || 'free',
      totalAllTimeRequests: Math.max(0, Number(metrics.totalAllTimeRequests) || 0)
    };
  }

  /**
   * Get current AI Usage and Limit metrics (persisted in localStorage with automatic daily reset)
   */
  static getUsageMetrics(): AIUsageMetrics {
    const todayStr = this.getLocalDateKey();
    const source = this.usageMetrics || this.readStoredUsageMetrics();
    let metrics: AIUsageMetrics = source
      ? { ...DEFAULT_AI_USAGE_METRICS, ...source }
      : { ...DEFAULT_AI_USAGE_METRICS, date: todayStr };

    const hadDateReset = metrics.date !== todayStr;
    if (hadDateReset) {
      metrics = {
        ...DEFAULT_AI_USAGE_METRICS,
        tier: metrics.tier || 'free',
        dailyLimit: Math.max(1, Number(metrics.dailyLimit) || 1500),
        rpmLimit: Math.max(1, Number(metrics.rpmLimit) || 15),
        tpmLimit: Math.max(1000, Number(metrics.tpmLimit) || 1000000),
        totalAllTimeRequests: Math.max(0, Number(metrics.totalAllTimeRequests) || 0),
        dailyRequestsCount: 0,
        requestsToday: 0,
        recentTimestamps: [],
        rollingRequestsCount: 0,
        date: todayStr
      };
    }

    const now = Date.now();
    const prevTimestampLen = Array.isArray(metrics.recentTimestamps) ? metrics.recentTimestamps.length : 0;
    const cleanedTimestamps = (metrics.recentTimestamps || []).filter(
      t => typeof t === 'number' && t <= now && now - t < 60000
    );

    metrics.dailyRequestsCount = Math.max(0, Number(metrics.dailyRequestsCount) || 0);
    metrics.requestsToday = metrics.dailyRequestsCount;
    metrics.recentTimestamps = cleanedTimestamps;
    metrics.rollingRequestsCount = cleanedTimestamps.length;

    this.usageMetrics = metrics;
    if (hadDateReset || cleanedTimestamps.length !== prevTimestampLen || !source) {
      this.writeStoredUsageMetrics(metrics);
    }
    return metrics;
  }

  /**
   * Record a new AI Request and update the rolling RPM/RPD quota
   */
  static recordUsage(): AIUsageMetrics {
    const current = this.getUsageMetrics();
    const now = Date.now();
    const updatedTimestamps = [
      ...(current.recentTimestamps || []).filter(t => typeof t === 'number' && t <= now && now - t < 60000),
      now
    ];
    const nextDailyCount = Math.max(0, Number(current.dailyRequestsCount) || 0) + 1;

    const updated: AIUsageMetrics = {
      ...current,
      dailyRequestsCount: nextDailyCount,
      requestsToday: nextDailyCount,
      totalAllTimeRequests: Math.max(0, Number(current.totalAllTimeRequests) || 0) + 1,
      recentTimestamps: updatedTimestamps,
      rollingRequestsCount: updatedTimestamps.length,
      lastRequestAt: new Date().toISOString()
    };

    this.usageMetrics = updated;
    this.writeStoredUsageMetrics(updated);
    this.notifyUsageListeners(updated);
    return updated;
  }

  /**
   * Reset today's usage counter manually
   */
  static resetDailyUsage(): AIUsageMetrics {
    const current = this.getUsageMetrics();
    const todayStr = this.getLocalDateKey();
    const updated: AIUsageMetrics = {
      ...current,
      dailyRequestsCount: 0,
      requestsToday: 0,
      recentTimestamps: [],
      rollingRequestsCount: 0,
      date: todayStr
    };
    this.usageMetrics = updated;
    this.writeStoredUsageMetrics(updated);
    this.notifyUsageListeners(updated);
    return updated;
  }

  /**
   * Update AI Tier and Limit
   */
  static setTierOrLimit(tier: 'free' | 'pay_as_you_go' | 'custom', customLimit?: number): AIUsageMetrics {
    const current = this.getUsageMetrics();
    let dailyLimit = 1500;
    let rpmLimit = 15;
    let tpmLimit = 1000000;

    if (tier === 'pay_as_you_go') {
      dailyLimit = 50000;
      rpmLimit = 1000;
      tpmLimit = 4000000;
    } else if (tier === 'custom' && customLimit && customLimit > 0) {
      dailyLimit = Math.max(1, Math.round(customLimit));
      rpmLimit = Math.max(15, Math.round(dailyLimit / 100));
    }

    const updated: AIUsageMetrics = {
      ...current,
      tier,
      dailyLimit,
      rpmLimit,
      tpmLimit
    };

    this.usageMetrics = updated;
    this.writeStoredUsageMetrics(updated);
    this.notifyUsageListeners(updated);
    return updated;
  }

  /**
   * Load AI Configuration directly from Cloud Firestore Server
   */
  static async loadConfig(): Promise<PlatformAIConfig> {
    let config: PlatformAIConfig = this.cachedConfig
      ? { ...this.cachedConfig }
      : { ...DEFAULT_AI_CONFIG };

    try {
      const { safeGetDoc, OmranDataService } = await import('./firebase');
      const activeDb = OmranDataService.getActiveDb() || OmranDataService.getCentralDb();
      const snap = await safeGetDoc(doc(activeDb, 'settings', 'ai_config'));
      if (snap && snap.exists()) {
        const cloudData = snap.data();
        if (cloudData) {
          config = {
            ...config,
            ...cloudData,
            rolePolicies: {
              ...config.rolePolicies,
              ...(cloudData.rolePolicies || {})
            },
            masterKeyPool: Array.isArray(cloudData.masterKeyPool)
              ? cloudData.masterKeyPool
              : config.masterKeyPool || [],
            complexKeyPools:
              cloudData.complexKeyPools && typeof cloudData.complexKeyPools === 'object'
                ? cloudData.complexKeyPools
                : config.complexKeyPools || {},
            activeComplexPoolKeyIds:
              cloudData.activeComplexPoolKeyIds && typeof cloudData.activeComplexPoolKeyIds === 'object'
                ? cloudData.activeComplexPoolKeyIds
                : config.activeComplexPoolKeyIds || {},
            autoRotateOnQuota: cloudData.autoRotateOnQuota !== false,
            groupAllocations: Array.isArray(cloudData.groupAllocations)
              ? cloudData.groupAllocations
              : config.groupAllocations
          };
        }
      }
    } catch (e) {
      // Non-blocking cloud fetch fallback to memory
    }

    config.masterModel = sanitizeGeminiModelName(config.masterModel);
    config.usageMetrics = this.getUsageMetrics();
    this.cachedConfig = config;
    return config;
  }

  /**
   * Save AI Configuration directly to Cloud Firestore (Active DB & Central DB)
   */
  static async saveConfig(updated: PlatformAIConfig): Promise<void> {
    this.cachedConfig = updated;

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('omran:ai-config-updated', { detail: updated }));
    }

    this.notifyListeners(updated);

    try {
      fetch(ApiConfig.getEndpoint('/api/gemini/sync-config'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: updated.masterApiKey,
          model: updated.masterModel,
          masterKeyPool: updated.masterKeyPool || [],
          activeMasterPoolKeyId: updated.activeMasterPoolKeyId || '',
          complexKeyPools: updated.complexKeyPools || {},
          activeComplexPoolKeyIds: updated.activeComplexPoolKeyIds || {},
          autoRotateOnQuota: updated.autoRotateOnQuota !== false
        })
      }).catch(() => {});
    } catch {}

    try {
      const { OmranDataService, cleanFirestoreData, emitCloudSyncEvent } = await import('./firebase');
      emitCloudSyncEvent('syncing', 'جاري حفظ إعدادات الذكاء الاصطناعي سحابياً...', 'ai_config');
      const activeDb = OmranDataService.getActiveDb();
      const centralDb = OmranDataService.getCentralDb();
      const dbs = [activeDb];
      if (centralDb !== activeDb) {
        dbs.push(centralDb);
      }

      const cleanComplexPools: Record<string, any[]> = {};
      if (updated.complexKeyPools && typeof updated.complexKeyPools === 'object') {
        for (const [cid, list] of Object.entries(updated.complexKeyPools)) {
          cleanComplexPools[cid] = (list || []).map(cleanFirestoreData);
        }
      }

      const payload = cleanFirestoreData({
        masterApiKey: updated.masterApiKey || '',
        masterModel: sanitizeGeminiModelName(updated.masterModel),
        isMasterEnabled: updated.isMasterEnabled !== false,
        masterKeyPool: (updated.masterKeyPool || []).map(cleanFirestoreData),
        activeMasterPoolKeyId: updated.activeMasterPoolKeyId || '',
        complexKeyPools: cleanComplexPools,
        activeComplexPoolKeyIds: updated.activeComplexPoolKeyIds || {},
        autoRotateOnQuota: updated.autoRotateOnQuota !== false,
        lastVerifiedAt: updated.lastVerifiedAt || new Date().toISOString(),
        lastVerifiedLatencyMs: updated.lastVerifiedLatencyMs || 0,
        lastVerifiedMessage: updated.lastVerifiedMessage || '',
        lastVerifiedModel: sanitizeGeminiModelName(updated.lastVerifiedModel || updated.masterModel),
        groupAllocations: (updated.groupAllocations || []).map(cleanFirestoreData),
        rolePolicies: updated.rolePolicies || DEFAULT_AI_CONFIG.rolePolicies,
        updatedAt: new Date().toISOString()
      });

      await Promise.all(
        dbs.map(async db => {
          try {
            await setDoc(doc(db, 'settings', 'ai_config'), payload, { merge: true });
          } catch (err) {
            console.warn('[OmranAIService] Firestore write notice:', err);
          }
        })
      );
      emitCloudSyncEvent('synced', 'تم حفظ إعدادات الذكاء الاصطناعي في السحابة ✓', 'ai_config');
    } catch (e) {
      console.warn('[OmranAIService] Cloud save notice:', e);
    }
  }

  /**
   * Test an API Key and Model directly or via server endpoint
   * Returns latency, response text, and verifies connectivity.
   */
  static async testApiKeyAndModel(
    apiKey: string,
    modelName: string,
    isScopedTest: boolean = false
  ): Promise<{
    success: boolean;
    latencyMs: number;
    responseText: string;
    error?: string;
  }> {
    const cleanKey = (apiKey || '').trim();
    const cleanModel = sanitizeGeminiModelName(modelName);

    if (!cleanKey) {
      return {
        success: false,
        latencyMs: 0,
        responseText: '',
        error: 'يرجى إدخال مفتاح Gemini API قبل بدء الاختبار'
      };
    }

    const startTime = performance.now();

    // Server-side proxy endpoint only (keeps API keys off direct browser requests to Google APIs)
    try {
      const serverRes = await fetch(ApiConfig.getEndpoint('/api/gemini/test-key'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: cleanKey, model: cleanModel, isScopedTest })
      });
      const latencyMs = Math.round(performance.now() - startTime);
      if (serverRes.ok) {
        const sData = await serverRes.json();
        if (sData?.success) {
          this.recordUsage();
          return {
            success: true,
            latencyMs: sData.latencyMs || latencyMs,
            responseText: sData.responseText || 'تم الاتصال بنجاح بمنظومة عمران القرآنية'
          };
        }
        return {
          success: false,
          latencyMs,
          responseText: '',
          error: sData?.error || 'فشل الاتصال بخدمة Google Gemini'
        };
      }
      const errData = await serverRes.json().catch(() => ({}));
      return {
        success: false,
        latencyMs,
        responseText: '',
        error: errData?.error || `فشل الاتصال بالخادم (كود ${serverRes.status})`
      };
    } catch (serverErr: any) {
      return {
        success: false,
        latencyMs: Math.round(performance.now() - startTime),
        responseText: '',
        error: `تعذر الوصول لخادم المنظومة: ${serverErr?.message || 'خطأ في الاتصال'}`
      };
    }
  }

  /**
   * Resolve which API key and model to use based strictly on person, halaqah, complex, or role.
   * Strict isolation: if any scoped allocation or group policy matches, NEVER fall back to Master Key.
   */
  static async resolveKeyAndModel(options: {
    role?: 'supervisors' | 'teachers' | 'public_placement' | 'assistant' | 'developer';
    userId?: string;
    complexId?: string;
    halaqahId?: string;
    requestedModel?: string;
  }): Promise<{
    apiKey: string;
    model: string;
    source: 'master' | 'group' | 'custom' | 'none';
    isAllowed: boolean;
    strictKeyOnly: boolean;
    matchedRuleName?: string;
    failureReason?: string;
  }> {
    const config = await this.loadConfig();
    const role = options.role || 'teachers';

    // Developer always has full master key access
    if (role === 'developer') {
      return {
        apiKey: (config.masterApiKey || '').trim(),
        model: sanitizeGeminiModelName(options.requestedModel || config.masterModel || 'gemini-3.8-flash'),
        source: 'master',
        isAllowed: true,
        strictKeyOnly: false
      };
    }

    const allocations = Array.isArray(config.groupAllocations) ? config.groupAllocations : [];

    // Helper for enforcing strict isolation when a dedicated allocation rule applies
    const evaluateStrictRule = (rule: AIGroupKeyAllocation, scopeLabel: string) => {
      const ruleKey = (rule.apiKey || '').trim();
      const ruleModel = sanitizeGeminiModelName(options.requestedModel || rule.model || config.masterModel || 'gemini-3.8-flash');
      if (!rule.isEnabled) {
        return {
          apiKey: '',
          model: ruleModel,
          source: 'group' as const,
          isAllowed: false,
          strictKeyOnly: true,
          matchedRuleName: rule.name,
          failureReason: `تم عزل مفتاح الذكاء الاصطناعي (${rule.name} - ${scopeLabel}) وهو معطل حالياً، ولا يتم الرجوع للمفتاح الرئيسي حفاظاً على عزل المفاتيح.`
        };
      }
      if (!ruleKey) {
        return {
          apiKey: '',
          model: ruleModel,
          source: 'group' as const,
          isAllowed: false,
          strictKeyOnly: true,
          matchedRuleName: rule.name,
          failureReason: `تم تخصيص قاعدة (${rule.name} - ${scopeLabel}) دون إدخال مفتاح API صالح، ولا يتم الرجوع للمفتاح الرئيسي حفاظاً على العزل.`
        };
      }
      return {
        apiKey: ruleKey,
        model: ruleModel,
        source: 'group' as const,
        isAllowed: true,
        strictKeyOnly: true,
        matchedRuleName: rule.name
      };
    };

    // Priority 1: Person-specific strict key rule (userId)
    if (options.userId) {
      const personRule = allocations.find(g => {
        const isPersonScope = g.scopeType === 'person' || (!g.scopeType && Array.isArray(g.assignedTeacherIds) && g.assignedTeacherIds.length > 0);
        return isPersonScope && Array.isArray(g.assignedTeacherIds) && g.assignedTeacherIds.includes(options.userId!);
      });
      if (personRule) {
        return evaluateStrictRule(personRule, 'تخصيص شخصي');
      }
    }

    // Priority 2: Halaqah-specific strict key rule (halaqahId)
    if (options.halaqahId && options.halaqahId !== 'all') {
      const halaqahRule = allocations.find(g => {
        const isHalaqahScope = g.scopeType === 'halaqah' || Boolean(g.halaqahId) || (Array.isArray(g.assignedHalaqahIds) && g.assignedHalaqahIds.length > 0);
        if (!isHalaqahScope) return false;
        return g.halaqahId === options.halaqahId || (Array.isArray(g.assignedHalaqahIds) && g.assignedHalaqahIds.includes(options.halaqahId!));
      });
      if (halaqahRule) {
        return evaluateStrictRule(halaqahRule, 'تخصيص حلقة');
      }
    }

    // Priority 3: Complex-specific strict key rule (complexId)
    if (options.complexId && options.complexId !== 'all') {
      const complexRule = allocations.find(g => {
        const isComplexScope =
          g.scopeType === 'complex' ||
          (!g.scopeType && g.targetRole === 'custom_group' && Boolean(g.complexId));
        return isComplexScope && g.complexId === options.complexId;
      });
      if (complexRule) {
        return evaluateStrictRule(complexRule, 'تخصيص مجمع');
      }
    }

    // Priority 3.5: Complex Unlimited Key Pool if present and active
    if (options.complexId && options.complexId !== 'all') {
      const complexPool = config.complexKeyPools?.[options.complexId] || [];
      const activeComplexPoolId = config.activeComplexPoolKeyIds?.[options.complexId];
      const preferredEntry =
        complexPool.find(k => k.id === activeComplexPoolId && k.status === 'active' && k.apiKey?.trim()) ||
        complexPool.find(k => k.status === 'active' && k.apiKey?.trim());
      if (preferredEntry) {
        return {
          apiKey: preferredEntry.apiKey.trim(),
          model: sanitizeGeminiModelName(options.requestedModel || config.masterModel || 'gemini-3.8-flash'),
          source: 'custom',
          isAllowed: true,
          strictKeyOnly: false,
          matchedRuleName: preferredEntry.label
        };
      }
    }

    // Priority 4: Role-level policy & role-scoped allocation
    const policyKey =
      role === 'supervisors'
        ? 'supervisors'
        : role === 'public_placement'
        ? 'publicPlacement'
        : role === 'assistant'
        ? 'assistant'
        : 'teachers';

    const policy = config.rolePolicies?.[policyKey] || 'master';

    if (policy === 'disabled') {
      return {
        apiKey: '',
        model: sanitizeGeminiModelName(config.masterModel || 'gemini-3.8-flash'),
        source: 'none',
        isAllowed: false,
        strictKeyOnly: true,
        failureReason: 'تم تعطيل صلاحية استخدام الذكاء الاصطناعي لهذه الفئة من قبل مبرمج المنظومة.'
      };
    }

    const matchingRoleRule = allocations.find(g => {
      const isRoleScope = !g.scopeType || g.scopeType === 'role';
      if (!isRoleScope) return false;
      if (g.targetRole !== role) return false;
      if (Array.isArray(g.assignedTeacherIds) && g.assignedTeacherIds.length > 0) return false;
      if (g.halaqahId || (Array.isArray(g.assignedHalaqahIds) && g.assignedHalaqahIds.length > 0)) return false;
      if (g.complexId && options.complexId && g.complexId !== options.complexId) return false;
      return true;
    });

    if (matchingRoleRule) {
      return evaluateStrictRule(matchingRoleRule, 'تخصيص فئة');
    }

    if (policy === 'group') {
      return {
        apiKey: '',
        model: sanitizeGeminiModelName(options.requestedModel || config.masterModel || 'gemini-3.8-flash'),
        source: 'none',
        isAllowed: false,
        strictKeyOnly: true,
        failureReason: 'سياسة هذه الفئة مضبوطة على المفتاح المخصص (Group Key) ولا يوجد مفتاح مفعل لها حالياً، ولضمان العزل لا يتم استخدام المفتاح الرئيسي.'
      };
    }

    // Default: use Master Key OR active Master Pool key
    if (!config.isMasterEnabled) {
      return {
        apiKey: '',
        model: sanitizeGeminiModelName(config.masterModel || 'gemini-3.8-flash'),
        source: 'none',
        isAllowed: false,
        strictKeyOnly: false,
        failureReason: 'مفتاح الذكاء الاصطناعي الرئيسي للمنصة معطل حالياً بواسطة المبرمج.'
      };
    }

    const masterPool = Array.isArray(config.masterKeyPool) ? config.masterKeyPool : [];
    const activeMasterEntry =
      masterPool.find(k => k.id === config.activeMasterPoolKeyId && k.status === 'active' && k.apiKey?.trim()) ||
      masterPool.find(k => k.status === 'active' && k.apiKey?.trim());
    const resolvedMasterKey = (config.masterApiKey || '').trim() || activeMasterEntry?.apiKey?.trim() || '';

    return {
      apiKey: resolvedMasterKey,
      model: sanitizeGeminiModelName(options.requestedModel || config.masterModel || 'gemini-3.8-flash'),
      source: 'master',
      isAllowed: true,
      strictKeyOnly: false
    };
  }

  /**
   * Unified Direct Content Generation via server proxy with strict key isolation
   */
  static async generateContent(
    options: GenerateContentOptions
  ): Promise<{ text: string; success: boolean; model: string; error?: string }> {
    const { apiKey, model, isAllowed, strictKeyOnly, failureReason } = await this.resolveKeyAndModel({
      role: options.role,
      userId: options.userId,
      complexId: options.complexId,
      halaqahId: options.halaqahId,
      requestedModel: options.modelOverride
    });

    if (!isAllowed) {
      return {
        text: '',
        success: false,
        model,
        error: failureReason || 'غير مصرح باستخدام الذكاء الاصطناعي'
      };
    }

    // Route exclusively through the server-side Express proxy (/api/gemini/generate)
    try {
      const serverEndpoint = ApiConfig.getEndpoint('/api/gemini/generate');
      const serverRes = await fetch(serverEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {}),
          ...(strictKeyOnly ? { 'x-gemini-strict-key': 'true' } : {})
        },
        body: JSON.stringify({
          prompt: options.prompt,
          systemInstruction: options.systemInstruction,
          model,
          temperature: options.temperature,
          maxTokens: options.maxOutputTokens,
          jsonMode: options.jsonMode,
          strictKeyOnly,
          complexId: options.complexId
        })
      });

      if (serverRes.ok) {
        const sData = await serverRes.json();
        const generatedText = (sData.text || sData.response || '').trim();
        if (generatedText) {
          this.recordUsage();
          return {
            text: generatedText,
            success: true,
            model: sData.model || model
          };
        }
        return {
          text: '',
          success: false,
          model,
          error: sData.error || 'لم يرجع النموذج نصاً صالحاً'
        };
      } else {
        const errPayload = await serverRes.json().catch(() => ({}));
        return {
          text: '',
          success: false,
          model,
          error: errPayload?.error || `تعذر إتمام الطلب عبر الخادم (كود ${serverRes.status})`
        };
      }
    } catch (err: any) {
      // 3. Fallback message if no server and direct call did not succeed
      const errorGuidance =
        !apiKey
          ? 'لم يتم ضبط مفتاح Gemini API الرئيسي في إعدادات المنظومة (تبويب المبرمج والنسخ الاحتياطي). يرجى إضافة المفتاح وتفعيله للعمل على نتفلاي والسيرفر السحابي.'
          : 'تعذر الاتصال بخدمة Google Gemini، يرجى التأكد من اتصال الإنترنت وصلاحية مفتاح API المحدد.';

      return {
        text: '',
        success: false,
        model,
        error: errorGuidance
      };
    }
  }
}
