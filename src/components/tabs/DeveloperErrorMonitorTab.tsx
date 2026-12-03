import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Bot,
  Bug,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Database,
  Globe,
  RefreshCw,
  Server,
  ShieldAlert,
  Trash2
} from 'lucide-react';
import { AppSettings, PlatformErrorCategory, PlatformErrorLog, QuranComplex } from '../../types';
import { OmranDataService } from '../../lib/firebase';
import { ApiConfig } from '../../lib/apiConfig';
import { resolveLightTheme } from '../../lib/themeUtils';

interface DeveloperErrorMonitorTabProps {
  activeComplex?: QuranComplex | null;
  settings?: AppSettings;
}

const CATEGORY_LABELS: Record<'all' | PlatformErrorCategory, string> = {
  all: 'جميع السجلات',
  ai: 'أخطاء الذكاء الاصطناعي والمفاتيح',
  scheduler: 'المجدول والمهام الآلية',
  api: 'أخطاء واجهات البرمجة API',
  ui_lag: 'ثقل الواجهة وبطء الشبكة',
  firestore: 'قاعدة البيانات Firestore',
  runtime: 'أخطاء برمجية (Runtime)',
  network: 'أخطاء الشبكة والاتصال'
};

export const DeveloperErrorMonitorTab: React.FC<DeveloperErrorMonitorTabProps> = ({
  activeComplex,
  settings
}) => {
  const lightTheme = useMemo(
    () => resolveLightTheme(activeComplex?.theme || settings?.theme),
    [activeComplex?.theme, settings?.theme]
  );

  const [errors, setErrors] = useState<PlatformErrorLog[]>([]);
  const [filterCat, setFilterCat] = useState<'all' | PlatformErrorCategory>('all');
  const [showResolved, setShowResolved] = useState<boolean>(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [schedulerRunNote, setSchedulerRunNote] = useState<string | null>(null);

  useEffect(() => {
    const unsub = OmranDataService.subscribePlatformErrors((list) => {
      setErrors(list);
    });
    return () => unsub();
  }, []);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      const list = await OmranDataService.loadPlatformErrors();
      setErrors(list);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleResolve = async (id: string) => {
    await OmranDataService.resolvePlatformError(id);
    setErrors(prev => prev.map(e => (e.id === id ? { ...e, resolved: true, resolvedAt: new Date().toISOString() } : e)));
  };

  const handleClearResolved = async () => {
    await OmranDataService.clearResolvedPlatformErrors();
    setErrors(prev => prev.filter(e => !e.resolved));
  };

  const handleRunSchedulerDiagnostic = async () => {
    setSchedulerRunNote('جارٍ تشغيل دورة الفحص للمجدول التلقائي...');
    try {
      const res = await fetch(ApiConfig.getEndpoint('/api/scheduler/run-now'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await res.json();
      setSchedulerRunNote(
        res.ok
          ? `تم فحص المجدول بنجاح: ${data?.executed?.length ? data.executed.join(' • ') : 'لا توجد مهام مستحقة الآن'}`
          : `تنبيه المجدول: ${data?.error || 'خطأ غير معروف'}`
      );
    } catch (err: any) {
      setSchedulerRunNote(`تعذر الاتصال بالمجدول: ${err?.message || 'خطأ شبكة'}`);
    }
    setTimeout(() => setSchedulerRunNote(null), 5000);
  };

  const unresolvedCount = useMemo(() => errors.filter(e => !e.resolved).length, [errors]);
  const criticalCount = useMemo(() => errors.filter(e => !e.resolved && e.severity === 'critical').length, [errors]);

  const filteredErrors = useMemo(() => {
    return errors.filter(e => {
      if (!showResolved && e.resolved) return false;
      if (filterCat !== 'all' && e.category !== filterCat) return false;
      return true;
    });
  }, [errors, filterCat, showResolved]);

  const renderCategoryIcon = (cat: PlatformErrorCategory) => {
    switch (cat) {
      case 'ai':
        return <Bot className="w-4 h-4" />;
      case 'scheduler':
        return <CalendarClock className="w-4 h-4" />;
      case 'ui_lag':
        return <Activity className="w-4 h-4" />;
      case 'firestore':
        return <Database className="w-4 h-4" />;
      case 'network':
        return <Globe className="w-4 h-4" />;
      default:
        return <Bug className="w-4 h-4" />;
    }
  };

  const getSeverityBadge = (sev: PlatformErrorLog['severity']) => {
    if (sev === 'critical') return 'bg-red-100 text-red-900 border-red-400';
    if (sev === 'warning') return 'bg-amber-100 text-amber-950 border-amber-400';
    return 'bg-sky-100 text-sky-900 border-sky-300';
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10 text-right" style={{ color: lightTheme.text }} dir="rtl">
      {/* Header */}
      <div
        className="border-2 border-b-4 rounded-[32px] p-6 sm:p-8 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5"
        style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow }}
      >
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="text-xs px-3 py-1 rounded-full font-black border flex items-center gap-1.5"
              style={{ backgroundColor: lightTheme.accentSoft, color: lightTheme.accentInk, borderColor: lightTheme.accentSoftBorder }}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              مكتشف الأخطاء الحي للمطور
            </span>
            {unresolvedCount > 0 ? (
              <span className="text-xs px-3 py-1 rounded-full font-black border bg-red-100 text-red-900 border-red-300">
                {unresolvedCount} تنبيه غير محلول {criticalCount > 0 ? `(${criticalCount} حرج)` : ''}
              </span>
            ) : (
              <span className="text-xs px-3 py-1 rounded-full font-black border bg-emerald-100 text-emerald-900 border-emerald-300">
                لا توجد أعطال نشطة ✓
              </span>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-black font-heading" style={{ color: lightTheme.text }}>
            مراقبة الأعطال، ثقل الواجهة، والمجدول التلقائي
          </h2>
          <p className="text-xs sm:text-sm max-w-2xl" style={{ color: lightTheme.subtext }}>
            يرصد تلقائياً أخطاء المتصفح والخادم، بطء الاستجابة (&gt;350ms للعمليات الثقيلة)، فشل مفاتيح الذكاء الاصطناعي، وأعطال المجدول التلقائي.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleRunSchedulerDiagnostic}
            className="px-4 py-2.5 rounded-2xl border-2 border-b-4 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow, color: lightTheme.text }}
          >
            <CalendarClock className="w-4 h-4" style={{ color: lightTheme.accent }} />
            <span>فحص المجدول الآلي</span>
          </button>

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isRefreshing}
            className="px-4 py-2.5 rounded-2xl border-2 border-b-4 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, borderBottomColor: lightTheme.cardShadow, color: lightTheme.text }}
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={handleClearResolved}
            className="px-4 py-2.5 rounded-2xl border-2 border-b-4 text-xs font-black flex items-center gap-1.5 cursor-pointer bg-red-50 border-red-300 border-b-red-400 text-red-900"
          >
            <Trash2 className="w-4 h-4" />
            <span>حذف المحلولة</span>
          </button>
        </div>
      </div>

      {schedulerRunNote && (
        <div
          className="p-3.5 px-5 rounded-2xl border-2 text-xs font-black"
          style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accent, color: lightTheme.accentInk }}
        >
          {schedulerRunNote}
        </div>
      )}

      {/* Filter Bar */}
      <div
        className="p-4 rounded-2xl border-2 flex items-center justify-between flex-wrap gap-3"
        style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}
      >
        <div className="flex items-center gap-2 flex-wrap">
          {(Object.keys(CATEGORY_LABELS) as Array<'all' | PlatformErrorCategory>).map((cat) => {
            const count = cat === 'all' ? errors.length : errors.filter(e => e.category === cat).length;
            const active = filterCat === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className="px-3 py-1.5 rounded-xl border text-xs font-black cursor-pointer transition-all"
                style={
                  active
                    ? { backgroundColor: lightTheme.accent, borderColor: lightTheme.accent, color: lightTheme.accentText }
                    : { backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.text }
                }
              >
                {CATEGORY_LABELS[cat]} ({count})
              </button>
            );
          })}
        </div>

        <label className="flex items-center gap-2 text-xs font-bold cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showResolved}
            onChange={e => setShowResolved(e.target.checked)}
            style={{ accentColor: lightTheme.accent }}
          />
          <span>عرض السجلات المحلولة</span>
        </label>
      </div>

      {/* Error Stream List */}
      {filteredErrors.length === 0 ? (
        <div
          className="p-12 rounded-3xl border-2 text-center space-y-2"
          style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}
        >
          <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-600" />
          <p className="text-sm font-black" style={{ color: lightTheme.text }}>
            المنصة تعمل بسلاسة! لا توجد أخطاء مسجلة في هذا التصنيف.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredErrors.map((err) => {
            const isExpanded = expandedId === err.id;
            return (
              <div
                key={err.id}
                className="rounded-2xl border-2 p-4 space-y-3 transition-all"
                style={{
                  backgroundColor: lightTheme.card,
                  borderColor: err.resolved ? lightTheme.border : err.severity === 'critical' ? '#EF4444' : lightTheme.accentSoftBorder,
                  opacity: err.resolved ? 0.72 : 1
                }}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.accentInk }}
                    >
                      {renderCategoryIcon(err.category)}
                    </div>
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${getSeverityBadge(err.severity)}`}>
                          {err.severity === 'critical' ? 'حرج' : err.severity === 'warning' ? 'تحذير' : 'معلومة'}
                        </span>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full border bg-slate-100 text-slate-800 border-slate-300 flex items-center gap-1">
                          {err.source === 'server' ? <Server className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                          <span>{err.source === 'server' ? 'الخادم' : 'المتصفح'}</span>
                        </span>
                        <span className="text-[10px] font-bold" style={{ color: lightTheme.subtext }}>
                          {CATEGORY_LABELS[err.category]}
                        </span>
                        <span className="text-[10px] font-mono" style={{ color: lightTheme.subtext }}>
                          {new Date(err.createdAt).toLocaleString('ar-SA')}
                        </span>
                        {err.resolved && (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                            تم الحل ✓
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm font-black break-words" style={{ color: lightTheme.text }}>
                        {err.message}
                      </p>
                      {(err.route || typeof err.latencyMs === 'number') && (
                        <div className="flex items-center gap-3 text-[11px] font-mono" style={{ color: lightTheme.subtext }}>
                          {err.route && <span>المسار: {err.route}</span>}
                          {typeof err.latencyMs === 'number' && <span>الزمن: {err.latencyMs}ms</span>}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {(err.stack || err.details) && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : err.id)}
                        className="px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer"
                        style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.text }}
                      >
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        <span>التفاصيل</span>
                      </button>
                    )}
                    {!err.resolved && (
                      <button
                        type="button"
                        onClick={() => handleResolve(err.id)}
                        className="px-3 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1 cursor-pointer bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>تحديد كمحلول</span>
                      </button>
                    )}
                  </div>
                </div>

                {isExpanded && (err.stack || err.details) && (
                  <pre
                    className="p-3 rounded-xl border text-[11px] font-mono overflow-x-auto max-h-56 text-left"
                    dir="ltr"
                    style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.text }}
                  >
                    {err.details ? `${err.details}\n\n` : ''}
                    {err.stack || ''}
                  </pre>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
