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
  Check,
  Globe,
  Copy,
  Mail
} from 'lucide-react';
import { OmranDataService } from '../../lib/firebase';
import { GoogleWorkspaceService } from '../../lib/googleWorkspace';
import {
  FullBackupData,
  GoogleOAuthConfig,
  QuranComplex,
  AppSettings
} from '../../types';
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
}

export const DataBackupTab: React.FC<DataBackupTabProps> = ({
  onRefreshAllData,
  googleAuthConfig,
  onRefreshGoogleAuth,
  isDeveloper,
  complexes = [],
  activeComplex: passedActiveComplex,
  settings,
  onSaveComplex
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
                النسخ الاحتياطي، البريد، والاستضافة
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black font-heading" style={{ color: lightTheme.text }}>
              الإعدادات المتقدمة والنسخ الاحتياطي (أخرى)
            </h2>
            <p className="text-xs sm:text-sm max-w-2xl leading-relaxed" style={{ color: lightTheme.subtext }}>
              إعدادات البريد الدائم (SMTP)، روابط اعتماد Google OAuth والاستضافة السحابية، والنسخ الاحتياطي والاستعادة الشاملة للمنصة. (انتقلت إدارة الذكاء الاصطناعي ومكتشف الأخطاء إلى تبويبات مستقلة).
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
