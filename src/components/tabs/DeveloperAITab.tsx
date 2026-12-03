import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  Bot,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Key,
  Layers,
  Loader2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  UserCheck,
  Users
} from 'lucide-react';
import {
  AIGroupKeyAllocation,
  AIKeyPoolEntry,
  AIUsageMetrics,
  AppSettings,
  DEFAULT_AI_CONFIG,
  GOOGLE_GEMINI_MODELS,
  Halaqah,
  PlatformAIConfig,
  QuranComplex,
  TeacherAccount
} from '../../types';
import { OmranAIService } from '../../lib/omranAIService';
import { ApiConfig } from '../../lib/apiConfig';
import { resolveLightTheme } from '../../lib/themeUtils';

interface DeveloperAITabProps {
  complexes?: QuranComplex[];
  activeComplex?: QuranComplex | null;
  settings?: AppSettings;
  halaqahs?: Halaqah[];
  teachers?: TeacherAccount[];
}

export const DeveloperAITab: React.FC<DeveloperAITabProps> = ({
  complexes = [],
  activeComplex,
  settings,
  halaqahs = [],
  teachers = []
}) => {
  const lightTheme = useMemo(
    () => resolveLightTheme(activeComplex?.theme || settings?.theme),
    [activeComplex?.theme, settings?.theme]
  );

  const [aiConfig, setAiConfig] = useState<PlatformAIConfig>(DEFAULT_AI_CONFIG);
  const [masterKeyInput, setMasterKeyInput] = useState<string>('');
  const [masterModelInput, setMasterModelInput] = useState<string>('gemini-3.8-flash');
  const [isMasterEnabledInput, setIsMasterEnabledInput] = useState<boolean>(true);
  const [showMasterKey, setShowMasterKey] = useState<boolean>(false);
  const [isTestingMasterKey, setIsTestingMasterKey] = useState<boolean>(false);
  const [masterTestResult, setMasterTestResult] = useState<{
    success: boolean;
    latencyMs: number;
    responseText: string;
    error?: string;
  } | null>(null);
  const [isSavingAIConfig, setIsSavingAIConfig] = useState<boolean>(false);
  const [aiSaveSuccessMsg, setAiSaveSuccessMsg] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  // Strict Group/Scope Allocation Modal State
  const [isAddGroupModalOpen, setIsAddGroupModalOpen] = useState<boolean>(false);
  const [editingAllocationId, setEditingAllocationId] = useState<string | null>(null);
  const [allocName, setAllocName] = useState<string>('');
  const [allocScopeType, setAllocScopeType] = useState<'person' | 'halaqah' | 'complex' | 'role'>('person');
  const [allocTargetRole, setAllocTargetRole] = useState<'supervisors' | 'teachers' | 'public_placement' | 'assistant' | 'custom_group'>('teachers');
  const [allocKey, setAllocKey] = useState<string>('');
  const [allocModel, setAllocModel] = useState<string>('gemini-3.8-flash');
  const [allocIsEnabled, setAllocIsEnabled] = useState<boolean>(true);
  const [allocSelectedTeacherIds, setAllocSelectedTeacherIds] = useState<string[]>([]);
  const [allocSelectedHalaqahId, setAllocSelectedHalaqahId] = useState<string>('');
  const [allocSelectedComplexId, setAllocSelectedComplexId] = useState<string>('');
  const [isTestingAllocKey, setIsTestingAllocKey] = useState<boolean>(false);
  const [allocTestResult, setAllocTestResult] = useState<{
    success: boolean;
    latencyMs: number;
    responseText: string;
    error?: string;
  } | null>(null);
  const [showAllocKey, setShowAllocKey] = useState<boolean>(false);

  // AI Usage & Quota Bar State
  const [usageMetrics, setUsageMetrics] = useState<AIUsageMetrics>(() => OmranAIService.getUsageMetrics());
  const [isLiveTestingUsage, setIsLiveTestingUsage] = useState<boolean>(false);
  const [customDailyLimitInput, setCustomDailyLimitInput] = useState<number>(1500);
  const [showCustomLimitModal, setShowCustomLimitModal] = useState<boolean>(false);

  // Unlimited Key Pool Inputs (Global + Per-Complex)
  const [newPoolKeyLabel, setNewPoolKeyLabel] = useState<string>('');
  const [newPoolKeyValue, setNewPoolKeyValue] = useState<string>('');
  const [newPoolKeyModel, setNewPoolKeyModel] = useState<string>('gemini-3.8-flash');
  const [selectedPoolComplexId, setSelectedPoolComplexId] = useState<string>(
    activeComplex?.id || complexes[0]?.id || ''
  );
  const [newComplexPoolLabel, setNewComplexPoolLabel] = useState<string>('');
  const [newComplexPoolKey, setNewComplexPoolKey] = useState<string>('');
  const [newComplexPoolModel, setNewComplexPoolModel] = useState<string>('gemini-3.8-flash');
  const [testingPoolId, setTestingPoolId] = useState<string | null>(null);
  const [poolServerSummary, setPoolServerSummary] = useState<string>('');

  useEffect(() => {
    if (!selectedPoolComplexId && (activeComplex?.id || complexes[0]?.id)) {
      setSelectedPoolComplexId(activeComplex?.id || complexes[0]?.id || '');
    }
  }, [activeComplex?.id, complexes, selectedPoolComplexId]);

  const refreshServerPoolStatus = async () => {
    try {
      const res = await fetch(ApiConfig.getEndpoint('/api/gemini/pool-status'));
      if (res.ok) {
        const data = await res.json();
        const masterTotal = data?.masterPoolCount ?? 0;
        const complexesWithPool = data?.complexPoolsCount ?? 0;
        setPoolServerSummary(`السيرفر متزامن • احتياطي عام: ${masterTotal} مفتاح • مجمعات بأسطول مفاتيح: ${complexesWithPool}`);
      }
    } catch {}
  };

  useEffect(() => {
    let mounted = true;
    OmranAIService.loadConfig().then(cfg => {
      if (mounted && cfg) {
        setAiConfig(cfg);
        setMasterKeyInput(cfg.masterApiKey || '');
        setMasterModelInput(cfg.masterModel || 'gemini-3.8-flash');
        setIsMasterEnabledInput(cfg.isMasterEnabled !== false);
        if (cfg.usageMetrics) setUsageMetrics(cfg.usageMetrics);
      }
    });
    refreshServerPoolStatus();

    const unsub = OmranAIService.subscribe(updated => {
      if (mounted && updated) {
        setAiConfig(updated);
        setMasterKeyInput(prev => (prev.trim() !== (updated.masterApiKey || '').trim() ? (updated.masterApiKey || '') : prev));
        setMasterModelInput(updated.masterModel || 'gemini-3.8-flash');
        setIsMasterEnabledInput(updated.isMasterEnabled !== false);
      }
    });

    const unsubUsage = OmranAIService.subscribeUsage(metrics => {
      if (mounted) setUsageMetrics(metrics);
    });

    const handleUsageEvent = (e: any) => {
      if (mounted && e.detail) setUsageMetrics(e.detail);
    };
    window.addEventListener('omran:ai-usage-updated', handleUsageEvent);

    return () => {
      mounted = false;
      unsub();
      unsubUsage();
      window.removeEventListener('omran:ai-usage-updated', handleUsageEvent);
    };
  }, []);

  const flashSuccess = (msg: string) => {
    setStatusError(null);
    setAiSaveSuccessMsg(msg);
    setTimeout(() => setAiSaveSuccessMsg(null), 5000);
  };

  const flashError = (msg: string) => {
    setStatusError(msg);
    setTimeout(() => setStatusError(null), 6000);
  };

  // Master Key Handlers
  const handleTestMasterKey = async () => {
    if (!masterKeyInput.trim()) {
      setMasterTestResult({ success: false, latencyMs: 0, responseText: '', error: 'يرجى إدخال مفتاح Gemini API قبل بدء الاختبار' });
      return;
    }
    setIsTestingMasterKey(true);
    setMasterTestResult(null);
    try {
      const res = await OmranAIService.testApiKeyAndModel(masterKeyInput, masterModelInput, false);
      setMasterTestResult(res);
    } catch (err: any) {
      setMasterTestResult({ success: false, latencyMs: 0, responseText: '', error: err?.message || 'تعذر الاتصال' });
    } finally {
      setIsTestingMasterKey(false);
    }
  };

  const handleSaveMasterAIConfig = async () => {
    setIsSavingAIConfig(true);
    try {
      const cleanKey = (masterKeyInput || '').trim();
      const updatedConfig: PlatformAIConfig = {
        ...aiConfig,
        masterApiKey: cleanKey,
        masterModel: masterModelInput,
        isMasterEnabled: isMasterEnabledInput,
        lastVerifiedAt: masterTestResult?.success ? new Date().toISOString() : aiConfig.lastVerifiedAt,
        lastVerifiedLatencyMs: masterTestResult?.success ? masterTestResult.latencyMs : aiConfig.lastVerifiedLatencyMs,
        lastVerifiedMessage: masterTestResult?.success ? masterTestResult.responseText : aiConfig.lastVerifiedMessage,
        lastVerifiedModel: masterModelInput
      };
      await OmranAIService.saveConfig(updatedConfig);
      setAiConfig(updatedConfig);
      await refreshServerPoolStatus();
      flashSuccess('تم حفظ واعتماد مفتاح الذكاء الاصطناعي الرئيسي ومزامنته مع الخادم بنجاح.');
    } catch (e: any) {
      flashError(`خطأ أثناء الحفظ: ${e?.message}`);
    } finally {
      setIsSavingAIConfig(false);
    }
  };

  // Unlimited Global Pool Handlers
  const handleAddMasterPoolKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const key = newPoolKeyValue.trim();
    if (!key) {
      flashError('يرجى إدخال مفتاح Gemini API أولاً.');
      return;
    }
    const existingPool = aiConfig.masterKeyPool || [];
    const entry: AIKeyPoolEntry = {
      id: `pool_m_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      label: newPoolKeyLabel.trim() || `مفتاح عام #${existingPool.length + 1}`,
      apiKey: key,
      model: newPoolKeyModel || 'gemini-3.8-flash',
      isEnabled: true,
      status: 'active',
      createdAt: new Date().toISOString(),
      addedAt: new Date().toISOString()
    };
    const nextPool = [...existingPool, entry];
    const updatedConfig: PlatformAIConfig = {
      ...aiConfig,
      masterKeyPool: nextPool,
      activeMasterPoolKeyId: aiConfig.activeMasterPoolKeyId || entry.id,
      autoRotateOnQuota: aiConfig.autoRotateOnQuota !== false
    };
    await OmranAIService.saveConfig(updatedConfig);
    setAiConfig(updatedConfig);
    setNewPoolKeyLabel('');
    setNewPoolKeyValue('');
    await refreshServerPoolStatus();
    flashSuccess(`تمت إضافة المفتاح (${entry.label}) إلى الأسطول العام بنجاح.`);
  };

  const handleToggleAutoRotate = async () => {
    const next = aiConfig.autoRotateOnQuota === false;
    const updatedConfig: PlatformAIConfig = { ...aiConfig, autoRotateOnQuota: next };
    await OmranAIService.saveConfig(updatedConfig);
    setAiConfig(updatedConfig);
    flashSuccess(next ? 'تم تفعيل التبديل التلقائي الفوري عند انتهاء الحصة أو خطأ 429.' : 'تم إيقاف التبديل التلقائي مؤقتاً.');
  };

  const handleActivateMasterPoolKey = async (id: string) => {
    const updatedConfig: PlatformAIConfig = {
      ...aiConfig,
      activeMasterPoolKeyId: id,
      masterKeyPool: (aiConfig.masterKeyPool || []).map(k => (k.id === id ? { ...k, status: 'active' as const, isEnabled: true } : k))
    };
    await OmranAIService.saveConfig(updatedConfig);
    setAiConfig(updatedConfig);
    await refreshServerPoolStatus();
    flashSuccess('تم تعيين المفتاح كمفتاح نشط حالي للأسطول العام.');
  };

  const handleResetMasterPoolStatuses = async () => {
    const updatedConfig: PlatformAIConfig = {
      ...aiConfig,
      masterKeyPool: (aiConfig.masterKeyPool || []).map(k => ({
        ...k,
        status: 'active' as const,
        isEnabled: true,
        lastError: undefined,
        exhaustedAt: undefined,
        exhaustedUntil: undefined
      }))
    };
    await OmranAIService.saveConfig(updatedConfig);
    setAiConfig(updatedConfig);
    await refreshServerPoolStatus();
    flashSuccess('تمت إعادة تنشيط جميع مفاتيح الأسطول العام.');
  };

  const handleDeleteMasterPoolKey = async (id: string) => {
    const nextPool = (aiConfig.masterKeyPool || []).filter(k => k.id !== id);
    const updatedConfig: PlatformAIConfig = {
      ...aiConfig,
      masterKeyPool: nextPool,
      activeMasterPoolKeyId: aiConfig.activeMasterPoolKeyId === id ? nextPool[0]?.id : aiConfig.activeMasterPoolKeyId
    };
    await OmranAIService.saveConfig(updatedConfig);
    setAiConfig(updatedConfig);
    await refreshServerPoolStatus();
  };

  // Unlimited Per-Complex Pool Handlers
  const activeComplexPool: AIKeyPoolEntry[] = useMemo(() => {
    if (!selectedPoolComplexId) return [];
    return aiConfig.complexKeyPools?.[selectedPoolComplexId] || [];
  }, [aiConfig.complexKeyPools, selectedPoolComplexId]);

  const handleAddComplexPoolKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPoolComplexId) {
      flashError('يرجى اختيار المجمع المستهدف أولاً.');
      return;
    }
    const key = newComplexPoolKey.trim();
    if (!key) {
      flashError('يرجى إدخال مفتاح Gemini API للمجمع.');
      return;
    }
    const existingList = aiConfig.complexKeyPools?.[selectedPoolComplexId] || [];
    const entry: AIKeyPoolEntry = {
      id: `pool_c_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      label: newComplexPoolLabel.trim() || `مفتاح مجمع #${existingList.length + 1}`,
      apiKey: key,
      model: newComplexPoolModel || 'gemini-3.8-flash',
      isEnabled: true,
      status: 'active',
      createdAt: new Date().toISOString(),
      addedAt: new Date().toISOString()
    };
    const nextPools = {
      ...(aiConfig.complexKeyPools || {}),
      [selectedPoolComplexId]: [...existingList, entry]
    };
    const nextActiveMap = {
      ...(aiConfig.activeComplexPoolKeyIds || {}),
      [selectedPoolComplexId]: aiConfig.activeComplexPoolKeyIds?.[selectedPoolComplexId] || entry.id
    };
    const updatedConfig: PlatformAIConfig = {
      ...aiConfig,
      complexKeyPools: nextPools,
      activeComplexPoolKeyIds: nextActiveMap,
      autoRotateOnQuota: aiConfig.autoRotateOnQuota !== false
    };
    await OmranAIService.saveConfig(updatedConfig);
    setAiConfig(updatedConfig);
    setNewComplexPoolLabel('');
    setNewComplexPoolKey('');
    await refreshServerPoolStatus();
    flashSuccess(`تمت إضافة المفتاح (${entry.label}) إلى أسطول المجمع بنجاح.`);
  };

  const handleActivateComplexPoolKey = async (entryId: string) => {
    if (!selectedPoolComplexId) return;
    const nextPools = {
      ...(aiConfig.complexKeyPools || {}),
      [selectedPoolComplexId]: (aiConfig.complexKeyPools?.[selectedPoolComplexId] || []).map(k =>
        k.id === entryId ? { ...k, status: 'active' as const, isEnabled: true } : k
      )
    };
    const updatedConfig: PlatformAIConfig = {
      ...aiConfig,
      complexKeyPools: nextPools,
      activeComplexPoolKeyIds: {
        ...(aiConfig.activeComplexPoolKeyIds || {}),
        [selectedPoolComplexId]: entryId
      }
    };
    await OmranAIService.saveConfig(updatedConfig);
    setAiConfig(updatedConfig);
    await refreshServerPoolStatus();
    flashSuccess('تم تنشيط المفتاح للمجمع.');
  };

  const handleDeleteComplexPoolKey = async (entryId: string) => {
    if (!selectedPoolComplexId) return;
    const nextList = (aiConfig.complexKeyPools?.[selectedPoolComplexId] || []).filter(k => k.id !== entryId);
    const updatedConfig: PlatformAIConfig = {
      ...aiConfig,
      complexKeyPools: {
        ...(aiConfig.complexKeyPools || {}),
        [selectedPoolComplexId]: nextList
      },
      activeComplexPoolKeyIds: {
        ...(aiConfig.activeComplexPoolKeyIds || {}),
        [selectedPoolComplexId]:
          aiConfig.activeComplexPoolKeyIds?.[selectedPoolComplexId] === entryId
            ? nextList[0]?.id || ''
            : aiConfig.activeComplexPoolKeyIds?.[selectedPoolComplexId] || ''
      }
    };
    await OmranAIService.saveConfig(updatedConfig);
    setAiConfig(updatedConfig);
    await refreshServerPoolStatus();
  };

  const handleTestSinglePoolEntry = async (entry: AIKeyPoolEntry, scope: 'master' | 'complex') => {
    setTestingPoolId(entry.id);
    try {
      const res = await OmranAIService.testApiKeyAndModel(entry.apiKey, entry.model || 'gemini-3.8-flash', true);
      const nextStatus: AIKeyPoolEntry['status'] = res.success
        ? 'active'
        : String(res.error || '').includes('429')
        ? 'exhausted'
        : 'invalid';

      if (scope === 'master') {
        const updatedConfig: PlatformAIConfig = {
          ...aiConfig,
          masterKeyPool: (aiConfig.masterKeyPool || []).map(k =>
            k.id === entry.id
              ? { ...k, status: nextStatus, lastError: res.success ? undefined : res.error }
              : k
          )
        };
        await OmranAIService.saveConfig(updatedConfig);
        setAiConfig(updatedConfig);
      } else if (selectedPoolComplexId) {
        const updatedConfig: PlatformAIConfig = {
          ...aiConfig,
          complexKeyPools: {
            ...(aiConfig.complexKeyPools || {}),
            [selectedPoolComplexId]: (aiConfig.complexKeyPools?.[selectedPoolComplexId] || []).map(k =>
              k.id === entry.id
                ? { ...k, status: nextStatus, lastError: res.success ? undefined : res.error }
                : k
            )
          }
        };
        await OmranAIService.saveConfig(updatedConfig);
        setAiConfig(updatedConfig);
      }
      if (res.success) {
        flashSuccess(`المفتاح (${entry.label}) يعمل بنجاح (${res.latencyMs}ms).`);
      } else {
        flashError(`المفتاح (${entry.label}): ${res.error || 'تعذر الاتصال'}`);
      }
    } finally {
      setTestingPoolId(null);
    }
  };

  // Usage Quota & Role Policies Handlers
  const handleTestLiveRequestAndUpdateBar = async () => {
    setIsLiveTestingUsage(true);
    try {
      const activeKey = masterKeyInput.trim() || aiConfig.masterApiKey || aiConfig.masterKeyPool?.[0]?.apiKey || '';
      const model = masterModelInput || 'gemini-3.8-flash';
      if (!activeKey) {
        flashError('يرجى إدخال مفتاح Gemini API أو إضافة مفتاح إلى الأسطول العام أولاً.');
        return;
      }
      const res = await OmranAIService.testApiKeyAndModel(activeKey, model, false);
      setMasterTestResult(res);
      setUsageMetrics(OmranAIService.getUsageMetrics());
    } catch (e: any) {
      flashError(`خطأ أثناء الاختبار: ${e?.message}`);
    } finally {
      setIsLiveTestingUsage(false);
    }
  };

  const handleResetDailyUsage = () => {
    const updated = OmranAIService.resetDailyUsage();
    setUsageMetrics(updated);
    flashSuccess('تم تصفير عداد استهلاك اليوم للبدء من جديد (0 طلب).');
  };

  const handleChangeTier = (tier: 'free' | 'pay_as_you_go' | 'custom') => {
    if (tier === 'custom') {
      setShowCustomLimitModal(true);
      return;
    }
    const updated = OmranAIService.setTierOrLimit(tier);
    setUsageMetrics(updated);
  };

  const handleApplyCustomLimit = () => {
    if (customDailyLimitInput <= 0) return;
    const updated = OmranAIService.setTierOrLimit('custom', customDailyLimitInput);
    setUsageMetrics(updated);
    setShowCustomLimitModal(false);
  };

  const handleUpdateRolePolicy = async (
    roleKey: keyof PlatformAIConfig['rolePolicies'],
    policyValue: 'master' | 'group' | 'disabled'
  ) => {
    const updatedConfig: PlatformAIConfig = {
      ...aiConfig,
      rolePolicies: {
        ...aiConfig.rolePolicies,
        [roleKey]: policyValue
      }
    };
    setAiConfig(updatedConfig);
    await OmranAIService.saveConfig(updatedConfig);
    flashSuccess('تم تحديث سياسة عزل المفتاح لهذه الفئة وحفظها سحابياً.');
  };

  // Isolated Rules Handlers
  const handleTestAllocKey = async () => {
    if (!allocKey.trim()) {
      setAllocTestResult({ success: false, latencyMs: 0, responseText: '', error: 'يرجى إدخال مفتاح API المخصص' });
      return;
    }
    setIsTestingAllocKey(true);
    setAllocTestResult(null);
    try {
      const res = await OmranAIService.testApiKeyAndModel(allocKey, allocModel, true);
      setAllocTestResult(res);
    } catch (err: any) {
      setAllocTestResult({ success: false, latencyMs: 0, responseText: '', error: err?.message || 'تعذر الاتصال' });
    } finally {
      setIsTestingAllocKey(false);
    }
  };

  const openNewAllocModal = () => {
    setEditingAllocationId(null);
    setAllocName('');
    setAllocScopeType('person');
    setAllocTargetRole('teachers');
    setAllocKey('');
    setAllocModel('gemini-3.8-flash');
    setAllocIsEnabled(true);
    setAllocSelectedTeacherIds([]);
    setAllocSelectedHalaqahId(halaqahs[0]?.id || '');
    setAllocSelectedComplexId(activeComplex?.id || complexes[0]?.id || '');
    setAllocTestResult(null);
    setIsAddGroupModalOpen(true);
  };

  const openEditAllocModal = (rule: AIGroupKeyAllocation) => {
    const inferredScope: 'person' | 'halaqah' | 'complex' | 'role' =
      rule.scopeType ||
      (Array.isArray(rule.assignedTeacherIds) && rule.assignedTeacherIds.length > 0
        ? 'person'
        : rule.halaqahId || (Array.isArray(rule.assignedHalaqahIds) && rule.assignedHalaqahIds.length > 0)
        ? 'halaqah'
        : rule.complexId && rule.targetRole === 'custom_group'
        ? 'complex'
        : 'role');

    setEditingAllocationId(rule.id);
    setAllocName(rule.name);
    setAllocScopeType(inferredScope);
    setAllocTargetRole(rule.targetRole);
    setAllocKey(rule.apiKey);
    setAllocModel(rule.model);
    setAllocIsEnabled(rule.isEnabled);
    setAllocSelectedTeacherIds(rule.assignedTeacherIds || []);
    setAllocSelectedHalaqahId(rule.halaqahId || rule.assignedHalaqahIds?.[0] || '');
    setAllocSelectedComplexId(rule.complexId || '');
    setAllocTestResult(null);
    setIsAddGroupModalOpen(true);
  };

  const handleSaveAllocRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allocName.trim()) return flashError('يرجى كتابة اسم التخصيص أو الجهة');
    if (!allocKey.trim()) return flashError('يرجى إدخال مفتاح API المخصص');
    if (allocScopeType === 'person' && allocSelectedTeacherIds.length === 0) return flashError('يرجى اختيار شخص واحد على الأقل.');
    if (allocScopeType === 'halaqah' && !allocSelectedHalaqahId) return flashError('يرجى اختيار الحلقة المستهدفة.');
    if (allocScopeType === 'complex' && !allocSelectedComplexId) return flashError('يرجى اختيار المجمع المستهدف.');

    const selectedHalaqahObj = halaqahs.find(h => h.id === allocSelectedHalaqahId);
    const selectedComplexObj = complexes.find(c => c.id === allocSelectedComplexId);
    const selectedTeachersNames = teachers.filter(t => allocSelectedTeacherIds.includes(t.id)).map(t => t.name);
    const effectiveTargetRole: AIGroupKeyAllocation['targetRole'] =
      allocScopeType === 'complex' || allocScopeType === 'halaqah' ? 'custom_group' : allocTargetRole;

    const newRule: AIGroupKeyAllocation = {
      id: editingAllocationId || `alloc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name: allocName.trim(),
      scopeType: allocScopeType,
      targetRole: effectiveTargetRole,
      assignedTeacherIds: allocScopeType === 'person' ? allocSelectedTeacherIds : undefined,
      assignedTeacherNames: allocScopeType === 'person' ? selectedTeachersNames : undefined,
      halaqahId: allocScopeType === 'halaqah' ? allocSelectedHalaqahId : undefined,
      assignedHalaqahIds: allocScopeType === 'halaqah' && allocSelectedHalaqahId ? [allocSelectedHalaqahId] : undefined,
      halaqahName: allocScopeType === 'halaqah' ? selectedHalaqahObj?.name : undefined,
      complexId: allocScopeType === 'complex' ? allocSelectedComplexId : undefined,
      complexName: allocScopeType === 'complex' ? selectedComplexObj?.name : undefined,
      strictIsolation: true,
      apiKey: allocKey.trim(),
      model: allocModel,
      isEnabled: allocIsEnabled,
      createdAt: new Date().toISOString(),
      lastTestedAt: allocTestResult ? new Date().toISOString() : undefined,
      lastTestStatus: allocTestResult ? (allocTestResult.success ? 'success' : 'error') : undefined,
      lastTestLatencyMs: allocTestResult?.latencyMs,
      lastTestMessage: allocTestResult?.success ? allocTestResult.responseText : allocTestResult?.error
    };

    const currentAllocations = aiConfig.groupAllocations || [];
    const updatedAllocations = editingAllocationId
      ? currentAllocations.map(a => (a.id === editingAllocationId ? newRule : a))
      : [...currentAllocations, newRule];

    const updatedConfig: PlatformAIConfig = { ...aiConfig, groupAllocations: updatedAllocations };
    await OmranAIService.saveConfig(updatedConfig);
    setAiConfig(updatedConfig);
    setIsAddGroupModalOpen(false);
    setEditingAllocationId(null);
    flashSuccess(`تم حفظ تخصيص المفتاح المعزول (${newRule.name}) بنجاح.`);
  };

  const handleDeleteAllocRule = async (id: string) => {
    const updatedConfig: PlatformAIConfig = {
      ...aiConfig,
      groupAllocations: (aiConfig.groupAllocations || []).filter(a => a.id !== id)
    };
    await OmranAIService.saveConfig(updatedConfig);
    setAiConfig(updatedConfig);
  };

  const handleToggleAllocRule = async (id: string) => {
    const updatedConfig: PlatformAIConfig = {
      ...aiConfig,
      groupAllocations: (aiConfig.groupAllocations || []).map(a => (a.id === id ? { ...a, isEnabled: !a.isEnabled } : a))
    };
    await OmranAIService.saveConfig(updatedConfig);
    setAiConfig(updatedConfig);
  };

  const getRuleScopeInfo = (rule: AIGroupKeyAllocation) => {
    const scope =
      rule.scopeType ||
      (Array.isArray(rule.assignedTeacherIds) && rule.assignedTeacherIds.length > 0
        ? 'person'
        : rule.halaqahId || (Array.isArray(rule.assignedHalaqahIds) && rule.assignedHalaqahIds.length > 0)
        ? 'halaqah'
        : rule.complexId && rule.targetRole === 'custom_group'
        ? 'complex'
        : 'role');

    if (scope === 'person') {
      const names =
        rule.assignedTeacherNames?.join('، ') ||
        teachers.filter(t => rule.assignedTeacherIds?.includes(t.id)).map(t => t.name).join('، ') ||
        `${rule.assignedTeacherIds?.length || 0} مستخدم`;
      return { label: 'شخص محدد', target: names };
    }
    if (scope === 'halaqah') {
      const hName = rule.halaqahName || halaqahs.find(h => h.id === (rule.halaqahId || rule.assignedHalaqahIds?.[0]))?.name || 'حلقة محددة';
      return { label: 'حلقة محددة', target: hName };
    }
    if (scope === 'complex') {
      const cName = rule.complexName || complexes.find(c => c.id === rule.complexId)?.name || 'مجمع محدد';
      return { label: 'مجمع كامل', target: cName };
    }
    const roleLabel =
      rule.targetRole === 'supervisors'
        ? 'جميع المشرفين'
        : rule.targetRole === 'teachers'
        ? 'جميع المعلمين'
        : rule.targetRole === 'public_placement'
        ? 'بوابة قبول الطلاب'
        : rule.targetRole === 'assistant'
        ? 'المساعد الذكي'
        : 'مجموعة مخصصة';
    return { label: 'فئة وظيفية', target: roleLabel };
  };

  const renderPoolStatusPill = (entry: AIKeyPoolEntry, isActive: boolean) => {
    if (isActive && entry.status !== 'exhausted' && entry.status !== 'invalid') {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-emerald-100 text-emerald-900 border border-emerald-300">
          نشط حالياً ✓
        </span>
      );
    }
    if (entry.status === 'exhausted') {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-amber-100 text-amber-950 border border-amber-300">
          انتهت الحصة (429) — تخطى تلقائياً
        </span>
      );
    }
    if (entry.status === 'invalid') {
      return (
        <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-red-100 text-red-900 border border-red-300">
          مفتاح غير صالح
        </span>
      );
    }
    return (
      <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-sky-100 text-sky-900 border border-sky-300">
        احتياطي جاهز
      </span>
    );
  };

  const stats = OmranAIService.getComputedUsageStats(usageMetrics);
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffMs = midnight.getTime() - now.getTime();
  const hoursToReset = Math.floor(diffMs / (1000 * 60 * 60));
  const minutesToReset = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  return (
    <div className="space-y-7 max-w-7xl mx-auto pb-10 text-right" style={{ color: lightTheme.text }} dir="rtl">
      {/* Top Banner */}
      <div
        className="border-2 border-b-4 rounded-[32px] p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-5"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow
        }}
      >
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="text-xs px-3 py-1 rounded-full font-bold border flex items-center gap-1.5"
              style={{
                backgroundColor: lightTheme.accentSoft,
                color: lightTheme.accentInk,
                borderColor: lightTheme.accentSoftBorder
              }}
            >
              <Bot className="w-3.5 h-3.5" style={{ color: lightTheme.accent }} />
              مركز قيادة الذكاء الاصطناعي للمطور
            </span>
            {poolServerSummary && (
              <span
                className="text-[11px] px-3 py-1 rounded-full font-bold border"
                style={{
                  backgroundColor: lightTheme.secondary,
                  color: lightTheme.subtext,
                  borderColor: lightTheme.border
                }}
              >
                {poolServerSummary}
              </span>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-black font-heading" style={{ color: lightTheme.text }}>
            إدارة الذكاء الاصطناعي وتدوير المفاتيح اللانهائي
          </h2>
          <p className="text-xs sm:text-sm max-w-3xl leading-relaxed" style={{ color: lightTheme.subtext }}>
            تحكم كامل بالمفتاح الرئيسي، وأساطيل المفاتيح غير المحدودة (للمنصة العامة ولكل مجمع) مع التبديل التلقائي اللحظي في منتصف المهام عند أي خطأ حصة (429)، إضافةً لقواعد العزل الصارم.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleToggleAutoRotate}
            className="px-4 py-2.5 rounded-2xl border-2 border-b-4 text-xs font-black flex items-center gap-2 cursor-pointer transition-all active:translate-y-[2px]"
            style={
              aiConfig.autoRotateOnQuota !== false
                ? {
                    backgroundColor: '#ECFDF5',
                    borderColor: '#10B981',
                    borderBottomColor: '#059669',
                    color: '#065F46'
                  }
                : {
                    backgroundColor: lightTheme.secondary,
                    borderColor: lightTheme.border,
                    borderBottomColor: lightTheme.cardShadow,
                    color: lightTheme.subtext
                  }
            }
          >
            <RefreshCw className="w-4 h-4" />
            <span>{aiConfig.autoRotateOnQuota !== false ? 'التبديل التلقائي للمفاتيح: مفعّل ✓' : 'التبديل التلقائي: معطّل'}</span>
          </button>

          <button
            type="button"
            onClick={openNewAllocModal}
            className="px-4 py-2.5 rounded-2xl border-2 border-b-4 text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all active:translate-y-[2px]"
            style={{
              backgroundColor: lightTheme.accent,
              borderColor: lightTheme.accent,
              borderBottomColor: lightTheme.accentShadow,
              color: lightTheme.accentText
            }}
          >
            <Plus className="w-4 h-4" />
            <span>إضافة مفتاح معزول</span>
          </button>
        </div>
      </div>

      {/* Feedback Banners */}
      {aiSaveSuccessMsg && (
        <div
          className="p-4 rounded-2xl border-2 text-xs font-bold flex items-center gap-2"
          style={{
            backgroundColor: lightTheme.accentSoft,
            borderColor: lightTheme.accent,
            color: lightTheme.accentInk
          }}
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: lightTheme.accent }} />
          <span>{aiSaveSuccessMsg}</span>
        </div>
      )}

      {statusError && (
        <div className="p-4 rounded-2xl border-2 bg-red-50 border-red-400 text-red-900 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 shrink-0 text-red-600" />
          <span>{statusError}</span>
        </div>
      )}

      {/* 1. UNLIMITED GLOBAL API KEY POOL + PER-COMPLEX API KEY POOL */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Global Pool */}
        <div
          className="border-2 border-b-4 rounded-[28px] p-5 sm:p-6 space-y-4 shadow-sm"
          style={{
            backgroundColor: lightTheme.card,
            borderColor: lightTheme.border,
            borderBottomColor: lightTheme.cardShadow
          }}
        >
          <div className="flex items-center justify-between gap-3 border-b pb-3" style={{ borderColor: lightTheme.border }}>
            <div className="flex items-center gap-2.5">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center border"
                style={{
                  backgroundColor: lightTheme.accentSoft,
                  borderColor: lightTheme.accentSoftBorder,
                  color: lightTheme.accentInk
                }}
              >
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black" style={{ color: lightTheme.text }}>
                  أسطول مفاتيح المنصة العام (غير محدود)
                </h3>
                <p className="text-[11px] font-bold" style={{ color: lightTheme.subtext }}>
                  أضف أي عدد من مفاتيح Gemini ليتم التناوب بينها تلقائياً عند انتهاء الكوتا (429) دون توقف
                </p>
              </div>
            </div>
            {(aiConfig.masterKeyPool?.length || 0) > 0 && (
              <button
                type="button"
                onClick={handleResetMasterPoolStatuses}
                className="px-3 py-1.5 rounded-xl border text-[11px] font-black flex items-center gap-1 cursor-pointer"
                style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.text }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة تنشيط الكل</span>
              </button>
            )}
          </div>

          <form onSubmit={handleAddMasterPoolKey} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={newPoolKeyLabel}
              onChange={e => setNewPoolKeyLabel(e.target.value)}
              placeholder="الاسم (مثال: حساب احتياطي 2)"
              className="sm:col-span-4 border-2 rounded-xl px-3 py-2 text-xs font-bold outline-none"
              style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
            />
            <input
              type="password"
              required
              value={newPoolKeyValue}
              onChange={e => setNewPoolKeyValue(e.target.value)}
              placeholder="AIzaSy..."
              className="sm:col-span-5 border-2 rounded-xl px-3 py-2 text-xs font-mono outline-none"
              style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
            />
            <button
              type="submit"
              className="sm:col-span-3 px-3 py-2 rounded-xl border-2 border-b-4 text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
              style={{
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              }}
            >
              <Plus className="w-4 h-4" />
              <span>إضافة</span>
            </button>
          </form>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {(aiConfig.masterKeyPool || []).length === 0 ? (
              <div
                className="p-4 rounded-xl border text-center text-xs font-bold"
                style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.subtext }}
              >
                لا توجد مفاتيح في الأسطول العام بعد. أضف مفاتيح احتياطية لضمان استمرارية العمل 100%.
              </div>
            ) : (
              (aiConfig.masterKeyPool || []).map((entry) => {
                const isActive = aiConfig.activeMasterPoolKeyId === entry.id;
                return (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl border-2 flex items-center justify-between gap-2 flex-wrap"
                    style={{
                      backgroundColor: lightTheme.secondary,
                      borderColor: isActive ? lightTheme.accent : lightTheme.border
                    }}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black" style={{ color: lightTheme.text }}>{entry.label}</span>
                        {renderPoolStatusPill(entry, isActive)}
                      </div>
                      <div className="text-[11px] font-mono" style={{ color: lightTheme.subtext }}>
                        {entry.apiKey ? `${entry.apiKey.substring(0, 6)}••••${entry.apiKey.slice(-4)}` : '—'} • {entry.model || 'gemini-3.8-flash'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleTestSinglePoolEntry(entry, 'master')}
                        disabled={testingPoolId === entry.id}
                        className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer"
                        style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }}
                      >
                        {testingPoolId === entry.id ? '...' : 'اختبار'}
                      </button>
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => handleActivateMasterPoolKey(entry.id)}
                          className="px-2.5 py-1.5 rounded-lg border text-[11px] font-black cursor-pointer"
                          style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accentSoftBorder, color: lightTheme.accentInk }}
                        >
                          تفعيل
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteMasterPoolKey(entry.id)}
                        className="p-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 cursor-pointer"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Per-Complex Pool */}
        <div
          className="border-2 border-b-4 rounded-[28px] p-5 sm:p-6 space-y-4 shadow-sm"
          style={{
            backgroundColor: lightTheme.card,
            borderColor: lightTheme.border,
            borderBottomColor: lightTheme.cardShadow
          }}
        >
          <div className="flex items-center justify-between gap-3 border-b pb-3 flex-wrap" style={{ borderColor: lightTheme.border }}>
            <div className="flex items-center gap-2.5">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center border"
                style={{
                  backgroundColor: lightTheme.accentSoft,
                  borderColor: lightTheme.accentSoftBorder,
                  color: lightTheme.accentInk
                }}
              >
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black" style={{ color: lightTheme.text }}>
                  أسطول مفاتيح مخصص لكل مجمع (غير محدود)
                </h3>
                <p className="text-[11px] font-bold" style={{ color: lightTheme.subtext }}>
                  خصص أي عدد من المفاتيح لمجمع بعينه لتتبدل آلياً قبل العودة للأسطول العام
                </p>
              </div>
            </div>

            <select
              value={selectedPoolComplexId}
              onChange={e => setSelectedPoolComplexId(e.target.value)}
              className="border-2 rounded-xl px-3 py-1.5 text-xs font-black outline-none cursor-pointer"
              style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
            >
              {complexes.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} ({(aiConfig.complexKeyPools?.[c.id] || []).length} مفاتيح)
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={handleAddComplexPoolKey} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <input
              type="text"
              value={newComplexPoolLabel}
              onChange={e => setNewComplexPoolLabel(e.target.value)}
              placeholder="تسمية المفتاح"
              className="sm:col-span-4 border-2 rounded-xl px-3 py-2 text-xs font-bold outline-none"
              style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
            />
            <input
              type="password"
              required
              value={newComplexPoolKey}
              onChange={e => setNewComplexPoolKey(e.target.value)}
              placeholder="AIzaSy..."
              className="sm:col-span-5 border-2 rounded-xl px-3 py-2 text-xs font-mono outline-none"
              style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
            />
            <button
              type="submit"
              disabled={!selectedPoolComplexId}
              className="sm:col-span-3 px-3 py-2 rounded-xl border-2 border-b-4 text-xs font-black flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              }}
            >
              <Plus className="w-4 h-4" />
              <span>إضافة</span>
            </button>
          </form>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {activeComplexPool.length === 0 ? (
              <div
                className="p-4 rounded-xl border text-center text-xs font-bold"
                style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.subtext }}
              >
                لا توجد مفاتيح مخصصة في أسطول هذا المجمع بعد.
              </div>
            ) : (
              activeComplexPool.map((entry) => {
                const isActive = aiConfig.activeComplexPoolKeyIds?.[selectedPoolComplexId] === entry.id;
                return (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl border-2 flex items-center justify-between gap-2 flex-wrap"
                    style={{
                      backgroundColor: lightTheme.secondary,
                      borderColor: isActive ? lightTheme.accent : lightTheme.border
                    }}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-black" style={{ color: lightTheme.text }}>{entry.label}</span>
                        {renderPoolStatusPill(entry, isActive)}
                      </div>
                      <div className="text-[11px] font-mono" style={{ color: lightTheme.subtext }}>
                        {entry.apiKey ? `${entry.apiKey.substring(0, 6)}••••${entry.apiKey.slice(-4)}` : '—'} • {entry.model || 'gemini-3.8-flash'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleTestSinglePoolEntry(entry, 'complex')}
                        disabled={testingPoolId === entry.id}
                        className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer"
                        style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }}
                      >
                        {testingPoolId === entry.id ? '...' : 'اختبار'}
                      </button>
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => handleActivateComplexPoolKey(entry.id)}
                          className="px-2.5 py-1.5 rounded-lg border text-[11px] font-black cursor-pointer"
                          style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accentSoftBorder, color: lightTheme.accentInk }}
                        >
                          تفعيل
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteComplexPoolKey(entry.id)}
                        className="p-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 cursor-pointer"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* 2. QUOTA & USAGE BAR */}
      <div
        className="border-2 border-b-4 rounded-[28px] p-5 sm:p-6 space-y-5 shadow-sm"
        style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b" style={{ borderColor: lightTheme.border }}>
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
              style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.accentSoftBorder, color: lightTheme.accent }}
            >
              <BarChart3 className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h4 className="text-sm font-black" style={{ color: lightTheme.text }}>
                مراقب استهلاك وحصة الذكاء الاصطناعي اليومية (AI Quota)
              </h4>
              <p className="text-[11px] mt-0.5" style={{ color: lightTheme.subtext }}>
                {usageMetrics.tier === 'free'
                  ? 'الباقة المجانية (1,500 طلب/يوم)'
                  : usageMetrics.tier === 'pay_as_you_go'
                  ? 'الباقة المرنة (50,000 طلب/يوم)'
                  : `حصة مخصصة (${stats.dailyLimit.toLocaleString('ar-SA')} طلب/يوم)`}
              </p>
            </div>
          </div>

          <span
            className="px-3 py-1 rounded-full text-xs font-black border self-start sm:self-auto"
            style={
              stats.isDailyExceeded
                ? { backgroundColor: '#FEF2F2', color: '#B91C1C', borderColor: '#FCA5A5' }
                : stats.isNearLimit
                ? { backgroundColor: '#FFFBEB', color: '#B45309', borderColor: '#FCD34D' }
                : { backgroundColor: lightTheme.accentSoft, color: lightTheme.accentInk, borderColor: lightTheme.accentSoftBorder }
            }
          >
            {stats.isDailyExceeded ? 'تم استنفاد الحصة اليومية' : stats.isNearLimit ? 'اقتراب من 85% من الحصة' : 'الحصة متوفرة ومستقرة'}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl border space-y-1.5" style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}>
            <div className="text-[11px] font-bold" style={{ color: lightTheme.subtext }}>الحد الأقصى اليومي (RPD)</div>
            <div className="text-lg sm:text-xl font-black font-mono" style={{ color: lightTheme.text }}>
              {stats.dailyLimit.toLocaleString('ar-SA')}
            </div>
            <div className="flex items-center gap-1 pt-1 flex-wrap">
              {(['free', 'pay_as_you_go', 'custom'] as const).map(tier => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => handleChangeTier(tier)}
                  className="text-[10px] px-2 py-0.5 rounded-md font-bold cursor-pointer border"
                  style={
                    usageMetrics.tier === tier
                      ? { backgroundColor: lightTheme.accent, color: lightTheme.accentText, borderColor: lightTheme.accent }
                      : { backgroundColor: lightTheme.card, color: lightTheme.subtext, borderColor: lightTheme.border }
                  }
                >
                  {tier === 'free' ? 'مجاني' : tier === 'pay_as_you_go' ? 'مرن' : 'تخصيص'}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3.5 rounded-xl border space-y-1.5" style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}>
            <div className="text-[11px] font-bold" style={{ color: lightTheme.subtext }}>المستهلك اليوم</div>
            <div className="text-lg sm:text-xl font-black font-mono" style={{ color: lightTheme.text }}>
              {stats.requestsToday.toLocaleString('ar-SA')}
            </div>
            <div className="text-[10px] font-bold" style={{ color: lightTheme.subtext }}>نسبة الاستهلاك: {stats.percentUsed}%</div>
          </div>

          <div className="p-3.5 rounded-xl border-2 space-y-1.5" style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.accent }}>
            <div className="flex items-center justify-between text-[11px] font-bold" style={{ color: lightTheme.subtext }}>
              <span>الرصيد المتبقي</span>
              <span className="px-1.5 py-0.5 rounded font-black" style={{ backgroundColor: lightTheme.accentSoft, color: lightTheme.accentInk }}>
                {stats.percentRemaining}%
              </span>
            </div>
            <div className="text-lg sm:text-xl font-black font-mono" style={{ color: lightTheme.accentInk }}>
              {stats.remainingToday.toLocaleString('ar-SA')}
            </div>
            <div className="text-[10px]" style={{ color: lightTheme.subtext }}>طلب متبقٍ لليوم</div>
          </div>

          <div className="p-3.5 rounded-xl border space-y-1.5" style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}>
            <div className="text-[11px] font-bold" style={{ color: lightTheme.subtext }}>المعدل بالدقيقة (RPM)</div>
            <div className="text-lg sm:text-xl font-black font-mono" style={{ color: lightTheme.text }}>
              {usageMetrics.recentTimestamps?.length ?? usageMetrics.rollingRequestsCount ?? 0} / {usageMetrics.rpmLimit || 15}
            </div>
            <div className="text-[10px] flex items-center gap-1" style={{ color: lightTheme.subtext }}>
              <Activity className="w-3 h-3" style={{ color: lightTheme.accent }} />
              <span>نافذة 60 ثانية</span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="w-full h-6 rounded-2xl p-1 border relative overflow-hidden flex items-center" style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}>
            <div
              className="h-full rounded-xl transition-all duration-500 flex items-center justify-end px-2"
              style={{
                width: `${stats.percentUsedBar}%`,
                backgroundColor: stats.isDailyExceeded ? '#EF4444' : stats.isNearLimit ? '#F59E0B' : lightTheme.accent
              }}
            >
              {stats.percentUsed > 10 && (
                <span className="text-[10px] font-black font-mono" style={{ color: lightTheme.accentText }}>
                  {stats.percentUsed}%
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] flex-wrap gap-2" style={{ color: lightTheme.subtext }}>
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" style={{ color: lightTheme.accent }} />
              <span>يتجدد العداد عند منتصف الليل بعد: {hoursToReset} س و {minutesToReset} د</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={handleTestLiveRequestAndUpdateBar}
                disabled={isLiveTestingUsage}
                className="px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                style={{ backgroundColor: lightTheme.accent, color: lightTheme.accentText }}
              >
                {isLiveTestingUsage ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                <span>اختبار طلب حي</span>
              </button>
              <button
                type="button"
                onClick={handleResetDailyUsage}
                className="px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer flex items-center gap-1.5"
                style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.text }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>تصفير العداد</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3. MASTER KEY SECTION */}
      <div
        className="border-2 border-b-4 rounded-[28px] p-5 sm:p-6 space-y-4 shadow-sm"
        style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3" style={{ borderColor: lightTheme.border }}>
          <div className="flex items-center gap-2.5">
            <Key className="w-5 h-5" style={{ color: lightTheme.accent }} />
            <div>
              <h4 className="text-sm font-black" style={{ color: lightTheme.text }}>
                مفتاح الذكاء الاصطناعي الرئيسي للمنصة (Master Gemini Key)
              </h4>
              <p className="text-[11px]" style={{ color: lightTheme.subtext }}>
                المفتاح الأساسي العام، ويتم التبديل تلقائياً لأسطول المفاتيح عند الضغط أو نفاد الرصيد.
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer select-none" style={{ color: lightTheme.text }}>
            <input
              type="checkbox"
              checked={isMasterEnabledInput}
              onChange={e => setIsMasterEnabledInput(e.target.checked)}
              className="w-4 h-4 rounded"
              style={{ accentColor: lightTheme.accent }}
            />
            <span>{isMasterEnabledInput ? 'المفتاح الرئيسي مفعل' : 'المفتاح الرئيسي معطل'}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 space-y-1.5">
            <label className="block text-xs font-bold" style={{ color: lightTheme.text }}>
              رمز مفتاح Google Gemini API:
            </label>
            <div className="relative flex items-center">
              <input
                type={showMasterKey ? 'text' : 'password'}
                value={masterKeyInput}
                onChange={e => {
                  setMasterKeyInput(e.target.value);
                  setMasterTestResult(null);
                }}
                placeholder="AIzaSy..."
                className="w-full border-2 rounded-xl pl-10 pr-3 py-2.5 text-xs font-mono outline-none"
                style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
              />
              <button
                type="button"
                onClick={() => setShowMasterKey(!showMasterKey)}
                className="absolute left-3 cursor-pointer"
                style={{ color: lightTheme.subtext }}
              >
                {showMasterKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-1.5">
            <label className="block text-xs font-bold" style={{ color: lightTheme.text }}>
              نموذج الذكاء الاصطناعي الافتراضي:
            </label>
            <select
              value={masterModelInput}
              onChange={e => {
                setMasterModelInput(e.target.value);
                setMasterTestResult(null);
              }}
              className="w-full border-2 rounded-xl px-3 py-2.5 text-xs font-bold outline-none cursor-pointer"
              style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
            >
              {GOOGLE_GEMINI_MODELS.map(m => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.speed})
                </option>
              ))}
            </select>
          </div>
        </div>

        {masterTestResult && (
          <div
            className="p-4 rounded-xl border text-xs space-y-1"
            style={
              masterTestResult.success
                ? { backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accent, color: lightTheme.accentInk }
                : { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', color: '#B91C1C' }
            }
          >
            <div className="flex items-center justify-between font-bold">
              <span>{masterTestResult.success ? 'تم فحص المفتاح بنجاح!' : 'فشل الاتصال بالمفتاح'}</span>
              {masterTestResult.success && <span className="font-mono">{masterTestResult.latencyMs}ms</span>}
            </div>
            <p>{masterTestResult.success ? masterTestResult.responseText : masterTestResult.error}</p>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-2 flex-wrap">
          <div className="text-[11px]" style={{ color: lightTheme.subtext }}>
            {aiConfig.lastVerifiedAt && (
              <span>آخر فحص ناجح: {new Date(aiConfig.lastVerifiedAt).toLocaleString('ar-SA')}</span>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleTestMasterKey}
              disabled={isTestingMasterKey || !masterKeyInput.trim()}
              className="px-4 py-2.5 rounded-xl border-2 text-xs font-bold transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
              style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.text }}
            >
              {isTestingMasterKey ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" style={{ color: lightTheme.accent }} />}
              <span>اختبار المفتاح</span>
            </button>
            <button
              type="button"
              onClick={handleSaveMasterAIConfig}
              disabled={isSavingAIConfig}
              className="px-5 py-2.5 rounded-xl border-2 border-b-4 text-xs font-black shadow-sm transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
              style={{
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              }}
            >
              {isSavingAIConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4 stroke-[3]" />}
              <span>حفظ المفتاح الرئيسي</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. ROLE POLICIES MATRIX */}
      <div
        className="border-2 border-b-4 rounded-[28px] p-5 space-y-3 shadow-sm"
        style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
      >
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4" style={{ color: lightTheme.accent }} />
          <h4 className="text-sm font-black" style={{ color: lightTheme.text }}>
            سياسة تشغيل الذكاء الاصطناعي لكل فئة
          </h4>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(
            [
              { key: 'supervisors', label: 'المشرفون' },
              { key: 'teachers', label: 'المعلمون' },
              { key: 'assistant', label: 'المساعد القرآني الذكي' },
              { key: 'publicPlacement', label: 'بوابة قبول الطلاب' }
            ] as const
          ).map(item => (
            <div key={item.key} className="p-3 rounded-xl border space-y-2" style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}>
              <div className="text-xs font-black" style={{ color: lightTheme.text }}>{item.label}</div>
              <select
                value={aiConfig.rolePolicies?.[item.key] || 'master'}
                onChange={e => handleUpdateRolePolicy(item.key, e.target.value as 'master' | 'group' | 'disabled')}
                className="w-full border rounded-lg px-2.5 py-1.5 text-xs font-bold outline-none cursor-pointer"
                style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
              >
                <option value="master">المفتاح الرئيسي / أسطول التدوير</option>
                <option value="group">مفتاح مخصص معزول فقط</option>
                <option value="disabled">معطل لهذه الفئة</option>
              </select>
            </div>
          ))}
        </div>
      </div>

      {/* 5. STRICT ISOLATIONS LIST */}
      <div
        className="border-2 border-b-4 rounded-[28px] p-5 sm:p-6 space-y-4 shadow-sm"
        style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3" style={{ borderColor: lightTheme.border }}>
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5" style={{ color: lightTheme.accent }} />
            <div>
              <h4 className="text-sm font-black" style={{ color: lightTheme.text }}>
                المفاتيح المعزولة حسب الشخص أو الحلقة أو المجمع أو الفئة
              </h4>
              <p className="text-[11px]" style={{ color: lightTheme.subtext }}>
                أي جهة يطابقها تخصيص هنا تعمل بمفتاحها المعزول فقط.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={openNewAllocModal}
            className="px-3.5 py-2 rounded-xl border-2 text-xs font-bold cursor-pointer flex items-center gap-1.5 self-start sm:self-auto"
            style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.accentSoftBorder, color: lightTheme.accentInk }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة تخصيص معزول</span>
          </button>
        </div>

        {aiConfig.groupAllocations && aiConfig.groupAllocations.length > 0 ? (
          <div className="space-y-3">
            {aiConfig.groupAllocations.map(rule => {
              const info = getRuleScopeInfo(rule);
              return (
                <div
                  key={rule.id}
                  className="p-4 rounded-xl border-2 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all"
                  style={{
                    backgroundColor: lightTheme.secondary,
                    borderColor: rule.isEnabled ? lightTheme.accentSoftBorder : lightTheme.border,
                    opacity: rule.isEnabled ? 1 : 0.65
                  }}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-black" style={{ color: lightTheme.text }}>{rule.name}</span>
                      <span
                        className="text-[10px] px-2.5 py-0.5 rounded-full font-bold border"
                        style={{ backgroundColor: lightTheme.accentSoft, color: lightTheme.accentInk, borderColor: lightTheme.accentSoftBorder }}
                      >
                        {info.label}: {info.target}
                      </span>
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold border"
                        style={{ backgroundColor: lightTheme.card, color: lightTheme.text, borderColor: lightTheme.border }}
                      >
                        {rule.model}
                      </span>
                      <span
                        className="text-[10px] px-2 py-0.5 rounded-full font-bold border flex items-center gap-1"
                        style={{
                          backgroundColor: rule.isEnabled ? '#ECFDF5' : '#F1F5F9',
                          color: rule.isEnabled ? '#047857' : '#475569',
                          borderColor: rule.isEnabled ? '#A7F3D0' : '#CBD5E1'
                        }}
                      >
                        <Lock className="w-3 h-3" />
                        {rule.isEnabled ? 'نشط ومعزول' : 'معطل'}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono flex items-center gap-2" style={{ color: lightTheme.subtext }}>
                      <span>المفتاح: {rule.apiKey ? `${rule.apiKey.substring(0, 6)}••••••${rule.apiKey.slice(-4)}` : 'غير محدد'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleAllocRule(rule.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer"
                      style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }}
                    >
                      {rule.isEnabled ? 'تعطيل' : 'تفعيل'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditAllocModal(rule)}
                      className="p-1.5 rounded-lg border cursor-pointer"
                      style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.accentInk }}
                      title="تعديل"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAllocRule(rule.id)}
                      className="p-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 cursor-pointer"
                      title="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            className="p-6 text-center rounded-xl border-2 border-dashed space-y-1.5"
            style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}
          >
            <p className="text-xs font-black" style={{ color: lightTheme.text }}>لا توجد مفاتيح معزولة مخصصة حالياً</p>
            <p className="text-[11px] max-w-lg mx-auto" style={{ color: lightTheme.subtext }}>
              يمكنك تخصيص مفتاح مستقل لأي شخص أو حلقة أو مجمع بحيث يعمل بمفتاحه المعزول فقط.
            </p>
          </div>
        )}
      </div>

      {/* MODAL: ADD / EDIT STRICT ALLOCATION RULE */}
      {isAddGroupModalOpen && (
        <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div
            className="border-2 border-b-4 rounded-3xl p-6 sm:p-7 max-w-xl w-full shadow-2xl space-y-5 my-8"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow, color: lightTheme.text }}
          >
            <div className="flex items-center justify-between border-b pb-3.5" style={{ borderColor: lightTheme.border }}>
              <div className="flex items-center gap-2.5">
                <Lock className="w-5 h-5" style={{ color: lightTheme.accent }} />
                <h4 className="text-base font-black">
                  {editingAllocationId ? 'تعديل تخصيص المفتاح المعزول' : 'إضافة مفتاح ذكاء اصطناعي معزول'}
                </h4>
              </div>
              <button type="button" onClick={() => setIsAddGroupModalOpen(false)} className="text-xs font-bold underline cursor-pointer" style={{ color: lightTheme.subtext }}>
                إغلاق
              </button>
            </div>

            <form onSubmit={handleSaveAllocRule} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">اسم القاعدة / التخصيص:</label>
                <input
                  type="text"
                  required
                  value={allocName}
                  onChange={e => setAllocName(e.target.value)}
                  placeholder="مثال: مفتاح حلقة أبي بكر / مفتاح مجمع النور"
                  className="w-full border-2 rounded-xl px-3 py-2 text-xs outline-none"
                  style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold">نطاق العزل التام:</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'person', label: 'شخص محدد', icon: UserCheck },
                      { id: 'halaqah', label: 'حلقة محددة', icon: BookOpen },
                      { id: 'complex', label: 'مجمع كامل', icon: Building2 },
                      { id: 'role', label: 'فئة وظيفية', icon: Users }
                    ] as const
                  ).map(tab => {
                    const Icon = tab.icon;
                    const active = allocScopeType === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setAllocScopeType(tab.id)}
                        className="py-2 px-2.5 rounded-xl border-2 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                        style={
                          active
                            ? { backgroundColor: lightTheme.accent, borderColor: lightTheme.accent, color: lightTheme.accentText }
                            : { backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.text }
                        }
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {allocScopeType === 'person' && (
                <div className="space-y-1.5 p-3 rounded-xl border" style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}>
                  <span className="block text-xs font-bold">اختر المعلم أو المشرف:</span>
                  <div className="max-h-36 overflow-y-auto space-y-1 text-xs">
                    {teachers.map(t => {
                      const isSelected = allocSelectedTeacherIds.includes(t.id);
                      return (
                        <label
                          key={t.id}
                          className="flex items-center gap-2 p-1.5 rounded-lg cursor-pointer"
                          style={{ backgroundColor: isSelected ? lightTheme.accentSoft : 'transparent' }}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => setAllocSelectedTeacherIds(prev => (isSelected ? prev.filter(id => id !== t.id) : [...prev, t.id]))}
                            style={{ accentColor: lightTheme.accent }}
                          />
                          <span className="font-bold">
                            {t.name} ({t.role === 'supervisor' ? 'مشرف' : 'معلم'})
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {allocScopeType === 'halaqah' && (
                <select
                  value={allocSelectedHalaqahId}
                  onChange={e => setAllocSelectedHalaqahId(e.target.value)}
                  className="w-full border-2 rounded-xl px-3 py-2 text-xs font-bold outline-none"
                  style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                >
                  <option value="">-- اختر الحلقة --</option>
                  {halaqahs.map(h => (
                    <option key={h.id} value={h.id}>{h.name}</option>
                  ))}
                </select>
              )}

              {allocScopeType === 'complex' && (
                <select
                  value={allocSelectedComplexId}
                  onChange={e => setAllocSelectedComplexId(e.target.value)}
                  className="w-full border-2 rounded-xl px-3 py-2 text-xs font-bold outline-none"
                  style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                >
                  <option value="">-- اختر المجمع --</option>
                  {complexes.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              )}

              {allocScopeType === 'role' && (
                <select
                  value={allocTargetRole}
                  onChange={e => setAllocTargetRole(e.target.value as any)}
                  className="w-full border-2 rounded-xl px-3 py-2 text-xs font-bold outline-none"
                  style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                >
                  <option value="teachers">جميع المعلمين</option>
                  <option value="supervisors">جميع المشرفين</option>
                  <option value="assistant">المساعد القرآني الذكي</option>
                  <option value="public_placement">بوابة تسجيل ومقابلة الطلاب</option>
                </select>
              )}

              <select
                value={allocModel}
                onChange={e => setAllocModel(e.target.value)}
                className="w-full border-2 rounded-xl px-3 py-2 text-xs font-bold outline-none"
                style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
              >
                {GOOGLE_GEMINI_MODELS.map(m => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>

              <div className="relative flex items-center">
                <input
                  type={showAllocKey ? 'text' : 'password'}
                  required
                  value={allocKey}
                  onChange={e => setAllocKey(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full border-2 rounded-xl pl-10 pr-3 py-2 text-xs font-mono outline-none"
                  style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                />
                <button
                  type="button"
                  onClick={() => setShowAllocKey(!showAllocKey)}
                  className="absolute left-3 cursor-pointer"
                  style={{ color: lightTheme.subtext }}
                >
                  {showAllocKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {allocTestResult && (
                <div
                  className="p-3 rounded-xl border text-xs"
                  style={
                    allocTestResult.success
                      ? { backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accent, color: lightTheme.accentInk }
                      : { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', color: '#B91C1C' }
                  }
                >
                  {allocTestResult.success ? `الاتصال ناجح (${allocTestResult.latencyMs}ms)` : allocTestResult.error}
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleTestAllocKey}
                  disabled={isTestingAllocKey || !allocKey.trim()}
                  className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.text }}
                >
                  {isTestingAllocKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" style={{ color: lightTheme.accent }} />}
                  <span>اختبار المفتاح</span>
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl border-2 border-b-4 text-xs font-black cursor-pointer"
                  style={{
                    backgroundColor: lightTheme.accent,
                    borderColor: lightTheme.accent,
                    borderBottomColor: lightTheme.accentShadow,
                    color: lightTheme.accentText
                  }}
                >
                  حفظ التخصيص
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CUSTOM AI QUOTA LIMIT */}
      {showCustomLimitModal && (
        <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="border-2 border-b-4 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-5"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow, color: lightTheme.text }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: lightTheme.border }}>
              <h4 className="text-base font-black">تحديد سقف الطلبات اليومي</h4>
              <button type="button" onClick={() => setShowCustomLimitModal(false)} className="text-xs underline cursor-pointer" style={{ color: lightTheme.subtext }}>
                إغلاق
              </button>
            </div>
            <input
              type="number"
              min={10}
              max={1000000}
              step={50}
              value={customDailyLimitInput}
              onChange={e => setCustomDailyLimitInput(parseInt(e.target.value, 10) || 0)}
              className="w-full border-2 rounded-xl px-3 py-2.5 text-sm font-mono outline-none"
              style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCustomLimitModal(false)}
                className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.text }}
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={handleApplyCustomLimit}
                className="px-5 py-2 rounded-xl text-xs font-black cursor-pointer"
                style={{ backgroundColor: lightTheme.accent, color: lightTheme.accentText }}
              >
                حفظ السقف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
