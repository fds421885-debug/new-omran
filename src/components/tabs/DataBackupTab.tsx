import React, { useState, useMemo } from 'react';
import {
  Download,
  Upload,
  Database,
  CheckCircle,
  AlertTriangle,
  ShieldCheck,
  Server,
  Cloud,
  ExternalLink,
  Sparkles,
  Trash2,
  Check,
  CheckCircle2,
  Loader2,
  Globe,
  Key,
  Copy,
  Mail,
  Bot,
  Play,
  Sliders,
  Plus,
  Edit3,
  Eye,
  EyeOff,
  Activity,
  Zap,
  RotateCcw,
  BarChart3,
  Clock,
  TrendingUp,
  Info,
  Building2,
  Users,
  BookOpen,
  UserCheck,
  Lock
} from 'lucide-react';
import { OmranDataService } from '../../lib/firebase';
import { GoogleWorkspaceService } from '../../lib/googleWorkspace';
import {
  FullBackupData,
  GoogleOAuthConfig,
  QuranComplex,
  Halaqah,
  Student,
  TeacherAccount,
  PlatformAIConfig,
  AIGroupKeyAllocation,
  GOOGLE_GEMINI_MODELS,
  DEFAULT_AI_CONFIG,
  AIUsageMetrics,
  AppSettings
} from '../../types';
import { OmranAIService } from '../../lib/omranAIService';
import { QuickMailSetupModal } from '../portal/QuickMailSetupModal';
import { resolveLightTheme } from '../../lib/themeUtils';

interface DataBackupTabProps {
  onRefreshAllData: () => Promise<void>;
  googleAuthConfig?: GoogleOAuthConfig;
  onRefreshGoogleAuth?: () => Promise<void>;
  isSupervisor?: boolean;
  isDeveloper?: boolean;
  complexes?: QuranComplex[];
  activeComplex?: QuranComplex | null;
  settings?: AppSettings;
  onSaveComplex?: (complex: QuranComplex) => Promise<void>;
  halaqahs?: Halaqah[];
  students?: Student[];
  teachers?: TeacherAccount[];
}

export const DataBackupTab: React.FC<DataBackupTabProps> = ({
  onRefreshAllData,
  googleAuthConfig,
  onRefreshGoogleAuth,
  isDeveloper,
  complexes = [],
  activeComplex: passedActiveComplex,
  settings,
  onSaveComplex,
  halaqahs = [],
  teachers = []
}) => {
  const activeComplex = passedActiveComplex || complexes[0] || null;
  const lightTheme = useMemo(
    () => resolveLightTheme(activeComplex?.theme || settings?.theme),
    [activeComplex?.theme, settings?.theme]
  );

  const [isExporting, setIsExporting] = useState(false);
  const [isExportingDrive, setIsExportingDrive] = useState(false);
  const [isExportingSheets, setIsExportingSheets] = useState(false);
  const [sheetsExportResult, setSheetsExportResult] = useState<{ spreadsheetId: string; spreadsheetUrl: string } | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<FullBackupData | null>(null);
  const [driveExportResult, setDriveExportResult] = useState<{ fileName: string; folderName: string; webViewLink: string } | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string; linkUrl?: string; linkText?: string } | null>(null);
  const [isMailSetupModalOpen, setIsMailSetupModalOpen] = useState(false);

  // Restore Progress Modal State
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [importStageText, setImportStageText] = useState('');
  const [importDetailText, setImportDetailText] = useState('');
  const [isImportComplete, setIsImportComplete] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importStats, setImportStats] = useState<any>(null);

  // Developer URL & Hosting Detection State
  const [detectedOrigin] = useState<string>(() => (typeof window !== 'undefined' ? window.location.origin : ''));
  const [customDomainInput, setCustomDomainInput] = useState<string>('');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const activeBaseUrl = customDomainInput.trim()
    ? customDomainInput.trim().startsWith('http')
      ? customDomainInput.trim().replace(/\/+$/, '')
      : `https://${customDomainInput.trim().replace(/\/+$/, '')}`
    : detectedOrigin || 'https://omran-quran.onrender.com';

  const activePrivacyUrl = `${activeBaseUrl}/privacy`;
  const activeHomeUrl = `${activeBaseUrl}/`;

  let activeHostname = '';
  try {
    activeHostname = new URL(activeBaseUrl).hostname;
  } catch {
    activeHostname = activeBaseUrl.replace(/^https?:\/\//, '').split('/')[0];
  }

  const handleCopyText = (text: string, fieldId: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedField(fieldId);
      setTimeout(() => setCopiedField(null), 2500);
    }
  };

  // =========================================================================
  // AI Platform Key & Strict Isolation Management State
  // =========================================================================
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

  React.useEffect(() => {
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

  const handleTestLiveRequestAndUpdateBar = async () => {
    setIsLiveTestingUsage(true);
    try {
      const activeKey = masterKeyInput.trim() || aiConfig.masterApiKey;
      const model = masterModelInput || 'gemini-3.8-flash';
      if (!activeKey) {
        setStatusMsg({ type: 'error', text: 'يرجى إدخال مفتاح Gemini API في الحقل أدناه أولاً لإجراء الطلب التجريبي.' });
        return;
      }
      const res = await OmranAIService.testApiKeyAndModel(activeKey, model, false);
      setMasterTestResult(res);
      setUsageMetrics(OmranAIService.getUsageMetrics());
    } catch (e: any) {
      setStatusMsg({ type: 'error', text: `خطأ أثناء الاختبار: ${e?.message}` });
    } finally {
      setIsLiveTestingUsage(false);
    }
  };

  const handleResetDailyUsage = () => {
    const updated = OmranAIService.resetDailyUsage();
    setUsageMetrics(updated);
    setAiSaveSuccessMsg('تم تصفير عداد استهلاك اليوم للبدء من جديد (0 طلب).');
    setTimeout(() => setAiSaveSuccessMsg(null), 4000);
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

  const handleTestMasterKey = async () => {
    if (!masterKeyInput.trim()) {
      setMasterTestResult({
        success: false,
        latencyMs: 0,
        responseText: '',
        error: 'يرجى إدخال مفتاح Gemini API قبل بدء الاختبار'
      });
      return;
    }

    setIsTestingMasterKey(true);
    setMasterTestResult(null);
    try {
      const res = await OmranAIService.testApiKeyAndModel(masterKeyInput, masterModelInput, false);
      setMasterTestResult(res);
    } catch (err: any) {
      setMasterTestResult({
        success: false,
        latencyMs: 0,
        responseText: '',
        error: err?.message || 'تعذر الاتصال بـ Google'
      });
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
      setAiSaveSuccessMsg('تم حفظ واعتماد مفتاح الذكاء الاصطناعي الرئيسي وسياسات الفئات للمنصة بنجاح.');
      setTimeout(() => setAiSaveSuccessMsg(null), 6000);
    } catch (e: any) {
      setStatusMsg({ type: 'error', text: `خطأ أثناء الحفظ: ${e?.message}` });
    } finally {
      setIsSavingAIConfig(false);
    }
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
    setAiSaveSuccessMsg('تم تحديث سياسة عزل المفتاح لهذه الفئة وحفظها سحابياً.');
    setTimeout(() => setAiSaveSuccessMsg(null), 4000);
  };

  const handleTestAllocKey = async () => {
    if (!allocKey.trim()) {
      setAllocTestResult({
        success: false,
        latencyMs: 0,
        responseText: '',
        error: 'يرجى إدخال مفتاح API المخصص لهذه الجهة قبل الاختبار'
      });
      return;
    }
    setIsTestingAllocKey(true);
    setAllocTestResult(null);
    try {
      // Pass isScopedTest = true so testing a scoped key never overrides dynamicMasterApiKey
      const res = await OmranAIService.testApiKeyAndModel(allocKey, allocModel, true);
      setAllocTestResult(res);
    } catch (err: any) {
      setAllocTestResult({
        success: false,
        latencyMs: 0,
        responseText: '',
        error: err?.message || 'تعذر الاتصال'
      });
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
    if (!allocName.trim()) {
      setStatusMsg({ type: 'error', text: 'يرجى كتابة اسم التخصيص أو الجهة' });
      return;
    }
    if (!allocKey.trim()) {
      setStatusMsg({ type: 'error', text: 'يرجى إدخال مفتاح API المخصص' });
      return;
    }
    if (allocScopeType === 'person' && allocSelectedTeacherIds.length === 0) {
      setStatusMsg({ type: 'error', text: 'يرجى اختيار شخص واحد على الأقل للتخصيص الشخصي.' });
      return;
    }
    if (allocScopeType === 'halaqah' && !allocSelectedHalaqahId) {
      setStatusMsg({ type: 'error', text: 'يرجى اختيار الحلقة المستهدفة للعزل.' });
      return;
    }
    if (allocScopeType === 'complex' && !allocSelectedComplexId) {
      setStatusMsg({ type: 'error', text: 'يرجى اختيار المجمع المستهدف للعزل.' });
      return;
    }

    const selectedHalaqahObj = halaqahs.find(h => h.id === allocSelectedHalaqahId);
    const selectedComplexObj = complexes.find(c => c.id === allocSelectedComplexId);
    const selectedTeachersNames = teachers
      .filter(t => allocSelectedTeacherIds.includes(t.id))
      .map(t => t.name);

    const effectiveTargetRole: AIGroupKeyAllocation['targetRole'] =
      allocScopeType === 'complex' || allocScopeType === 'halaqah'
        ? 'custom_group'
        : allocTargetRole;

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

    const updatedConfig: PlatformAIConfig = {
      ...aiConfig,
      groupAllocations: updatedAllocations
    };

    await OmranAIService.saveConfig(updatedConfig);
    setAiConfig(updatedConfig);
    setIsAddGroupModalOpen(false);
    setEditingAllocationId(null);
    setAllocName('');
    setAllocKey('');
    setAllocSelectedTeacherIds([]);
    setAllocSelectedHalaqahId('');
    setAllocSelectedComplexId('');
    setAllocTestResult(null);
    setAiSaveSuccessMsg(`تم حفظ تخصيص المفتاح المعزول (${newRule.name}) بنجاح.`);
    setTimeout(() => setAiSaveSuccessMsg(null), 5000);
  };

  const handleDeleteAllocRule = async (id: string) => {
    const updated = (aiConfig.groupAllocations || []).filter(a => a.id !== id);
    const updatedConfig: PlatformAIConfig = {
      ...aiConfig,
      groupAllocations: updated
    };
    await OmranAIService.saveConfig(updatedConfig);
    setAiConfig(updatedConfig);
  };

  const handleToggleAllocRule = async (id: string) => {
    const updated = (aiConfig.groupAllocations || []).map(a =>
      a.id === id ? { ...a, isEnabled: !a.isEnabled } : a
    );
    const updatedConfig: PlatformAIConfig = {
      ...aiConfig,
      groupAllocations: updated
    };
    await OmranAIService.saveConfig(updatedConfig);
    setAiConfig(updatedConfig);
  };

  // Handle Full Export to Local JSON
  const handleExport = async () => {
    setIsExporting(true);
    setStatusMsg(null);
    try {
      const backupData = await OmranDataService.exportFullBackup();
      const jsonStr = JSON.stringify(backupData, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = url;
      const dateStr = new Date().toISOString().split('T')[0];
      link.download = `omran_quran_backup_${dateStr}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setStatusMsg({
        type: 'success',
        text: 'تم تصدير النسخة الاحتياطية الكاملة لبيانات المنصة بنجاح!'
      });
    } catch (e: any) {
      setStatusMsg({
        type: 'error',
        text: 'فشل تصدير النسخة الاحتياطية: ' + (e.message || 'خطأ غير معروف')
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportGoogleDrive = async () => {
    setIsExportingDrive(true);
    setStatusMsg(null);
    setDriveExportResult(null);

    try {
      const targetCompId = activeComplex?.id || googleAuthConfig?.complexId;
      const targetCompName = activeComplex?.name || googleAuthConfig?.complexName;
      let token = await GoogleWorkspaceService.getValidAccessToken(targetCompId);
      if (!token) {
        const linkRes = await GoogleWorkspaceService.linkGoogleAccount(targetCompId, targetCompName);
        token = linkRes.accessToken;
        if (onRefreshGoogleAuth) await onRefreshGoogleAuth();
      }

      const backupData = await OmranDataService.exportFullBackup();
      const res = await GoogleWorkspaceService.exportBackupToGoogleDrive(backupData, googleAuthConfig, targetCompId);
      setDriveExportResult(res);

      setStatusMsg({
        type: 'success',
        text: `تم حفظ النسخة الاحتياطية بنجاح في Google Drive داخل مجلد "${res.folderName}"!`,
        linkUrl: res.webViewLink,
        linkText: 'فتح الملف في Google Drive ↗'
      });
    } catch (e: any) {
      setStatusMsg({
        type: 'error',
        text: 'تعذر تصدير النسخة إلى Google Drive: ' + (e.message || 'يرجى ربط حساب Google أولاً')
      });
    } finally {
      setIsExportingDrive(false);
    }
  };

  const handleExportGoogleSheets = async () => {
    setIsExportingSheets(true);
    setStatusMsg(null);
    setSheetsExportResult(null);

    try {
      const targetCompId = activeComplex?.id || googleAuthConfig?.complexId;
      const targetCompName = activeComplex?.name || googleAuthConfig?.complexName;
      let token = await GoogleWorkspaceService.getValidAccessToken(targetCompId);
      if (!token) {
        const linkRes = await GoogleWorkspaceService.linkGoogleAccount(targetCompId, targetCompName);
        token = linkRes.accessToken;
        if (onRefreshGoogleAuth) await onRefreshGoogleAuth();
      }

      const backupData = await OmranDataService.exportFullBackup();
      const res = await GoogleWorkspaceService.exportFullPlatformBackupToGoogleSheet(backupData, token);
      setSheetsExportResult(res);

      setStatusMsg({
        type: 'success',
        text: 'تم إنشاء وتصدير النسخة الاحتياطية الشاملة إلى جداول Google Sheets بنجاح!',
        linkUrl: res.spreadsheetUrl,
        linkText: 'فتح جدول البيانات في Google Sheets ↗'
      });
    } catch (e: any) {
      setStatusMsg({
        type: 'error',
        text: 'تعذر التصدير إلى Google Sheets: ' + (e.message || 'يرجى ربط حساب Google أولاً')
      });
    } finally {
      setIsExportingSheets(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        const backupData: FullBackupData = JSON.parse(content);

        if (!backupData || (!Array.isArray(backupData.students) && !Array.isArray(backupData.attendance))) {
          throw new Error('الملف لا يحتوي على بيانات نسخة احتياطية صالحة لمنصة عمران.');
        }

        setPendingRestore(backupData);
      } catch (err: any) {
        setStatusMsg({
          type: 'error',
          text: 'الملف غير صالح أو تالف: ' + err.message
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestore) return;
    const backupDataToRestore = pendingRestore;
    setPendingRestore(null);
    setIsImporting(true);
    setStatusMsg(null);

    setIsImportModalOpen(true);
    setImportProgress(2);
    setImportStageText('بدء تحليل ملف النسخة الاحتياطية وإعداد الاتصال بقاعدة البيانات...');
    setImportDetailText('جاري فحص سلامة الجداول والسجلات...');
    setIsImportComplete(false);
    setImportError(null);
    setImportStats(null);

    try {
      const stats = await OmranDataService.importFullBackup(
        backupDataToRestore,
        (progress, stageName, detailText) => {
          setImportProgress(progress);
          setImportStageText(stageName);
          if (detailText) setImportDetailText(detailText);
        }
      );
      setImportStats(stats);
      setImportProgress(100);
      setImportStageText('اكتمل الاستيراد بنجاح 100% وحُفظت كافة البيانات!');
      setImportDetailText('تمت مزامنة كافة الجداول في Firestore بنجاح.');
      setIsImportComplete(true);
      await onRefreshAllData();
      setStatusMsg({
        type: 'success',
        text: `تمت استعادة البيانات بنجاح: (${stats.studentsCount}) طالب، (${stats.attendanceCount}) سجل حضور، (${stats.halaqahsCount || 0}) حلقة، و (${stats.complexesCount || 0}) مجمع!`
      });
    } catch (err: any) {
      setImportError(err.message || 'فشل استيراد النسخة الاحتياطية');
      setStatusMsg({
        type: 'error',
        text: 'فشل استيراد النسخة الاحتياطية: ' + (err.message || 'خطأ غير متوقع')
      });
    } finally {
      setIsImporting(false);
    }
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
        teachers
          .filter(t => rule.assignedTeacherIds?.includes(t.id))
          .map(t => t.name)
          .join('، ') ||
        `${rule.assignedTeacherIds?.length || 0} مستخدم`;
      return { label: 'شخص محدد', target: names };
    }
    if (scope === 'halaqah') {
      const hName =
        rule.halaqahName ||
        halaqahs.find(h => h.id === (rule.halaqahId || rule.assignedHalaqahIds?.[0]))?.name ||
        'حلقة محددة';
      return { label: 'حلقة محددة', target: hName };
    }
    if (scope === 'complex') {
      const cName =
        rule.complexName ||
        complexes.find(c => c.id === rule.complexId)?.name ||
        'مجمع محدد';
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

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-10" style={{ color: lightTheme.text }} dir="rtl">
      {/* Top Banner */}
      <div
        className="border-2 border-b-4 rounded-[32px] p-6 sm:p-8 shadow-sm relative overflow-hidden"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow
        }}
      >
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span
                className="text-xs px-3 py-1 rounded-full font-bold border flex items-center gap-1.5"
                style={{
                  backgroundColor: lightTheme.accentSoft,
                  color: lightTheme.accentInk,
                  borderColor: lightTheme.accentSoftBorder
                }}
              >
                <Sparkles className="w-3.5 h-3.5" style={{ color: lightTheme.accent }} />
                رتبة الإدارة المركزية وتطوير المنصة
              </span>
              <span
                className="text-xs px-3 py-1 rounded-full font-bold border"
                style={{
                  backgroundColor: lightTheme.secondary,
                  color: lightTheme.subtext,
                  borderColor: lightTheme.border
                }}
              >
                النسخ الاحتياطي، الذكاء الاصطناعي، والبريد
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black font-heading" style={{ color: lightTheme.text }}>
              الإعدادات المتقدمة والنسخ الاحتياطي (أخرى)
            </h2>
            <p className="text-xs sm:text-sm max-w-2xl leading-relaxed" style={{ color: lightTheme.subtext }}>
              إدارة مفاتيح الذكاء الاصطناعي بعزل تام حسب الشخص أو الحلقة أو المجمع، إعدادات البريد الدائم (SMTP)، روابط الاعتماد والاستضافة، والنسخ الاحتياطي الشامل. (انتقلت إدارة قواعد البيانات المستقلة إلى تبويب «قواعد البيانات»).
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => setIsMailSetupModalOpen(true)}
              className="px-4 py-3 rounded-2xl border-2 border-b-4 font-black text-xs sm:text-sm flex items-center gap-2 transition-all cursor-pointer active:translate-y-[2px] active:border-b-2"
              style={{
                backgroundColor: lightTheme.secondary,
                borderColor: lightTheme.border,
                borderBottomColor: lightTheme.cardShadow,
                color: lightTheme.text
              }}
            >
              <Mail className="w-4 h-4" style={{ color: lightTheme.accent }} />
              <span>إعدادات البريد (SMTP)</span>
            </button>

            <button
              type="button"
              onClick={handleExport}
              disabled={isExporting}
              className="px-5 py-3 rounded-2xl border-2 border-b-4 font-black text-xs sm:text-sm shadow-sm flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 active:translate-y-[2px] active:border-b-2"
              style={{
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              }}
            >
              <Download className="w-4 h-4 stroke-[2.5]" />
              <span>{isExporting ? 'جاري التصدير...' : 'تصدير شامل للمنصة'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Status Messages */}
      {statusMsg && (
        <div
          className="p-4 sm:p-5 rounded-2xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm font-bold shadow-sm"
          style={
            statusMsg.type === 'success'
              ? {
                  backgroundColor: lightTheme.accentSoft,
                  borderColor: lightTheme.accent,
                  color: lightTheme.accentInk
                }
              : {
                  backgroundColor: lightTheme.isDark ? '#450A0A' : '#FEF2F2',
                  borderColor: '#EF4444',
                  color: lightTheme.isDark ? '#FECACA' : '#B91C1C'
                }
          }
        >
          <div className="flex items-center gap-3">
            {statusMsg.type === 'success' ? (
              <CheckCircle className="w-5 h-5 shrink-0" style={{ color: lightTheme.accent }} />
            ) : (
              <AlertTriangle className="w-5 h-5 shrink-0 text-red-500" />
            )}
            <span>{statusMsg.text}</span>
          </div>
          {statusMsg.linkUrl && (
            <a
              href={statusMsg.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-black shadow-sm shrink-0 cursor-pointer"
              style={{
                backgroundColor: lightTheme.accent,
                color: lightTheme.accentText
              }}
            >
              <span>{statusMsg.linkText || 'عرض في Google Drive'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION: AI PLATFORM KEY & STRICT ISOLATION ROUTING                       */}
      {/* ========================================================================= */}
      {isDeveloper && (
        <div
          className="border-2 border-b-4 rounded-[32px] p-6 sm:p-8 space-y-6 shadow-sm"
          style={{
            backgroundColor: lightTheme.card,
            borderColor: lightTheme.border,
            borderBottomColor: lightTheme.cardShadow
          }}
        >
          <div
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b"
            style={{ borderColor: lightTheme.border }}
          >
            <div className="flex items-center gap-3.5">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm shrink-0 border-2 border-b-4"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                <Bot className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-black font-heading" style={{ color: lightTheme.text }}>
                    منظومة ومفاتيح الذكاء الاصطناعي للمنصة (Google Gemini AI)
                  </h3>
                  <span
                    className="text-[10px] px-2.5 py-0.5 rounded-full font-bold border"
                    style={{
                      backgroundColor: lightTheme.accentSoft,
                      color: lightTheme.accentInk,
                      borderColor: lightTheme.accentSoftBorder
                    }}
                  >
                    عزل صارم للمفاتيح
                  </span>
                </div>
                <p className="text-xs mt-0.5" style={{ color: lightTheme.subtext }}>
                  تحكم دقيق بالمفتاح الرئيسي وتخصيص مفاتيح معزولة تماماً لشخص أو حلقة أو مجمع أو فئة دون أي رجوع للمفتاح الرئيسي.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openNewAllocModal}
              className="px-4 py-2.5 rounded-xl border-2 border-b-4 text-xs font-black shadow-sm transition-all cursor-pointer flex items-center gap-1.5 self-start sm:self-auto active:translate-y-[2px] active:border-b-2"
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

          {/* AI QUOTA & USAGE MONITOR */}
          {(() => {
            const stats = OmranAIService.getComputedUsageStats(usageMetrics);
            const {
              dailyLimit,
              requestsToday,
              remainingToday,
              percentUsed,
              percentUsedBar,
              percentRemaining,
              isNearLimit,
              isDailyExceeded: isExceeded
            } = stats;

            const now = new Date();
            const midnight = new Date(now);
            midnight.setHours(24, 0, 0, 0);
            const diffMs = midnight.getTime() - now.getTime();
            const hoursToReset = Math.floor(diffMs / (1000 * 60 * 60));
            const minutesToReset = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

            return (
              <div
                className="rounded-2xl p-5 sm:p-6 space-y-5 border-2"
                style={{
                  backgroundColor: lightTheme.secondary,
                  borderColor: lightTheme.border
                }}
              >
                <div
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b"
                  style={{ borderColor: lightTheme.border }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
                      style={{
                        backgroundColor: lightTheme.card,
                        borderColor: lightTheme.accentSoftBorder,
                        color: lightTheme.accent
                      }}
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
                          : `حصة مخصصة (${dailyLimit.toLocaleString('ar-SA')} طلب/يوم)`}
                      </p>
                    </div>
                  </div>

                  <span
                    className="px-3 py-1 rounded-full text-xs font-black border self-start sm:self-auto"
                    style={
                      isExceeded
                        ? { backgroundColor: '#FEF2F2', color: '#B91C1C', borderColor: '#FCA5A5' }
                        : isNearLimit
                        ? { backgroundColor: '#FFFBEB', color: '#B45309', borderColor: '#FCD34D' }
                        : { backgroundColor: lightTheme.accentSoft, color: lightTheme.accentInk, borderColor: lightTheme.accentSoftBorder }
                    }
                  >
                    {isExceeded ? 'تم استنفاد الحصة اليومية' : isNearLimit ? 'اقتراب من 85% من الحصة' : 'الحصة متوفرة ومستقرة'}
                  </span>
                </div>

                {/* 4 KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl border space-y-1.5" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                    <div className="text-[11px] font-bold" style={{ color: lightTheme.subtext }}>الحد الأقصى اليومي (RPD)</div>
                    <div className="text-lg sm:text-xl font-black font-mono" style={{ color: lightTheme.text }}>
                      {dailyLimit.toLocaleString('ar-SA')}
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
                              : { backgroundColor: lightTheme.secondary, color: lightTheme.subtext, borderColor: lightTheme.border }
                          }
                        >
                          {tier === 'free' ? 'مجاني' : tier === 'pay_as_you_go' ? 'مرن' : 'تخصيص'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border space-y-1.5" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                    <div className="text-[11px] font-bold" style={{ color: lightTheme.subtext }}>المستهلك اليوم</div>
                    <div className="text-lg sm:text-xl font-black font-mono" style={{ color: lightTheme.text }}>
                      {requestsToday.toLocaleString('ar-SA')}
                    </div>
                    <div className="text-[10px] font-bold" style={{ color: lightTheme.subtext }}>نسبة الاستهلاك: {percentUsed}%</div>
                  </div>

                  <div className="p-3.5 rounded-xl border-2 space-y-1.5" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.accent }}>
                    <div className="flex items-center justify-between text-[11px] font-bold" style={{ color: lightTheme.subtext }}>
                      <span>الرصيد المتبقي</span>
                      <span className="px-1.5 py-0.5 rounded font-black" style={{ backgroundColor: lightTheme.accentSoft, color: lightTheme.accentInk }}>
                        {percentRemaining}%
                      </span>
                    </div>
                    <div className="text-lg sm:text-xl font-black font-mono" style={{ color: lightTheme.accentInk }}>
                      {remainingToday.toLocaleString('ar-SA')}
                    </div>
                    <div className="text-[10px]" style={{ color: lightTheme.subtext }}>طلب متبقٍ لليوم</div>
                  </div>

                  <div className="p-3.5 rounded-xl border space-y-1.5" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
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

                {/* Progress Bar */}
                <div className="space-y-2">
                  <div
                    className="w-full h-6 rounded-2xl p-1 border relative overflow-hidden flex items-center"
                    style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
                  >
                    <div
                      className="h-full rounded-xl transition-all duration-500 flex items-center justify-end px-2"
                      style={{
                        width: `${percentUsedBar}%`,
                        backgroundColor: isExceeded ? '#EF4444' : isNearLimit ? '#F59E0B' : lightTheme.accent
                      }}
                    >
                      {percentUsed > 10 && (
                        <span className="text-[10px] font-black font-mono" style={{ color: lightTheme.accentText }}>
                          {percentUsed}%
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
                        style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>تصفير العداد</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* MASTER KEY SECTION */}
          <div
            className="border-2 rounded-2xl p-5 sm:p-6 space-y-4"
            style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3" style={{ borderColor: lightTheme.border }}>
              <div className="flex items-center gap-2.5">
                <Key className="w-5 h-5" style={{ color: lightTheme.accent }} />
                <div>
                  <h4 className="text-sm font-black" style={{ color: lightTheme.text }}>
                    مفتاح الذكاء الاصطناعي الرئيسي للمنصة (Master Gemini Key)
                  </h4>
                  <p className="text-[11px]" style={{ color: lightTheme.subtext }}>
                    يُستخدم فقط للفئات التي لم يُخصّص لها مفتاح معزول أو سياسة مجموعة مستقلة.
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
                    style={{
                      backgroundColor: lightTheme.inputBg,
                      borderColor: lightTheme.border,
                      color: lightTheme.text
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowMasterKey(!showMasterKey)}
                    className="absolute left-3 cursor-pointer"
                    style={{ color: lightTheme.subtext }}
                    title={showMasterKey ? 'إخفاء الرمز' : 'إظهار الرمز'}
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
                  style={{
                    backgroundColor: lightTheme.inputBg,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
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
                  style={{
                    backgroundColor: lightTheme.card,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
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

          {/* ROLE POLICIES MATRIX */}
          <div
            className="border-2 rounded-2xl p-5 space-y-3"
            style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}
          >
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4" style={{ color: lightTheme.accent }} />
              <h4 className="text-sm font-black" style={{ color: lightTheme.text }}>
                سياسة تشغيل الذكاء الاصطناعي لكل فئة (بدون رجوع صامت للمفتاح الرئيسي عند العزل)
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
                <div
                  key={item.key}
                  className="p-3 rounded-xl border space-y-2"
                  style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}
                >
                  <div className="text-xs font-black" style={{ color: lightTheme.text }}>{item.label}</div>
                  <select
                    value={aiConfig.rolePolicies?.[item.key] || 'master'}
                    onChange={e => handleUpdateRolePolicy(item.key, e.target.value as 'master' | 'group' | 'disabled')}
                    className="w-full border rounded-lg px-2.5 py-1.5 text-xs font-bold outline-none cursor-pointer"
                    style={{
                      backgroundColor: lightTheme.inputBg,
                      borderColor: lightTheme.border,
                      color: lightTheme.text
                    }}
                  >
                    <option value="master">المفتاح الرئيسي للمنصة</option>
                    <option value="group">مفتاح مخصص معزول فقط</option>
                    <option value="disabled">معطل لهذه الفئة</option>
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* STRICT ALLOCATIONS LIST */}
          <div
            className="border-2 rounded-2xl p-5 sm:p-6 space-y-4"
            style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3" style={{ borderColor: lightTheme.border }}>
              <div className="flex items-center gap-2.5">
                <Sliders className="w-5 h-5" style={{ color: lightTheme.accent }} />
                <div>
                  <h4 className="text-sm font-black" style={{ color: lightTheme.text }}>
                    المفاتيح المعزولة حسب الشخص أو الحلقة أو المجمع أو الفئة
                  </h4>
                  <p className="text-[11px]" style={{ color: lightTheme.subtext }}>
                    أي شخص أو حلقة أو مجمع يطابق قاعدة هنا يستخدم مفتاحه المعزول حصراً ولا يعود للمفتاح الرئيسي أو مفتاح السيرفر إطلاقاً.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={openNewAllocModal}
                className="px-3.5 py-2 rounded-xl border-2 text-xs font-bold cursor-pointer flex items-center gap-1.5 self-start sm:self-auto"
                style={{
                  backgroundColor: lightTheme.card,
                  borderColor: lightTheme.accentSoftBorder,
                  color: lightTheme.accentInk
                }}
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
                        backgroundColor: lightTheme.card,
                        borderColor: rule.isEnabled ? lightTheme.accentSoftBorder : lightTheme.border,
                        opacity: rule.isEnabled ? 1 : 0.65
                      }}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black" style={{ color: lightTheme.text }}>{rule.name}</span>
                          <span
                            className="text-[10px] px-2.5 py-0.5 rounded-full font-bold border"
                            style={{
                              backgroundColor: lightTheme.accentSoft,
                              color: lightTheme.accentInk,
                              borderColor: lightTheme.accentSoftBorder
                            }}
                          >
                            {info.label}: {info.target}
                          </span>
                          <span
                            className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold border"
                            style={{
                              backgroundColor: lightTheme.secondary,
                              color: lightTheme.text,
                              borderColor: lightTheme.border
                            }}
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
                            {rule.isEnabled ? 'نشط ومعزول' : 'معطل (يحجب الذكاء للجهة)'}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono flex items-center gap-2" style={{ color: lightTheme.subtext }}>
                          <span>المفتاح: {rule.apiKey ? `${rule.apiKey.substring(0, 6)}••••••${rule.apiKey.slice(-4)}` : 'غير محدد'}</span>
                          {rule.lastTestStatus && (
                            <span>
                              ({rule.lastTestStatus === 'success' ? `تم الاختبار: ${rule.lastTestLatencyMs || 0}ms` : 'فشل الاختبار'})
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleAllocRule(rule.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer"
                          style={{
                            backgroundColor: lightTheme.secondary,
                            borderColor: lightTheme.border,
                            color: lightTheme.text
                          }}
                        >
                          {rule.isEnabled ? 'تعطيل' : 'تفعيل'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditAllocModal(rule)}
                          className="p-1.5 rounded-lg border cursor-pointer"
                          style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.accentInk }}
                          title="تعديل"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAllocRule(rule.id)}
                          className="p-1.5 rounded-lg bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 cursor-pointer"
                          title="حذف التخصيص"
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
                style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}
              >
                <p className="text-xs font-black" style={{ color: lightTheme.text }}>لا توجد مفاتيح معزولة مخصصة حالياً</p>
                <p className="text-[11px] max-w-lg mx-auto" style={{ color: lightTheme.subtext }}>
                  يمكنك تخصيص مفتاح مستقل لكل معلم، مشرف، حلقة، أو مجمع بحيث يعمل بمفتاحه المعزول فقط دون أي رجوع للمفتاح الرئيسي.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION: DEVELOPER GOOGLE OAUTH & RENDER / DOMAIN READINESS               */}
      {/* ========================================================================= */}
      {isDeveloper && (
        <div
          className="border-2 border-b-4 rounded-[32px] p-6 sm:p-8 space-y-6 shadow-sm"
          style={{
            backgroundColor: lightTheme.card,
            borderColor: lightTheme.border,
            borderBottomColor: lightTheme.cardShadow
          }}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b" style={{ borderColor: lightTheme.border }}>
            <div className="flex items-center gap-3.5">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border-2 border-b-4"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                <ShieldCheck className="w-6 h-6 stroke-[2.5]" />
              </div>
              <div>
                <h3 className="text-lg font-black font-heading" style={{ color: lightTheme.text }}>
                  روابط اعتماد Google OAuth وسياسة الخصوصية والنشر السحابي
                </h3>
                <p className="text-xs mt-0.5" style={{ color: lightTheme.subtext }}>
                  روابط جاهزة للنسخ إلى Google Cloud Console و Firebase Auth عند استضافة المنصة على Render أو أي نطاق مخصص.
                </p>
              </div>
            </div>
          </div>

          <div
            className="border rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3"
            style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}
          >
            <div className="flex items-center gap-2.5">
              <Globe className="w-5 h-5 shrink-0" style={{ color: lightTheme.accent }} />
              <div>
                <span className="text-xs font-bold block" style={{ color: lightTheme.text }}>رابط المنصة الحالي المكتشف تلقائياً:</span>
                <span
                  className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg border inline-block mt-1"
                  style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.accentInk }}
                  dir="ltr"
                >
                  {detectedOrigin || 'غير محدد'}
                </span>
              </div>
            </div>

            <div className="w-full md:w-auto">
              <label className="block text-[11px] font-bold mb-1" style={{ color: lightTheme.subtext }}>
                توليد الروابط لنطاق مخصص (مثال: Render أو دومين خاص):
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="omran-quran.onrender.com"
                  value={customDomainInput}
                  onChange={e => setCustomDomainInput(e.target.value)}
                  className="border-2 rounded-xl px-3 py-1.5 text-xs font-mono outline-none w-full sm:w-64"
                  style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                  dir="ltr"
                />
                {customDomainInput && (
                  <button
                    type="button"
                    onClick={() => setCustomDomainInput('')}
                    className="px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer shrink-0"
                    style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }}
                  >
                    استعادة
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[
              { id: 'privacy', title: 'رابط سياسة الخصوصية (Privacy Policy)', value: activePrivacyUrl, href: activePrivacyUrl },
              { id: 'home', title: 'رابط الصفحة الرئيسية (Home Page)', value: activeHomeUrl, href: activeHomeUrl },
              { id: 'domain', title: 'النطاق المصرح به (Authorized Domain)', value: activeHostname },
              { id: 'origin', title: 'أصل JavaScript المصرح به (JS Origin)', value: activeBaseUrl }
            ].map(item => (
              <div
                key={item.id}
                className="border rounded-2xl p-4 space-y-3 flex flex-col justify-between"
                style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}
              >
                <div>
                  <span className="text-xs font-black block mb-1.5" style={{ color: lightTheme.text }}>{item.title}</span>
                  <div
                    className="p-2.5 rounded-xl border font-mono text-xs font-bold break-all"
                    style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.accentInk }}
                    dir="ltr"
                  >
                    {item.value}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyText(item.value, item.id)}
                    className="flex-1 py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: lightTheme.accent, color: lightTheme.accentText }}
                  >
                    {copiedField === item.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedField === item.id ? 'تم النسخ!' : 'نسخ'}</span>
                  </button>
                  {item.href && (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2 px-3 rounded-xl border text-xs font-bold flex items-center gap-1"
                      style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }}
                    >
                      <span>فتح</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SECTION 2: GENERAL PLATFORM FULL BACKUPS (Sheets, Drive, JSON)          */}
      {/* ========================================================================= */}
      <div className="space-y-4">
        <h3 className="text-sm font-black flex items-center gap-2" style={{ color: lightTheme.text }}>
          <Server className="w-4 h-4" style={{ color: lightTheme.accent }} />
          <span>النسخ الاحتياطي العام لكامل المنصة:</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Card 1: Google Sheets */}
          <div
            className="border-2 border-b-4 rounded-[28px] p-6 space-y-5 shadow-sm flex flex-col justify-between"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl border-2 flex items-center justify-center" style={{ backgroundColor: lightTheme.secondary, borderColor: '#16A34A', color: '#16A34A' }}>
                  <Database className="w-6 h-6" />
                </div>
                <span className="text-[10px] px-2.5 py-1 rounded-full font-bold border" style={{ backgroundColor: '#F0FDF4', borderColor: '#BBF7D0', color: '#15803D' }}>
                  Google Sheets
                </span>
              </div>
              <h3 className="text-base font-black" style={{ color: lightTheme.text }}>جداول Google Sheets</h3>
              <p className="text-xs leading-relaxed" style={{ color: lightTheme.subtext }}>
                تصدير نسخة شاملة إلى Google Sheets تضم تبويبات متعددة للطلاب والحضور والتسميع والاختبارات.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleExportGoogleSheets}
                disabled={isExportingSheets}
                className="w-full py-3 px-4 rounded-2xl border-2 border-b-4 bg-emerald-600 hover:bg-emerald-700 border-emerald-700 border-b-emerald-900 disabled:opacity-50 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>{isExportingSheets ? 'جاري التصدير...' : 'تصدير إلى Google Sheets'}</span>
              </button>
              {sheetsExportResult && (
                <a
                  href={sheetsExportResult.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-center py-2 px-3 rounded-xl border text-xs font-bold"
                  style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.accentInk }}
                >
                  فتح الجدول ↗
                </a>
              )}
            </div>
          </div>

          {/* Card 2: Google Drive */}
          <div
            className="border-2 border-b-4 rounded-[28px] p-6 space-y-5 shadow-sm flex flex-col justify-between"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-2xl border-2 flex items-center justify-center" style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accentSoftBorder, color: lightTheme.accent }}>
                  <Cloud className="w-6 h-6" />
                </div>
                <span className="text-[10px] px-2.5 py-1 rounded-full font-bold border" style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accentSoftBorder, color: lightTheme.accentInk }}>
                  Google Drive
                </span>
              </div>
              <h3 className="text-base font-black" style={{ color: lightTheme.text }}>نسخ في Google Drive</h3>
              <p className="text-xs leading-relaxed" style={{ color: lightTheme.subtext }}>
                حفظ ملف النسخة الاحتياطية مباشرة في Google Drive داخل مجلد «نسخ منصة عمران القرآنية الاحتياطية».
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={handleExportGoogleDrive}
                disabled={isExportingDrive}
                className="w-full py-3 px-4 rounded-2xl border-2 border-b-4 disabled:opacity-50 font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                <Cloud className="w-4 h-4" />
                <span>{isExportingDrive ? 'جاري التصدير...' : 'تصدير إلى Google Drive'}</span>
              </button>
              {driveExportResult && (
                <a
                  href={driveExportResult.webViewLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-center py-2 px-3 rounded-xl border text-xs font-bold"
                  style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.accentInk }}
                >
                  فتح الملف في Drive ↗
                </a>
              )}
            </div>
          </div>

          {/* Card 3: Local JSON Export */}
          <div
            className="border-2 border-b-4 rounded-[28px] p-6 space-y-5 shadow-sm flex flex-col justify-between"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
          >
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl border-2 flex items-center justify-center" style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.accentSoftBorder, color: lightTheme.accent }}>
                <Download className="w-6 h-6" />
              </div>
              <h3 className="text-base font-black" style={{ color: lightTheme.text }}>تنزيل نسخة شاملة (JSON)</h3>
              <p className="text-xs leading-relaxed" style={{ color: lightTheme.subtext }}>
                ملف JSON متكامل يحفظ الطلاب والحلقات والتقييمات والشعارات والتواقيع بصيغة Base64.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExport}
              disabled={isExporting}
              className="w-full py-3 px-4 rounded-2xl border-2 border-b-4 disabled:opacity-50 font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
              style={{
                backgroundColor: lightTheme.secondary,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentInk
              }}
            >
              <Download className="w-4 h-4" />
              <span>{isExporting ? 'جاري التجهيز...' : 'تنزيل ملف النسخة (.json)'}</span>
            </button>
          </div>

          {/* Card 4: Local JSON Import */}
          <div
            className="border-2 border-b-4 rounded-[28px] p-6 space-y-5 shadow-sm flex flex-col justify-between"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
          >
            <div className="space-y-3">
              <div className="w-12 h-12 rounded-2xl border-2 flex items-center justify-center text-emerald-600" style={{ backgroundColor: lightTheme.secondary, borderColor: '#10B981' }}>
                <Upload className="w-6 h-6" />
              </div>
              <h3 className="text-base font-black" style={{ color: lightTheme.text }}>استعادة من ملف JSON</h3>
              <p className="text-xs leading-relaxed" style={{ color: lightTheme.subtext }}>
                اختر ملف نسخة احتياطية بصيغة JSON لاستعادة جميع السجلات ومزامنتها في قاعدة البيانات.
              </p>
            </div>
            <label
              className="w-full py-3 px-4 rounded-2xl border-2 border-b-4 font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
              style={{
                backgroundColor: lightTheme.secondary,
                borderColor: '#10B981',
                borderBottomColor: '#059669',
                color: lightTheme.isDark ? '#6EE7B7' : '#047857'
              }}
            >
              <Upload className="w-4 h-4" />
              <span>{isImporting ? 'جاري الاستيراد...' : 'اختيار ملف (.json)'}</span>
              <input type="file" accept=".json" disabled={isImporting} onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
        </div>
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
              <button
                type="button"
                onClick={() => setIsAddGroupModalOpen(false)}
                className="text-xs font-bold underline cursor-pointer"
                style={{ color: lightTheme.subtext }}
              >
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
                  placeholder="مثال: مفتاح الشيخ أحمد، مفتاح حلقة أبي بكر، مفتاح مجمع النور"
                  className="w-full border-2 rounded-xl px-3 py-2 text-xs outline-none"
                  style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                />
              </div>

              {/* Scope Selector */}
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
                        className="py-2 px-2.5 rounded-xl border-2 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition-all"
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

              {/* Scope-specific picker */}
              {allocScopeType === 'person' && (
                <div className="space-y-1.5 p-3 rounded-xl border" style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}>
                  <span className="block text-xs font-bold">اختر المعلم أو المشرف المستهدف:</span>
                  <div className="max-h-36 overflow-y-auto space-y-1 text-xs">
                    {teachers.length === 0 ? (
                      <p className="text-[11px]" style={{ color: lightTheme.subtext }}>لا يوجد معلمون أو مشرفون مسجلون حالياً.</p>
                    ) : (
                      teachers.map(t => {
                        const isSelected = allocSelectedTeacherIds.includes(t.id);
                        return (
                          <label
                            key={t.id}
                            className="flex items-center gap-2 p-1.5 rounded-lg cursor-pointer select-none"
                            style={{ backgroundColor: isSelected ? lightTheme.accentSoft : 'transparent' }}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() =>
                                setAllocSelectedTeacherIds(prev =>
                                  isSelected ? prev.filter(id => id !== t.id) : [...prev, t.id]
                                )
                              }
                              style={{ accentColor: lightTheme.accent }}
                            />
                            <span className="font-bold">
                              {t.name} ({t.role === 'supervisor' ? 'مشرف' : 'معلم'})
                            </span>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {allocScopeType === 'halaqah' && (
                <div>
                  <label className="block text-xs font-bold mb-1">اختر الحلقة المستهدفة:</label>
                  <select
                    value={allocSelectedHalaqahId}
                    onChange={e => setAllocSelectedHalaqahId(e.target.value)}
                    className="w-full border-2 rounded-xl px-3 py-2 text-xs font-bold outline-none cursor-pointer"
                    style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                  >
                    <option value="">-- اختر الحلقة --</option>
                    {halaqahs.map(h => (
                      <option key={h.id} value={h.id}>
                        {h.name} {h.mosqueName ? `(${h.mosqueName})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {allocScopeType === 'complex' && (
                <div>
                  <label className="block text-xs font-bold mb-1">اختر المجمع المستهدف:</label>
                  <select
                    value={allocSelectedComplexId}
                    onChange={e => setAllocSelectedComplexId(e.target.value)}
                    className="w-full border-2 rounded-xl px-3 py-2 text-xs font-bold outline-none cursor-pointer"
                    style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                  >
                    <option value="">-- اختر المجمع --</option>
                    {complexes.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {allocScopeType === 'role' && (
                <div>
                  <label className="block text-xs font-bold mb-1">اختر الفئة الوظيفية:</label>
                  <select
                    value={allocTargetRole}
                    onChange={e => setAllocTargetRole(e.target.value as any)}
                    className="w-full border-2 rounded-xl px-3 py-2 text-xs font-bold outline-none cursor-pointer"
                    style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                  >
                    <option value="teachers">جميع المعلمين</option>
                    <option value="supervisors">جميع المشرفين</option>
                    <option value="assistant">المساعد القرآني الذكي</option>
                    <option value="public_placement">بوابة تسجيل ومقابلة الطلاب</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1">نموذج Gemini المخصص:</label>
                <select
                  value={allocModel}
                  onChange={e => {
                    setAllocModel(e.target.value);
                    setAllocTestResult(null);
                  }}
                  className="w-full border-2 rounded-xl px-3 py-2 text-xs font-bold outline-none cursor-pointer"
                  style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.text }}
                >
                  {GOOGLE_GEMINI_MODELS.map(m => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">مفتاح Gemini API المعزول لهذه الجهة:</label>
                <div className="relative flex items-center">
                  <input
                    type={showAllocKey ? 'text' : 'password'}
                    required
                    value={allocKey}
                    onChange={e => {
                      setAllocKey(e.target.value);
                      setAllocTestResult(null);
                    }}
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
              </div>

              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={allocIsEnabled}
                  onChange={e => setAllocIsEnabled(e.target.checked)}
                  style={{ accentColor: lightTheme.accent }}
                />
                <span>تفعيل القاعدة فوراً (عند التعطيل سيتم حجب الذكاء عن هذه الجهة دون الرجوع للمفتاح الرئيسي)</span>
              </label>

              {allocTestResult && (
                <div
                  className="p-3 rounded-xl border text-xs"
                  style={
                    allocTestResult.success
                      ? { backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accent, color: lightTheme.accentInk }
                      : { backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', color: '#B91C1C' }
                  }
                >
                  <div className="font-bold">
                    {allocTestResult.success ? `الاتصال ناجح (${allocTestResult.latencyMs}ms)` : 'فشل الاتصال'}
                  </div>
                  <p>{allocTestResult.success ? allocTestResult.responseText : allocTestResult.error}</p>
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
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddGroupModalOpen(false)}
                    className="px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                    style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.text }}
                  >
                    إلغاء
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
                    حفظ التخصيص المعزول
                  </button>
                </div>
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
                إلغاء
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

      {/* MODAL: FULL RESTORE CONFIRMATION */}
      {pendingRestore && (
        <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="w-full max-w-md border-2 border-b-4 rounded-[32px] p-6 sm:p-7 shadow-2xl space-y-5 text-center"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow, color: lightTheme.text }}
          >
            <div className="w-16 h-16 rounded-3xl border-2 flex items-center justify-center mx-auto" style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accent, color: lightTheme.accent }}>
              <Upload className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-black">تأكيد استعادة النسخة الاحتياطية</h3>
              <p className="text-xs font-bold mt-2 leading-relaxed" style={{ color: lightTheme.subtext }}>
                تحتوي على ({pendingRestore.students?.length || 0}) طالباً و ({pendingRestore.complexes?.length || 0}) مجمعاً و ({pendingRestore.attendance?.length || 0}) سجل حضور.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="flex-1 py-3 rounded-2xl text-xs font-black border-2 cursor-pointer"
                style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.text }}
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmRestore}
                disabled={isImporting}
                className="flex-1 py-3 rounded-2xl text-xs font-black border-2 border-b-4 cursor-pointer"
                style={{ backgroundColor: lightTheme.accent, borderColor: lightTheme.accent, borderBottomColor: lightTheme.accentShadow, color: lightTheme.accentText }}
              >
                {isImporting ? 'جاري الاستعادة...' : 'تأكيد الاستعادة'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: IMPORT PROGRESS */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-[10000] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="w-full max-w-lg border-2 border-b-4 rounded-[32px] p-6 sm:p-8 shadow-2xl space-y-5"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.accent, borderBottomColor: lightTheme.accentShadow, color: lightTheme.text }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: lightTheme.border }}>
              <h3 className="text-base sm:text-lg font-black">{importStageText || 'جاري استعادة النسخة الاحتياطية...'}</h3>
              <span className="text-2xl font-black font-mono" style={{ color: lightTheme.accentInk }}>{importProgress}%</span>
            </div>
            <div className="w-full h-6 rounded-2xl border p-1 overflow-hidden" style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}>
              <div
                className="h-full rounded-xl transition-all duration-300"
                style={{ width: `${Math.max(4, importProgress)}%`, backgroundColor: isImportComplete ? '#10B981' : lightTheme.accent }}
              />
            </div>
            {importDetailText && <p className="text-xs font-bold" style={{ color: lightTheme.subtext }}>{importDetailText}</p>}
            {importError && <p className="text-xs font-bold text-red-600">{importError}</p>}
            {isImportComplete && importStats && (
              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2.5 rounded-xl border" style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}>
                  <div className="font-black text-base font-mono">{importStats.studentsCount ?? 0}</div>
                  <div style={{ color: lightTheme.subtext }}>طالب</div>
                </div>
                <div className="p-2.5 rounded-xl border" style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}>
                  <div className="font-black text-base font-mono">{importStats.halaqahsCount ?? 0}</div>
                  <div style={{ color: lightTheme.subtext }}>حلقة</div>
                </div>
                <div className="p-2.5 rounded-xl border" style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}>
                  <div className="font-black text-base font-mono">{importStats.attendanceCount ?? 0}</div>
                  <div style={{ color: lightTheme.subtext }}>حضور</div>
                </div>
              </div>
            )}
            {(isImportComplete || importError) && (
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="w-full py-3 rounded-2xl text-xs font-black cursor-pointer"
                style={{ backgroundColor: lightTheme.accent, color: lightTheme.accentText }}
              >
                إغلاق والمتابعة
              </button>
            )}
          </div>
        </div>
      )}

      {/* Quick Mail & App Password Setup Modal */}
      <QuickMailSetupModal
        isOpen={isMailSetupModalOpen}
        onClose={() => setIsMailSetupModalOpen(false)}
        complex={activeComplex}
        complexId={activeComplex?.id}
        complexName={activeComplex?.name}
        onSaveComplex={onSaveComplex}
        onConfigSaved={() => {
          setIsMailSetupModalOpen(false);
          setStatusMsg({
            type: 'success',
            text: 'تم حفظ وتحديث إعدادات البريد والمفتاح في قاعدة البيانات بنجاح!'
          });
        }}
      />
    </div>
  );
};
