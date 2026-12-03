import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Database,
  Server,
  HardDrive,
  RefreshCw,
  ArrowRightLeft,
  Building2,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Trash2,
  Download,
  Upload,
  Key,
  ShieldCheck,
  Sparkles,
  Activity,
  Flame,
  RotateCcw,
  Layers,
  Terminal,
  Calendar,
  MapPin
} from 'lucide-react';
import {
  QuranComplex,
  Halaqah,
  Student,
  AppSettings,
  GoogleOAuthConfig,
  DatabaseQuotaStats,
  DatabaseRegistryState,
  DatabaseRegistryFirebaseConfig,
  ComplexMigrationProgress,
  ComplexBackupData
} from '../../types';
import { OmranDataService, firebaseConfig, TARGET_FIRESTORE_DATABASE_ID } from '../../lib/firebase';
import { resolveLightTheme } from '../../lib/themeUtils';
import { ComplexDatabaseTransferModal } from '../ComplexDatabaseTransferModal';

interface DatabasesTabProps {
  complexes: QuranComplex[];
  activeComplex: QuranComplex | null;
  halaqahs: Halaqah[];
  students: Student[];
  settings?: AppSettings;
  googleAuthConfig?: GoogleOAuthConfig;
  onRefreshAllData: () => Promise<void>;
  onStatsLoaded?: (stats: DatabaseQuotaStats[]) => void;
}

function parseRawFirebaseConfigSnippet(raw: string): Partial<DatabaseRegistryFirebaseConfig> | null {
  if (!raw || !raw.trim()) return null;
  const extract = (key: string): string => {
    const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
    const match = raw.match(regex);
    return match?.[1]?.trim() || '';
  };
  const projectId = extract('projectId');
  const apiKey = extract('apiKey');
  const authDomain = extract('authDomain');
  const storageBucket = extract('storageBucket');
  const appId = extract('appId');
  const databaseId = extract('databaseId') || '(default)';
  if (!projectId && !apiKey) return null;
  return { projectId, apiKey, authDomain, storageBucket, appId, databaseId };
}

export const DatabasesTab: React.FC<DatabasesTabProps> = ({
  complexes = [],
  activeComplex: passedActiveComplex,
  halaqahs = [],
  students = [],
  settings,
  googleAuthConfig,
  onRefreshAllData,
  onStatsLoaded
}) => {
  const activeComplex = passedActiveComplex || complexes[0] || null;
  const lightTheme = useMemo(
    () => resolveLightTheme(activeComplex?.theme || settings?.theme),
    [activeComplex?.theme, settings?.theme]
  );

  // Feedback Banner
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Live Stats & Registry
  const [statsList, setStatsList] = useState<DatabaseQuotaStats[]>([]);
  const [isLoadingStats, setIsLoadingStats] = useState<boolean>(false);
  const [registry, setRegistry] = useState<DatabaseRegistryState | null>(null);
  const [expandedDbId, setExpandedDbId] = useState<string | null>(null);

  const loadQuotaStats = useCallback(async () => {
    setIsLoadingStats(true);
    try {
      const [stats, reg] = await Promise.all([
        OmranDataService.fetchAllDatabasesStats(),
        OmranDataService.loadDatabaseRegistry().catch(() => null)
      ]);
      setStatsList(stats);
      if (reg) setRegistry(reg);
      onStatsLoaded?.(stats);
    } catch (e: any) {
      setFeedback({ type: 'error', text: `تعذر جلب إحصائيات قواعد البيانات: ${e?.message || 'خطأ غير معروف'}` });
    } finally {
      setIsLoadingStats(false);
    }
  }, [onStatsLoaded]);

  useEffect(() => {
    loadQuotaStats();
  }, [loadQuotaStats]);

  const primaryOverride = OmranDataService.getPrimaryOverrideConfig();
  const activePrimaryProjectId = primaryOverride?.projectId || (firebaseConfig as any).projectId || '';
  const activePrimaryDbId = primaryOverride?.databaseId || TARGET_FIRESTORE_DATABASE_ID || '(default)';

  // Section 2: Primary DB Migration State
  const [primaryRawSnippet, setPrimaryRawSnippet] = useState('');
  const [primaryProjId, setPrimaryProjId] = useState('');
  const [primaryApiKey, setPrimaryApiKey] = useState('');
  const [primaryDbId, setPrimaryDbId] = useState('(default)');
  const [primaryAuthDomain, setPrimaryAuthDomain] = useState('');
  const [primaryStorageBucket, setPrimaryStorageBucket] = useState('');
  const [primaryAppId, setPrimaryAppId] = useState('');
  const [primaryEmail, setPrimaryEmail] = useState('');
  const [isTestingPrimary, setIsTestingPrimary] = useState(false);
  const [primaryTestResult, setPrimaryTestResult] = useState<{ ok: boolean; error?: string } | null>(null);
  const [isMigratingPrimary, setIsMigratingPrimary] = useState(false);
  const [primaryProgress, setPrimaryProgress] = useState<ComplexMigrationProgress | null>(null);

  const handlePrimarySnippetChange = (val: string) => {
    setPrimaryRawSnippet(val);
    const parsed = parseRawFirebaseConfigSnippet(val);
    if (parsed) {
      if (parsed.projectId) setPrimaryProjId(parsed.projectId);
      if (parsed.apiKey) setPrimaryApiKey(parsed.apiKey);
      if (parsed.authDomain) setPrimaryAuthDomain(parsed.authDomain);
      if (parsed.storageBucket) setPrimaryStorageBucket(parsed.storageBucket);
      if (parsed.appId) setPrimaryAppId(parsed.appId);
      if (parsed.databaseId) setPrimaryDbId(parsed.databaseId);
      setPrimaryTestResult(null);
    }
  };

  const handleTestPrimaryConn = async () => {
    if (!primaryProjId.trim() || !primaryApiKey.trim()) return;
    setIsTestingPrimary(true);
    setPrimaryTestResult(null);
    try {
      const res = await OmranDataService.testFirebaseConfigConnection({
        projectId: primaryProjId.trim(),
        apiKey: primaryApiKey.trim(),
        databaseId: primaryDbId.trim() || '(default)',
        authDomain: primaryAuthDomain.trim() || undefined,
        storageBucket: primaryStorageBucket.trim() || undefined,
        appId: primaryAppId.trim() || undefined
      });
      setPrimaryTestResult(res);
    } finally {
      setIsTestingPrimary(false);
    }
  };

  const handleMigratePrimary = async () => {
    if (!primaryProjId.trim() || !primaryApiKey.trim()) return;
    setIsMigratingPrimary(true);
    setFeedback(null);
    try {
      const res = await OmranDataService.migratePrimaryDatabaseToNewProject(
        {
          projectId: primaryProjId.trim(),
          apiKey: primaryApiKey.trim(),
          databaseId: primaryDbId.trim() || '(default)',
          authDomain: primaryAuthDomain.trim() || `${primaryProjId.trim()}.firebaseapp.com`,
          storageBucket: primaryStorageBucket.trim() || `${primaryProjId.trim()}.firebasestorage.app`,
          appId: primaryAppId.trim() || '',
          connectedEmail: primaryEmail.trim() || ''
        },
        p => setPrimaryProgress(p)
      );
      setFeedback({
        type: 'success',
        text: `تم نقل القاعدة الأساسية للمنصة إلى مشروع (${res.targetProjectId}) بنجاح (${res.totalDocs} وثيقة) مع الحفاظ على عزل المجمعات والحلقات المستقلة.`
      });
      await onRefreshAllData();
      await loadQuotaStats();
    } catch (e: any) {
      setFeedback({ type: 'error', text: `فشل نقل القاعدة الأساسية: ${e?.message || 'خطأ غير معروف'}` });
    } finally {
      setIsMigratingPrimary(false);
    }
  };

  const handleRevertPrimaryOverride = async () => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('omran_primary_db_override_v1');
      }
      await OmranDataService.removeDatabaseRegistryEntry('primary', 'primary_platform').catch(() => {});
      setFeedback({ type: 'success', text: 'تم إعادة توجيه القاعدة الأساسية إلى إعدادات المنصة الافتراضية. يرجى إعادة تحميل الصفحة أو تحديث البيانات.' });
      await onRefreshAllData();
      await loadQuotaStats();
    } catch (e: any) {
      setFeedback({ type: 'error', text: `تعذر استعادة الإعداد الافتراضي: ${e?.message}` });
    }
  };

  // Section 3: Complex DB Separation, JSON Backup & Purge
  const [selectedComplexId, setSelectedComplexId] = useState<string>(activeComplex?.id || complexes[0]?.id || '');
  useEffect(() => {
    if (!selectedComplexId && (activeComplex?.id || complexes[0]?.id)) {
      setSelectedComplexId(activeComplex?.id || complexes[0]?.id || '');
    }
  }, [activeComplex?.id, complexes, selectedComplexId]);

  const targetComplex = complexes.find(c => c.id === selectedComplexId) || complexes[0] || null;
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

  // Quick manual custom Firebase config link for selected complex
  const [manualCompProjectId, setManualCompProjectId] = useState('');
  const [manualCompApiKey, setManualCompApiKey] = useState('');
  const [manualCompDbId, setManualCompDbId] = useState('(default)');
  const [isSavingManualCompDb, setIsSavingManualCompDb] = useState(false);

  useEffect(() => {
    if (targetComplex?.databaseConfig?.isCustom) {
      setManualCompProjectId(targetComplex.databaseConfig.projectId || '');
      setManualCompApiKey(targetComplex.databaseConfig.apiKey || '');
      setManualCompDbId(targetComplex.databaseConfig.databaseId || '(default)');
    } else {
      setManualCompProjectId('');
      setManualCompApiKey('');
      setManualCompDbId('(default)');
    }
  }, [targetComplex?.id]);

  const handleSaveManualComplexDb = async () => {
    if (!targetComplex || !manualCompProjectId.trim() || !manualCompApiKey.trim()) return;
    setIsSavingManualCompDb(true);
    try {
      await OmranDataService.updateComplexDatabaseConfig(targetComplex.id, {
        isCustom: true,
        isIsolated: true,
        projectId: manualCompProjectId.trim(),
        apiKey: manualCompApiKey.trim(),
        databaseId: manualCompDbId.trim() || '(default)',
        migratedAt: new Date().toISOString()
      });
      await OmranDataService.upsertDatabaseRegistryEntry({
        id: `complex_${targetComplex.id}`,
        type: 'complex',
        targetId: targetComplex.id,
        targetName: targetComplex.name,
        slug: targetComplex.portalConfig?.customSlug,
        firebaseConfig: {
          projectId: manualCompProjectId.trim(),
          apiKey: manualCompApiKey.trim(),
          databaseId: manualCompDbId.trim() || '(default)'
        }
      });
      setFeedback({ type: 'success', text: `تم ربط مجمع (${targetComplex.name}) بقاعدة البيانات (${manualCompProjectId.trim()}) بنجاح.` });
      await onRefreshAllData();
      await loadQuotaStats();
    } catch (e: any) {
      setFeedback({ type: 'error', text: `تعذر تحديث ربط قاعدة المجمع: ${e?.message}` });
    } finally {
      setIsSavingManualCompDb(false);
    }
  };

  const handleResetComplexToCentral = async (comp: QuranComplex) => {
    setIsSavingManualCompDb(true);
    try {
      await OmranDataService.updateComplexDatabaseConfig(comp.id, undefined);
      setFeedback({ type: 'success', text: `تمت إعادة مجمع (${comp.name}) لاستخدام القاعدة الأساسية للمنصة.` });
      await onRefreshAllData();
      await loadQuotaStats();
    } catch (e: any) {
      setFeedback({ type: 'error', text: `تعذر فك ربط القاعدة المخصصة: ${e?.message}` });
    } finally {
      setIsSavingManualCompDb(false);
    }
  };

  // Complex JSON export/import
  const [isExportingCompJson, setIsExportingCompJson] = useState(false);
  const [isImportingCompJson, setIsImportingCompJson] = useState(false);
  const [compImportProgress, setCompImportProgress] = useState<{ pct: number; stage: string; detail: string } | null>(null);

  const handleExportComplexJson = async () => {
    if (!targetComplex) return;
    setIsExportingCompJson(true);
    try {
      const backup = await OmranDataService.exportComplexBackup(targetComplex.id);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `omran-complex-${targetComplex.id}-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFeedback({ type: 'success', text: `تم تصدير النسخة الكاملة لمجمع (${targetComplex.name}) بنجاح.` });
    } catch (e: any) {
      setFeedback({ type: 'error', text: `فشل تصدير نسخة المجمع: ${e?.message}` });
    } finally {
      setIsExportingCompJson(false);
    }
  };

  const handleImportComplexJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !targetComplex) return;
    setIsImportingCompJson(true);
    setCompImportProgress({ pct: 5, stage: 'قراءة ملف النسخة الاحتياطية...', detail: file.name });
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as ComplexBackupData;
      const res = await OmranDataService.importComplexBackup(targetComplex.id, parsed, (pct, stage, detail) => {
        setCompImportProgress({ pct, stage, detail: detail || '' });
      });
      setFeedback({
        type: 'success',
        text: `تم استيراد بيانات المجمع (${res.halaqahsCount} حلقة، ${res.studentsCount} طالب) بنجاح.`
      });
      await onRefreshAllData();
      await loadQuotaStats();
    } catch (err: any) {
      setFeedback({ type: 'error', text: `فشل استيراد ملف المجمع: ${err?.message || 'ملف غير صالح'}` });
    } finally {
      setIsImportingCompJson(false);
      setCompImportProgress(null);
    }
  };

  // Purge confirmations (no window.confirm)
  const [purgeModalType, setPurgeModalType] = useState<'complex' | 'platform' | 'date_range' | null>(null);
  const [confirmPlatformText, setConfirmPlatformText] = useState('');
  const [isPurging, setIsPurging] = useState(false);
  const [purgeStatusText, setPurgeStatusText] = useState('');

  // Date range purge state
  const [datePurgeScope, setDatePurgeScope] = useState<'complex' | 'all'>('complex');
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().split('T')[0];
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split('T')[0]);
  const [datePurgeCats, setDatePurgeCats] = useState({
    attendance: true,
    evaluations: true,
    teacherAttendance: false,
    violations: false,
    submissions: false,
    listeningLogs: false,
    recordings: false
  });

  const handleExecutePurge = async () => {
    if (!purgeModalType) return;
    setIsPurging(true);
    setPurgeStatusText('جاري التهيئة والاتصال بقاعدة البيانات...');
    try {
      if (purgeModalType === 'complex' && targetComplex) {
        const res = await OmranDataService.purgeComplexData(targetComplex.id, (pct, stage) => {
          setPurgeStatusText(`${pct}% - ${stage}`);
        });
        setFeedback({
          type: 'success',
          text: `تم إفراغ بيانات مجمع (${targetComplex.name}) بالكامل: حذف ${res.deletedStudents} طالب و ${res.halaqahsCount} حلقة.`
        });
      } else if (purgeModalType === 'platform') {
        if (confirmPlatformText.trim() !== 'حذف الكل') {
          setFeedback({ type: 'error', text: 'يرجى كتابة عبارة "حذف الكل" للتأكيد.' });
          setIsPurging(false);
          return;
        }
        const res = await OmranDataService.purgeAllPlatformData((pct, stage) => {
          setPurgeStatusText(`${pct}% - ${stage}`);
        });
        setFeedback({
          type: 'success',
          text: `تم تصفير المنصة بالكامل (حذف ${res.deletedStudents} طالب و ${res.deletedHalaqahs} حلقة) مع الإبقاء على حساب المطور.`
        });
      } else if (purgeModalType === 'date_range') {
        const res = await OmranDataService.purgeDataByDateRange({
          scope: datePurgeScope,
          complexId: datePurgeScope === 'complex' ? targetComplex?.id : undefined,
          fromDate: dateFrom,
          toDate: dateTo,
          categories: datePurgeCats,
          onProgress: (pct, stage) => setPurgeStatusText(`${pct}% - ${stage}`)
        });
        setFeedback({
          type: 'success',
          text: `تم تنظيف الفترة الزمنية (${dateFrom} إلى ${dateTo}) بنجاح: حذف ${res.totalDeleted} سجل.`
        });
      }
      setPurgeModalType(null);
      setConfirmPlatformText('');
      await onRefreshAllData();
      await loadQuotaStats();
    } catch (e: any) {
      setFeedback({ type: 'error', text: `تعذر تنفيذ عملية التنظيف: ${e?.message}` });
    } finally {
      setIsPurging(false);
      setPurgeStatusText('');
    }
  };

  // Section 4: Halaqah / Mosque Separation State
  const [halComplexId, setHalComplexId] = useState<string>(activeComplex?.id || complexes[0]?.id || '');
  useEffect(() => {
    if (!halComplexId && (activeComplex?.id || complexes[0]?.id)) {
      setHalComplexId(activeComplex?.id || complexes[0]?.id || '');
    }
  }, [activeComplex?.id, complexes, halComplexId]);

  const [halMode, setHalMode] = useState<'halaqah' | 'mosque'>('halaqah');
  const [targetHalaqahId, setTargetHalaqahId] = useState<string>('');
  const [targetMosqueName, setTargetMosqueName] = useState<string>('');
  const [halRawSnippet, setHalRawSnippet] = useState('');
  const [halProjId, setHalProjId] = useState('');
  const [halApiKey, setHalApiKey] = useState('');
  const [halDbId, setHalDbId] = useState('(default)');
  const [halAuthDomain, setHalAuthDomain] = useState('');
  const [halStorageBucket, setHalStorageBucket] = useState('');
  const [halAppId, setHalAppId] = useState('');
  const [halEmail, setHalEmail] = useState('');
  const [halPurgeFromSource, setHalPurgeFromSource] = useState(true);
  const [isTestingHal, setIsTestingHal] = useState(false);
  const [halTestResult, setHalTestResult] = useState<{ ok: boolean; error?: string } | null>(null);
  const [isMigratingHal, setIsMigratingHal] = useState(false);
  const [halProgress, setHalProgress] = useState<ComplexMigrationProgress | null>(null);

  const complexHalaqahsList = useMemo(
    () => halaqahs.filter(h => !halComplexId || h.complexId === halComplexId),
    [halaqahs, halComplexId]
  );

  const complexMosquesList = useMemo(() => {
    const names = new Set<string>();
    const selComp = complexes.find(c => c.id === halComplexId);
    selComp?.mosques?.forEach(m => m?.name && names.add(m.name.trim()));
    complexHalaqahsList.forEach(h => h?.mosqueName && names.add(h.mosqueName.trim()));
    return Array.from(names);
  }, [complexes, halComplexId, complexHalaqahsList]);

  useEffect(() => {
    if (complexHalaqahsList.length > 0 && !complexHalaqahsList.some(h => h.id === targetHalaqahId)) {
      setTargetHalaqahId(complexHalaqahsList[0].id);
    }
  }, [complexHalaqahsList, targetHalaqahId]);

  useEffect(() => {
    if (complexMosquesList.length > 0 && !complexMosquesList.includes(targetMosqueName)) {
      setTargetMosqueName(complexMosquesList[0]);
    }
  }, [complexMosquesList, targetMosqueName]);

  const handleHalSnippetChange = (val: string) => {
    setHalRawSnippet(val);
    const parsed = parseRawFirebaseConfigSnippet(val);
    if (parsed) {
      if (parsed.projectId) setHalProjId(parsed.projectId);
      if (parsed.apiKey) setHalApiKey(parsed.apiKey);
      if (parsed.authDomain) setHalAuthDomain(parsed.authDomain);
      if (parsed.storageBucket) setHalStorageBucket(parsed.storageBucket);
      if (parsed.appId) setHalAppId(parsed.appId);
      if (parsed.databaseId) setHalDbId(parsed.databaseId);
      setHalTestResult(null);
    }
  };

  const handleTestHalConn = async () => {
    if (!halProjId.trim() || !halApiKey.trim()) return;
    setIsTestingHal(true);
    setHalTestResult(null);
    try {
      const res = await OmranDataService.testFirebaseConfigConnection({
        projectId: halProjId.trim(),
        apiKey: halApiKey.trim(),
        databaseId: halDbId.trim() || '(default)',
        authDomain: halAuthDomain.trim() || undefined,
        storageBucket: halStorageBucket.trim() || undefined,
        appId: halAppId.trim() || undefined
      });
      setHalTestResult(res);
    } finally {
      setIsTestingHal(false);
    }
  };

  const handleMigrateHalaqahOrMosque = async () => {
    if (!halComplexId || !halProjId.trim() || !halApiKey.trim()) return;
    if (halMode === 'halaqah' && !targetHalaqahId) return;
    if (halMode === 'mosque' && !targetMosqueName) return;

    setIsMigratingHal(true);
    setFeedback(null);
    try {
      const res = await OmranDataService.migrateHalaqahToDedicatedDatabase(
        {
          mode: halMode,
          halaqahId: halMode === 'halaqah' ? targetHalaqahId : undefined,
          mosqueName: halMode === 'mosque' ? targetMosqueName : undefined,
          complexId: halComplexId,
          targetProjectId: halProjId.trim(),
          targetApiKey: halApiKey.trim(),
          targetDatabaseId: halDbId.trim() || '(default)',
          targetAuthDomain: halAuthDomain.trim() || undefined,
          targetStorageBucket: halStorageBucket.trim() || undefined,
          targetAppId: halAppId.trim() || undefined,
          targetGoogleEmail: halEmail.trim() || undefined,
          purgeFromSource: halPurgeFromSource
        },
        p => setHalProgress(p)
      );
      setFeedback({
        type: 'success',
        text: `تم فصل ${halMode === 'mosque' ? `جامع (${targetMosqueName})` : 'الحلقة'} بنجاح: ترحيل ${res.migratedHalaqahs} حلقة و ${res.migratedStudents} طالباً (${res.totalDocs} وثيقة) إلى مشروع (${halProjId.trim()}).`
      });
      await onRefreshAllData();
      await loadQuotaStats();
    } catch (e: any) {
      setFeedback({ type: 'error', text: `فشل فصل الحلقة/الجامع: ${e?.message || 'خطأ غير معروف'}` });
    } finally {
      setIsMigratingHal(false);
    }
  };

  const handleRemoveHalaqahRegistry = async (targetId: string) => {
    await OmranDataService.removeDatabaseRegistryEntry('halaqah', targetId);
    setFeedback({ type: 'success', text: 'تمت إزالة القيد من سجل الحلقات المفصولة.' });
    await loadQuotaStats();
  };

  // Aggregate Quota Totals
  const aggregateTotals = useMemo(() => {
    const totalDocs = statsList.reduce((acc, s) => acc + s.totalDocs, 0);
    const totalMB = Math.round(statsList.reduce((acc, s) => acc + s.estimatedMB, 0) * 100) / 100;
    const onlineCount = statsList.filter(s => s.status === 'online').length;
    return { totalDocs, totalMB, onlineCount, count: statsList.length };
  }, [statsList]);

  return (
    <div className="space-y-6 pb-10" dir="rtl">
      {/* Header */}
      <div
        className="rounded-3xl p-5 sm:p-6 border-2 border-b-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow
        }}
      >
        <div className="flex items-center gap-3.5">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center border-2 border-b-4 shrink-0"
            style={{
              backgroundColor: lightTheme.accentSoft,
              borderColor: lightTheme.accentSoftBorder,
              borderBottomColor: lightTheme.accent,
              color: lightTheme.accent
            }}
          >
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black font-heading" style={{ color: lightTheme.text }}>
              مركز إدارة قواعد البيانات والعزل السحابي
            </h2>
            <p className="text-xs sm:text-sm font-medium mt-0.5" style={{ color: lightTheme.subtext }}>
              مراقبة حصص باقة Spark المجانية (1 GiB / 50K قراءة يومياً)، نقل القاعدة الأساسية، وعزل المجمعات والحلقات والجوامع
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadQuotaStats}
          disabled={isLoadingStats}
          className="px-4 py-2.5 rounded-2xl border-2 border-b-4 font-black text-xs flex items-center justify-center gap-2 cursor-pointer transition-all hover:brightness-105 disabled:opacity-60 shrink-0"
          style={{
            backgroundColor: lightTheme.accent,
            borderColor: lightTheme.accent,
            borderBottomColor: lightTheme.accentShadow,
            color: lightTheme.accentText
          }}
        >
          <RefreshCw className={`w-4 h-4 ${isLoadingStats ? 'animate-spin' : ''}`} />
          <span>{isLoadingStats ? 'جاري الفحص المباشر...' : 'تحديث قياسات القواعد الآن'}</span>
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className="p-4 rounded-2xl border-2 flex items-start justify-between gap-3 text-xs sm:text-sm font-bold"
          style={{
            backgroundColor: feedback.type === 'success' ? '#ecfdf5' : '#fef2f2',
            borderColor: feedback.type === 'success' ? '#10b981' : '#ef4444',
            color: feedback.type === 'success' ? '#065f46' : '#991b1b'
          }}
        >
          <div className="flex items-start gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline opacity-80 hover:opacity-100 cursor-pointer shrink-0"
          >
            إخفاء
          </button>
        </div>
      )}

      {/* SECTION 1: Live Firestore Storage & Spark Quota Stats */}
      <section
        className="rounded-3xl p-5 sm:p-6 border-2 border-b-4 space-y-5 shadow-sm"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: lightTheme.border }}>
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-5 h-5" style={{ color: lightTheme.accent }} />
            <div>
              <h3 className="text-base sm:text-lg font-black font-heading" style={{ color: lightTheme.text }}>
                1. إحصائيات السعة وحدود باقة Firebase Spark المجانية
              </h3>
              <p className="text-xs" style={{ color: lightTheme.subtext }}>
                الحد المجاني لكل قاعدة Firestore مستقلة: 1 GiB (1024 MB) تخزين • 50,000 قراءة/يوم • 20,000 كتابة/يوم • 20,000 حذف/يوم
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-black">
            <span
              className="px-3 py-1.5 rounded-xl border"
              style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
            >
              القواعد المتصلة: {aggregateTotals.onlineCount} / {aggregateTotals.count}
            </span>
            <span
              className="px-3 py-1.5 rounded-xl border"
              style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accentSoftBorder, color: lightTheme.accentInk }}
            >
              إجمالي الوثائق: {aggregateTotals.totalDocs.toLocaleString('en-US')} • الحجم المقدر: {aggregateTotals.totalMB.toFixed(2)} MB
            </span>
          </div>
        </div>

        {isLoadingStats && statsList.length === 0 ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs font-bold" style={{ color: lightTheme.subtext }}>
            <Loader2 className="w-7 h-7 animate-spin" style={{ color: lightTheme.accent }} />
            <span>جاري مسح جميع قواعد البيانات وحساب السعة المتبقية...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {statsList.map(dbStat => {
              const isExpanded = expandedDbId === dbStat.id;
              const typeLabel =
                dbStat.type === 'primary'
                  ? 'القاعدة الأساسية'
                  : dbStat.type === 'complex'
                  ? 'قاعدة مجمع مستقل'
                  : 'قاعدة حلقة/جامع مستقل';
              const topCollections = Object.entries(dbStat.collectionCounts)
                .filter(([, count]) => count > 0)
                .sort((a, b) => b[1] - a[1]);

              return (
                <div
                  key={dbStat.id}
                  className="rounded-2xl p-4 border-2 space-y-3 transition-all"
                  style={{
                    backgroundColor: lightTheme.bgAlt,
                    borderColor: dbStat.status === 'online' ? lightTheme.border : '#fca5a5'
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="text-[10px] font-black px-2 py-0.5 rounded-lg border"
                          style={{
                            backgroundColor: lightTheme.accentSoft,
                            borderColor: lightTheme.accentSoftBorder,
                            color: lightTheme.accentInk
                          }}
                        >
                          {typeLabel}
                        </span>
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-lg ${
                            dbStat.status === 'online' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {dbStat.status === 'online' ? 'متصلة وتعمل ✓' : 'تعذر الاتصال'}
                        </span>
                      </div>
                      <h4 className="text-sm font-black mt-1.5 truncate" style={{ color: lightTheme.text }}>
                        {dbStat.name}
                      </h4>
                      <p className="text-[11px] font-mono truncate" style={{ color: lightTheme.subtext }} dir="ltr">
                        {dbStat.projectId} ({dbStat.databaseId})
                      </p>
                    </div>

                    <div className="text-left shrink-0">
                      <div className="text-xs font-black tabular-nums" style={{ color: lightTheme.accentInk }}>
                        {dbStat.totalDocs.toLocaleString('en-US')} وثيقة
                      </div>
                      <div className="text-[11px] font-bold tabular-nums" style={{ color: lightTheme.subtext }}>
                        المتبقي: {dbStat.remainingMB.toFixed(2)} MB
                      </div>
                    </div>
                  </div>

                  {/* Storage Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-bold" style={{ color: lightTheme.subtext }}>
                      <span>المساحة المستخدمة: {dbStat.estimatedMB.toFixed(2)} MB / {dbStat.storageLimitMB} MB</span>
                      <span className="tabular-nums">{dbStat.storagePercent.toFixed(2)}%</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full overflow-hidden border" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(2, Math.min(100, dbStat.storagePercent))}%`,
                          backgroundColor: dbStat.storagePercent > 80 ? '#ef4444' : lightTheme.accent
                        }}
                      />
                    </div>
                  </div>

                  {/* Spark Free Daily Limits */}
                  <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-bold">
                    <div className="p-2 rounded-xl border" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                      <span className="block opacity-75" style={{ color: lightTheme.subtext }}>القراءة/اليوم</span>
                      <span className="font-black" style={{ color: lightTheme.text }}>50,000</span>
                    </div>
                    <div className="p-2 rounded-xl border" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                      <span className="block opacity-75" style={{ color: lightTheme.subtext }}>الكتابة/اليوم</span>
                      <span className="font-black" style={{ color: lightTheme.text }}>20,000</span>
                    </div>
                    <div className="p-2 rounded-xl border" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                      <span className="block opacity-75" style={{ color: lightTheme.subtext }}>الحذف/اليوم</span>
                      <span className="font-black" style={{ color: lightTheme.text }}>20,000</span>
                    </div>
                  </div>

                  {dbStat.errorMessage && (
                    <p className="text-[11px] text-rose-600 font-bold">{dbStat.errorMessage}</p>
                  )}

                  {topCollections.length > 0 && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setExpandedDbId(isExpanded ? null : dbStat.id)}
                        className="text-[11px] font-black underline cursor-pointer"
                        style={{ color: lightTheme.accentInk }}
                      >
                        {isExpanded ? 'إخفاء تفاصيل الجداول ▲' : `عرض تفاصيل الجداول (${topCollections.length} مجموعة نشطة) ▼`}
                      </button>

                      {isExpanded && (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-2 pt-2 border-t" style={{ borderColor: lightTheme.border }}>
                          {topCollections.map(([col, cnt]) => (
                            <div
                              key={col}
                              className="px-2 py-1 rounded-lg border flex items-center justify-between text-[10px]"
                              style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }}
                            >
                              <span className="font-mono truncate">{col}</span>
                              <strong className="tabular-nums" style={{ color: lightTheme.accentInk }}>{cnt}</strong>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: Primary Platform DB Migration */}
      <section
        className="rounded-3xl p-5 sm:p-6 border-2 border-b-4 space-y-4 shadow-sm"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: lightTheme.border }}>
          <div className="flex items-center gap-2.5">
            <Server className="w-5 h-5" style={{ color: lightTheme.accent }} />
            <div>
              <h3 className="text-base sm:text-lg font-black font-heading" style={{ color: lightTheme.text }}>
                2. نقل القاعدة الأساسية للمنصة لقاعدة جديدة
              </h3>
              <p className="text-xs" style={{ color: lightTheme.subtext }}>
                ينقل كامل البيانات المركزية إلى مشروع Firebase جديد مع الحفاظ التام على عزل قواعد المجمعات والحلقات المفصولة خارجياً
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className="text-xs font-mono font-bold px-3 py-1.5 rounded-xl border"
              style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
              dir="ltr"
            >
              الفعالة: {activePrimaryProjectId} ({activePrimaryDbId})
            </span>
            {primaryOverride && (
              <button
                type="button"
                onClick={handleRevertPrimaryOverride}
                className="text-xs font-bold px-3 py-1.5 rounded-xl border bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100 cursor-pointer flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>العودة للافتراضية</span>
              </button>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1" style={{ color: lightTheme.text }}>
              لصق إعدادات firebaseConfig للمشروع الجديد (استخراج تلقائي):
            </label>
            <textarea
              rows={2}
              value={primaryRawSnippet}
              onChange={e => handlePrimarySnippetChange(e.target.value)}
              placeholder='const firebaseConfig = { apiKey: "AIzaSy...", projectId: "new-primary-omran", ... };'
              className="w-full rounded-xl p-3 text-xs font-mono border outline-none"
              style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
              dir="ltr"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: lightTheme.subtext }}>Project ID *</label>
              <input
                type="text"
                value={primaryProjId}
                onChange={e => { setPrimaryProjId(e.target.value); setPrimaryTestResult(null); }}
                placeholder="new-primary-project"
                className="w-full rounded-xl px-3 py-2 text-xs font-mono border outline-none"
                style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: lightTheme.subtext }}>Web API Key *</label>
              <input
                type="text"
                value={primaryApiKey}
                onChange={e => { setPrimaryApiKey(e.target.value); setPrimaryTestResult(null); }}
                placeholder="AIzaSy..."
                className="w-full rounded-xl px-3 py-2 text-xs font-mono border outline-none"
                style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: lightTheme.subtext }}>Database ID</label>
              <input
                type="text"
                value={primaryDbId}
                onChange={e => setPrimaryDbId(e.target.value)}
                placeholder="(default)"
                className="w-full rounded-xl px-3 py-2 text-xs font-mono border outline-none"
                style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: lightTheme.subtext }}>بريد المالك (اختياري)</label>
              <input
                type="email"
                value={primaryEmail}
                onChange={e => setPrimaryEmail(e.target.value)}
                placeholder="owner@gmail.com"
                className="w-full rounded-xl px-3 py-2 text-xs font-mono border outline-none"
                style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
                dir="ltr"
              />
            </div>
          </div>

          {primaryTestResult && (
            <div
              className={`p-3 rounded-xl border text-xs font-bold ${
                primaryTestResult.ok ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-rose-50 border-rose-300 text-rose-800'
              }`}
            >
              {primaryTestResult.ok
                ? 'الاتصال بالقاعدة الأساسية الجديدة سليم وصلاحيات الكتابة مفعلة 100% ✓'
                : `تعذر الاتصال أو الكتابة: ${primaryTestResult.error}`}
            </div>
          )}

          {primaryProgress && (
            <div className="p-4 rounded-2xl border space-y-2" style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border }}>
              <div className="flex items-center justify-between text-xs font-black" style={{ color: lightTheme.text }}>
                <span>{primaryProgress.title}</span>
                <span>{primaryProgress.percent}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full overflow-hidden border" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                <div className="h-full transition-all" style={{ width: `${primaryProgress.percent}%`, backgroundColor: lightTheme.accent }} />
              </div>
              <p className="text-[11px]" style={{ color: lightTheme.subtext }}>{primaryProgress.detail}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleTestPrimaryConn}
              disabled={isTestingPrimary || !primaryProjId.trim() || !primaryApiKey.trim()}
              className="px-4 py-2.5 rounded-xl border-2 font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
            >
              {isTestingPrimary ? <Loader2 className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
              <span>اختبار الاتصال أولاً</span>
            </button>

            <button
              type="button"
              onClick={handleMigratePrimary}
              disabled={isMigratingPrimary || !primaryProjId.trim() || !primaryApiKey.trim()}
              className="px-5 py-2.5 rounded-xl border-2 border-b-4 font-black text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              }}
            >
              {isMigratingPrimary ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRightLeft className="w-4 h-4" />}
              <span>بدء نقل القاعدة الأساسية وتوجيه المنصة</span>
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 3: Complex DB Separation, Manual Link, Backup & Purge */}
      <section
        className="rounded-3xl p-5 sm:p-6 border-2 border-b-4 space-y-5 shadow-sm"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: lightTheme.border }}>
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5" style={{ color: lightTheme.accent }} />
            <div>
              <h3 className="text-base sm:text-lg font-black font-heading" style={{ color: lightTheme.text }}>
                3. فصل وإدارة قواعد بيانات المجمعات والتنظيف
              </h3>
              <p className="text-xs" style={{ color: lightTheme.subtext }}>
                ترحيل مجمع كامل لقاعدة مستقلة، ربط يدوي، تصدير/استيراد JSON للمجمع، أو تنظيف السجلات
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-bold" style={{ color: lightTheme.subtext }}>المجمع:</label>
            <select
              value={selectedComplexId}
              onChange={e => setSelectedComplexId(e.target.value)}
              className="rounded-xl px-3 py-2 text-xs font-bold border outline-none"
              style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
            >
              {complexes.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.databaseConfig?.isCustom ? `(مستقل: ${c.databaseConfig.projectId})` : '(مركزي)'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {targetComplex && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Complex Separation & Manual Binding */}
            <div className="p-4 rounded-2xl border space-y-3" style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border }}>
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-black" style={{ color: lightTheme.text }}>
                  معالج فصل المجمع والربط السحابي
                </h4>
                <span
                  className="text-[10px] font-black px-2 py-0.5 rounded-lg border"
                  style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accentSoftBorder, color: lightTheme.accentInk }}
                >
                  {targetComplex.databaseConfig?.isCustom ? `مفصول: ${targetComplex.databaseConfig.projectId}` : 'على القاعدة الأساسية'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsTransferModalOpen(true)}
                className="w-full py-3 px-4 rounded-2xl border-2 border-b-4 font-black text-xs flex items-center justify-center gap-2 cursor-pointer hover:brightness-105"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                <Sparkles className="w-4 h-4" />
                <span>فتح معالج نقل وفصل قاعدة بيانات المجمع ({targetComplex.name})</span>
              </button>

              <div className="pt-2 border-t space-y-2" style={{ borderColor: lightTheme.border }}>
                <span className="text-[11px] font-bold block" style={{ color: lightTheme.subtext }}>
                  أو الربط اليدوي المباشر لقاعدة المجمع:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={manualCompProjectId}
                    onChange={e => setManualCompProjectId(e.target.value)}
                    placeholder="Project ID"
                    className="rounded-xl px-2.5 py-2 text-xs font-mono border outline-none"
                    style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }}
                    dir="ltr"
                  />
                  <input
                    type="text"
                    value={manualCompApiKey}
                    onChange={e => setManualCompApiKey(e.target.value)}
                    placeholder="API Key"
                    className="rounded-xl px-2.5 py-2 text-xs font-mono border outline-none"
                    style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }}
                    dir="ltr"
                  />
                  <input
                    type="text"
                    value={manualCompDbId}
                    onChange={e => setManualCompDbId(e.target.value)}
                    placeholder="(default)"
                    className="rounded-xl px-2.5 py-2 text-xs font-mono border outline-none"
                    style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }}
                    dir="ltr"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveManualComplexDb}
                    disabled={isSavingManualCompDb || !manualCompProjectId.trim() || !manualCompApiKey.trim()}
                    className="px-3.5 py-2 rounded-xl border font-bold text-xs cursor-pointer disabled:opacity-50"
                    style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.accentInk }}
                  >
                    حفظ الربط المخصص
                  </button>
                  {targetComplex.databaseConfig?.isCustom && (
                    <button
                      type="button"
                      onClick={() => handleResetComplexToCentral(targetComplex)}
                      disabled={isSavingManualCompDb}
                      className="px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 font-bold text-xs cursor-pointer"
                    >
                      إرجاع للقاعدة الأساسية
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Complex JSON Export/Import & Purge Controls */}
            <div className="p-4 rounded-2xl border space-y-3" style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border }}>
              <h4 className="text-sm font-black" style={{ color: lightTheme.text }}>
                النسخ الجزئي للمجمع وأدوات التنظيف والتهيئة
              </h4>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportComplexJson}
                  disabled={isExportingCompJson}
                  className="flex-1 py-2.5 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }}
                >
                  {isExportingCompJson ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  <span>تصدير JSON للمجمع</span>
                </button>

                <label
                  className="flex-1 py-2.5 px-3 rounded-xl border font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }}
                >
                  {isImportingCompJson ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  <span>استيراد JSON للمجمع</span>
                  <input type="file" accept=".json" className="hidden" onChange={handleImportComplexJson} />
                </label>
              </div>

              {compImportProgress && (
                <div className="p-2.5 rounded-xl border text-[11px]" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                  <div className="flex justify-between font-bold" style={{ color: lightTheme.text }}>
                    <span>{compImportProgress.stage}</span>
                    <span>{compImportProgress.pct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full mt-1 overflow-hidden" style={{ backgroundColor: lightTheme.bgAlt }}>
                    <div className="h-full" style={{ width: `${compImportProgress.pct}%`, backgroundColor: lightTheme.accent }} />
                  </div>
                </div>
              )}

              <div className="pt-2 border-t space-y-2" style={{ borderColor: lightTheme.border }}>
                <span className="text-[11px] font-bold text-rose-700 block">منطقة الخطر (تنظيف وحذف البيانات السحابية):</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setPurgeModalType('complex')}
                    className="py-2 px-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-800 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>إفراغ المجمع</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPurgeModalType('date_range')}
                    className="py-2 px-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>تنظيف فترة زمنية</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPurgeModalType('platform')}
                    className="py-2 px-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>تصفير المنصة بالكامل</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* SECTION 4: Separate Halaqah or Mosque into Dedicated Database */}
      <section
        className="rounded-3xl p-5 sm:p-6 border-2 border-b-4 space-y-5 shadow-sm"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: lightTheme.border }}>
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5" style={{ color: lightTheme.accent }} />
            <div>
              <h3 className="text-base sm:text-lg font-black font-heading" style={{ color: lightTheme.text }}>
                4. فصل حلقة أو جامع إلى قاعدة بيانات مستقلة
              </h3>
              <p className="text-xs" style={{ color: lightTheme.subtext }}>
                ترحيل حلقة واحدة أو كافة حلقات جامع محدد مع طلابها ومعلميها وسجلاتها إلى مشروع Firebase مستقل تماماً
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold mb-1" style={{ color: lightTheme.subtext }}>1. المجمع التابع له:</label>
            <select
              value={halComplexId}
              onChange={e => setHalComplexId(e.target.value)}
              className="w-full rounded-xl px-3 py-2 text-xs font-bold border outline-none"
              style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
            >
              {complexes.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold mb-1" style={{ color: lightTheme.subtext }}>2. نوع الفصل:</label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setHalMode('halaqah')}
                className="py-2 rounded-xl border text-xs font-black cursor-pointer"
                style={{
                  backgroundColor: halMode === 'halaqah' ? lightTheme.accent : lightTheme.bgAlt,
                  borderColor: halMode === 'halaqah' ? lightTheme.accent : lightTheme.border,
                  color: halMode === 'halaqah' ? lightTheme.accentText : lightTheme.text
                }}
              >
                حلقة مفردة
              </button>
              <button
                type="button"
                onClick={() => setHalMode('mosque')}
                className="py-2 rounded-xl border text-xs font-black cursor-pointer"
                style={{
                  backgroundColor: halMode === 'mosque' ? lightTheme.accent : lightTheme.bgAlt,
                  borderColor: halMode === 'mosque' ? lightTheme.accent : lightTheme.border,
                  color: halMode === 'mosque' ? lightTheme.accentText : lightTheme.text
                }}
              >
                جامع كامل
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold mb-1" style={{ color: lightTheme.subtext }}>
              {halMode === 'halaqah' ? '3. اختر الحلقة المستهدفة:' : '3. اختر الجامع المستهدف:'}
            </label>
            {halMode === 'halaqah' ? (
              <select
                value={targetHalaqahId}
                onChange={e => setTargetHalaqahId(e.target.value)}
                className="w-full rounded-xl px-3 py-2 text-xs font-bold border outline-none"
                style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
              >
                {complexHalaqahsList.length === 0 && <option value="">لا توجد حلقات متاحة</option>}
                {complexHalaqahsList.map(h => (
                  <option key={h.id} value={h.id}>
                    {h.name} {h.mosqueName ? `(${h.mosqueName})` : ''}
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={targetMosqueName}
                onChange={e => setTargetMosqueName(e.target.value)}
                className="w-full rounded-xl px-3 py-2 text-xs font-bold border outline-none"
                style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
              >
                {complexMosquesList.length === 0 && <option value="">لا توجد جوامع مسجلة بالحلقات</option>}
                {complexMosquesList.map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1" style={{ color: lightTheme.text }}>
              لصق كود firebaseConfig للقاعدة المستقلة للحلقة/الجامع:
            </label>
            <textarea
              rows={2}
              value={halRawSnippet}
              onChange={e => handleHalSnippetChange(e.target.value)}
              placeholder='const firebaseConfig = { apiKey: "AIzaSy...", projectId: "halaqah-db-project", ... };'
              className="w-full rounded-xl p-3 text-xs font-mono border outline-none"
              style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
              dir="ltr"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: lightTheme.subtext }}>Project ID *</label>
              <input
                type="text"
                value={halProjId}
                onChange={e => { setHalProjId(e.target.value); setHalTestResult(null); }}
                placeholder="halaqah-firebase-id"
                className="w-full rounded-xl px-3 py-2 text-xs font-mono border outline-none"
                style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: lightTheme.subtext }}>Web API Key *</label>
              <input
                type="text"
                value={halApiKey}
                onChange={e => { setHalApiKey(e.target.value); setHalTestResult(null); }}
                placeholder="AIzaSy..."
                className="w-full rounded-xl px-3 py-2 text-xs font-mono border outline-none"
                style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: lightTheme.subtext }}>Database ID</label>
              <input
                type="text"
                value={halDbId}
                onChange={e => setHalDbId(e.target.value)}
                placeholder="(default)"
                className="w-full rounded-xl px-3 py-2 text-xs font-mono border outline-none"
                style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
                dir="ltr"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1" style={{ color: lightTheme.subtext }}>بريد الحساب المالك (اختياري)</label>
              <input
                type="email"
                value={halEmail}
                onChange={e => setHalEmail(e.target.value)}
                placeholder="mosque@gmail.com"
                className="w-full rounded-xl px-3 py-2 text-xs font-mono border outline-none"
                style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
                dir="ltr"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer" style={{ color: lightTheme.text }}>
            <input
              type="checkbox"
              checked={halPurgeFromSource}
              onChange={e => setHalPurgeFromSource(e.target.checked)}
              className="w-4 h-4 accent-emerald-600 cursor-pointer"
            />
            <span>حذف سجلات الحلقة والطلاب من القاعدة المصدر بعد نجاح النقل لتخفيف المساحة</span>
          </label>

          {halTestResult && (
            <div
              className={`p-3 rounded-xl border text-xs font-bold ${
                halTestResult.ok ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-rose-50 border-rose-300 text-rose-800'
              }`}
            >
              {halTestResult.ok
                ? 'الاتصال بالمشروع الجديد سليم وصلاحيات الكتابة مفعلة 100% ✓'
                : `تعذر الاتصال أو الكتابة: ${halTestResult.error}`}
            </div>
          )}

          {halProgress && (
            <div className="p-4 rounded-2xl border space-y-2" style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border }}>
              <div className="flex items-center justify-between text-xs font-black" style={{ color: lightTheme.text }}>
                <span>{halProgress.title}</span>
                <span>{halProgress.percent}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full overflow-hidden border" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                <div className="h-full transition-all" style={{ width: `${halProgress.percent}%`, backgroundColor: lightTheme.accent }} />
              </div>
              <p className="text-[11px]" style={{ color: lightTheme.subtext }}>{halProgress.detail}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleTestHalConn}
              disabled={isTestingHal || !halProjId.trim() || !halApiKey.trim()}
              className="px-4 py-2.5 rounded-xl border-2 font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
            >
              {isTestingHal ? <Loader2 className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
              <span>اختبار الاتصال</span>
            </button>

            <button
              type="button"
              onClick={handleMigrateHalaqahOrMosque}
              disabled={
                isMigratingHal ||
                !halProjId.trim() ||
                !halApiKey.trim() ||
                (halMode === 'halaqah' && !targetHalaqahId) ||
                (halMode === 'mosque' && !targetMosqueName)
              }
              className="px-5 py-2.5 rounded-xl border-2 border-b-4 font-black text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
              style={{
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              }}
            >
              {isMigratingHal ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRightLeft className="w-4 h-4" />}
              <span>تنفيذ فصل {halMode === 'mosque' ? 'الجامع' : 'الحلقة'} إلى القاعدة المستقلة</span>
            </button>
          </div>
        </div>

        {/* Registered Separated Halaqahs List */}
        {registry && registry.halaqahs.length > 0 && (
          <div className="pt-4 border-t space-y-2.5" style={{ borderColor: lightTheme.border }}>
            <h4 className="text-xs font-black" style={{ color: lightTheme.text }}>
              الحلقات والجوامع المفصولة المسجلة في الدليل المركزي ({registry.halaqahs.length}):
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {registry.halaqahs.map(rh => (
                <div
                  key={rh.id}
                  className="p-3 rounded-xl border flex items-center justify-between gap-2 text-xs"
                  style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border }}
                >
                  <div className="min-w-0">
                    <div className="font-black truncate" style={{ color: lightTheme.text }}>
                      {rh.mosqueName ? `${rh.mosqueName} — ${rh.targetName}` : rh.targetName}
                    </div>
                    <div className="text-[11px] font-mono truncate" style={{ color: lightTheme.subtext }} dir="ltr">
                      {rh.firebaseConfig.projectId} ({rh.firebaseConfig.databaseId || '(default)'})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveHalaqahRegistry(rh.targetId)}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 font-bold text-[10px] cursor-pointer shrink-0"
                  >
                    إزالة القيد
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Complex Transfer Modal */}
      {isTransferModalOpen && (
        <ComplexDatabaseTransferModal
          isOpen={isTransferModalOpen}
          onClose={() => setIsTransferModalOpen(false)}
          complexes={complexes}
          activeComplexId={targetComplex?.id}
          halaqahs={halaqahs}
          students={students}
          googleAuthConfig={googleAuthConfig}
          onSuccessRefresh={async () => {
            await onRefreshAllData();
            await loadQuotaStats();
          }}
          onSelectComplex={id => setSelectedComplexId(id)}
        />
      )}

      {/* Purge Confirmation Modal */}
      {purgeModalType && (
        <div className="fixed inset-0 z-[10050] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div
            className="w-full max-w-md rounded-3xl p-6 border-2 border-b-4 shadow-2xl space-y-4"
            style={{
              backgroundColor: lightTheme.card,
              borderColor: lightTheme.border,
              borderBottomColor: lightTheme.cardShadow,
              color: lightTheme.text
            }}
          >
            <div className="flex items-center gap-2.5 text-rose-600">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-black">
                {purgeModalType === 'complex' && `تأكيد إفراغ بيانات (${targetComplex?.name})`}
                {purgeModalType === 'platform' && 'تحذير حرج: تصفير المنصة بالكامل'}
                {purgeModalType === 'date_range' && 'تنظيف السجلات حسب الفترة الزمنية'}
              </h3>
            </div>

            {purgeModalType === 'complex' && (
              <p className="text-xs leading-relaxed" style={{ color: lightTheme.subtext }}>
                سيتم حذف جميع الطلاب والحلقات والحضور والتقييمات والشهادات والاختبارات المرتبطة بمجمع <strong>{targetComplex?.name}</strong> نهائياً من السحابة.
              </p>
            )}

            {purgeModalType === 'platform' && (
              <div className="space-y-2.5">
                <p className="text-xs leading-relaxed text-rose-700 font-bold">
                  هذا الإجراء يمسح كافة المجمعات والحلقات والطلاب والسجلات من جميع القواعد مع الإبقاء فقط على حساب المطور العام.
                </p>
                <label className="block text-xs font-bold">اكتب عبارة "حذف الكل" للتأكيد:</label>
                <input
                  type="text"
                  value={confirmPlatformText}
                  onChange={e => setConfirmPlatformText(e.target.value)}
                  placeholder="حذف الكل"
                  className="w-full rounded-xl px-3 py-2 text-xs font-bold border outline-none"
                  style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border, color: lightTheme.text }}
                />
              </div>
            )}

            {purgeModalType === 'date_range' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold mb-1">من تاريخ:</label>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={e => setDateFrom(e.target.value)}
                      className="w-full rounded-xl px-2.5 py-2 border"
                      style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border }}
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">إلى تاريخ:</label>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={e => setDateTo(e.target.value)}
                      className="w-full rounded-xl px-2.5 py-2 border"
                      style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border }}
                    />
                  </div>
                </div>
                <select
                  value={datePurgeScope}
                  onChange={e => setDatePurgeScope(e.target.value as 'complex' | 'all')}
                  className="w-full rounded-xl px-3 py-2 border font-bold"
                  style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border }}
                >
                  <option value="complex">المجمع المحدد فقط ({targetComplex?.name})</option>
                  <option value="all">جميع مجمعات المنصة</option>
                </select>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: 'attendance', label: 'حضور الطلاب' },
                    { key: 'evaluations', label: 'تقييمات التسميع' },
                    { key: 'teacherAttendance', label: 'تحضير المعلمين' },
                    { key: 'violations', label: 'المخالفات' },
                    { key: 'submissions', label: 'تسليمات الاختبار' },
                    { key: 'listeningLogs', label: 'سجلات الاستماع' }
                  ].map(item => (
                    <label key={item.key} className="flex items-center gap-1.5 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={(datePurgeCats as any)[item.key]}
                        onChange={e => setDatePurgeCats(prev => ({ ...prev, [item.key]: e.target.checked }))}
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {purgeStatusText && (
              <div className="text-xs font-bold text-amber-700 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{purgeStatusText}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => !isPurging && setPurgeModalType(null)}
                disabled={isPurging}
                className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                style={{ backgroundColor: lightTheme.bgAlt, borderColor: lightTheme.border }}
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleExecutePurge}
                disabled={isPurging}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer disabled:opacity-50"
              >
                {isPurging ? 'جاري التنفيذ...' : 'تأكيد التنفيذ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
