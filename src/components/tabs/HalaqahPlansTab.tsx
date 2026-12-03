import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  PauseCircle,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Sun,
  Trash2,
  Umbrella
} from 'lucide-react';
import {
  AppSettings,
  ComplexPlanScheduleConfig,
  Halaqah,
  HolidayPeriod,
  QuranComplex,
  QuranicDayPeriod,
  Student
} from '../../types';
import { OmranDataService } from '../../lib/firebase';
import { ApiConfig } from '../../lib/apiConfig';
import { resolveLightTheme } from '../../lib/themeUtils';
import { getExactTodayArabicInfo } from '../../lib/aiPlanService';

interface HalaqahPlansTabProps {
  students: Student[];
  halaqahs: Halaqah[];
  activeComplex?: QuranComplex | null;
  activeHalaqahId?: string;
  isSupervisor?: boolean;
  isDeveloper?: boolean;
  settings?: AppSettings;
  initialHighlightId?: string;
  initialSearchQuery?: string;
  onUpdateStudents?: (updatedStudents: Student[]) => Promise<void> | void;
  onUpdateComplex?: (complex: QuranComplex) => Promise<void> | void;
  onUpdateSettings?: (updated: Partial<AppSettings>) => Promise<void> | void;
}

const WEEK_DAYS: Array<{ id: string; label: string; isDefaultWorkday: boolean }> = [
  { id: 'sun', label: 'الأحد', isDefaultWorkday: true },
  { id: 'mon', label: 'الإثنين', isDefaultWorkday: true },
  { id: 'tue', label: 'الثلاثاء', isDefaultWorkday: true },
  { id: 'wed', label: 'الأربعاء', isDefaultWorkday: true },
  { id: 'thu', label: 'الخميس', isDefaultWorkday: true },
  { id: 'fri', label: 'الجمعة', isDefaultWorkday: false },
  { id: 'sat', label: 'السبت', isDefaultWorkday: false }
];

const DEFAULT_WORKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu'];

export const HalaqahPlansTab: React.FC<HalaqahPlansTabProps> = ({
  students = [],
  activeComplex,
  isSupervisor = false,
  isDeveloper = false,
  settings,
  onUpdateComplex,
  onUpdateSettings
}) => {
  const lightTheme = resolveLightTheme(activeComplex?.theme || settings?.theme);
  const todayInfo = useMemo(() => getExactTodayArabicInfo(), []);

  const [selectedDays, setSelectedDays] = useState<string[]>(() => {
    if (settings?.workDaysNames && settings.workDaysNames.length > 0) {
      return settings.workDaysNames;
    }
    if (settings?.workDaysPerWeek && settings.workDaysPerWeek > 0) {
      return WEEK_DAYS.slice(0, Math.min(7, settings.workDaysPerWeek)).map(d => d.id);
    }
    return DEFAULT_WORKDAYS;
  });

  const [holidays, setHolidays] = useState<HolidayPeriod[]>([]);
  const [quranicDays, setQuranicDays] = useState<QuranicDayPeriod[]>([]);
  const [loadedConfig, setLoadedConfig] = useState<ComplexPlanScheduleConfig | null>(null);

  // Add Holiday form
  const [holidayName, setHolidayName] = useState('');
  const [holidayStart, setHolidayStart] = useState('');
  const [holidayEnd, setHolidayEnd] = useState('');

  // Add Quranic Day form
  const [quranicTitle, setQuranicTitle] = useState('');
  const [quranicStart, setQuranicStart] = useState('');
  const [quranicEnd, setQuranicEnd] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isRunningScheduler, setIsRunningScheduler] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const complexId = activeComplex?.id || 'default-complex';

  useEffect(() => {
    let mounted = true;
    setIsLoading(true);
    OmranDataService.loadPlanScheduleConfig(complexId)
      .then((cfg) => {
        if (!mounted) return;
        if (cfg) {
          setLoadedConfig(cfg);
          if (Array.isArray(cfg.selectedDays) && cfg.selectedDays.length > 0) {
            setSelectedDays(cfg.selectedDays);
          } else if (settings?.workDaysNames && settings.workDaysNames.length > 0) {
            setSelectedDays(settings.workDaysNames);
          }
          setHolidays(Array.isArray(cfg.holidays) ? cfg.holidays : []);
          setQuranicDays(Array.isArray(cfg.quranicDays) ? cfg.quranicDays : []);
        } else {
          const fallbackDays =
            settings?.workDaysNames && settings.workDaysNames.length > 0
              ? settings.workDaysNames
              : DEFAULT_WORKDAYS;
          setSelectedDays(fallbackDays);
          setHolidays([]);
          setQuranicDays([]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setIsLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [complexId]);

  // Keep synced when SettingsModal modifies workDaysNames or workDaysPerWeek externally
  useEffect(() => {
    if (settings?.workDaysNames && settings.workDaysNames.length > 0) {
      setSelectedDays(settings.workDaysNames);
    } else if (typeof settings?.workDaysPerWeek === 'number' && settings.workDaysPerWeek > 0) {
      const sliced = WEEK_DAYS.slice(0, Math.min(7, settings.workDaysPerWeek)).map(d => d.id);
      setSelectedDays(sliced);
    }
  }, [settings?.workDaysNames, settings?.workDaysPerWeek]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const persistScheduleConfig = async (
    nextDays: string[],
    nextHolidays: HolidayPeriod[],
    nextQuranicDays: QuranicDayPeriod[],
    toastMessage?: string
  ) => {
    setIsSaving(true);
    try {
      const cleanDays = WEEK_DAYS.map(d => d.id).filter(id => nextDays.includes(id));
      const safeDays = cleanDays.length > 0 ? cleanDays : ['sun'];

      const updatedConfig: ComplexPlanScheduleConfig = {
        ...(loadedConfig || {
          complexId,
          dailyHours: 2,
          strategyPreset: 'tathbeet_first'
        }),
        complexId,
        selectedDays: safeDays,
        workdaysCount: safeDays.length,
        holidays: nextHolidays,
        quranicDays: nextQuranicDays,
        updatedAt: new Date().toISOString()
      };

      await OmranDataService.savePlanScheduleConfig(updatedConfig, complexId);
      setLoadedConfig(updatedConfig);

      // Bidirectional sync with SettingsModal
      if (onUpdateSettings) {
        await onUpdateSettings({
          workDaysPerWeek: safeDays.length,
          workDaysNames: safeDays
        });
      }

      if (activeComplex && onUpdateComplex) {
        const updatedComplex: QuranComplex = {
          ...activeComplex,
          updatedAt: new Date().toISOString()
        };
        await onUpdateComplex(updatedComplex);
      }

      if (toastMessage) {
        showToast('success', toastMessage);
      }
    } catch (err: any) {
      showToast('error', err?.message || 'تعذر حفظ إعدادات الجدول الزمني.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleDay = async (dayId: string) => {
    const exists = selectedDays.includes(dayId);
    let next: string[];
    if (exists) {
      if (selectedDays.length <= 1) {
        showToast('error', 'يجب الإبقاء على يوم دوام واحد على الأقل في الأسبوع.');
        return;
      }
      next = selectedDays.filter(d => d !== dayId);
    } else {
      next = [...selectedDays, dayId];
    }
    const ordered = WEEK_DAYS.map(d => d.id).filter(id => next.includes(id));
    setSelectedDays(ordered);
    await persistScheduleConfig(ordered, holidays, quranicDays, `تم تحديث أيام الدوام (${ordered.length} أيام) ومزامنتها مع الإعدادات العامة.`);
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayStart || !holidayEnd) {
      showToast('error', 'يرجى تحديد تاريخ بداية ونهاية الإجازة.');
      return;
    }
    if (new Date(holidayEnd).getTime() < new Date(holidayStart).getTime()) {
      showToast('error', 'تاريخ نهاية الإجازة يجب أن يكون بعد تاريخ البداية.');
      return;
    }

    const item: HolidayPeriod = {
      id: `hol_${Date.now()}`,
      name: holidayName.trim() || 'إجازة رسمية للمجمع',
      startDate: holidayStart,
      endDate: holidayEnd,
      aiAdjustedPreReturn: false,
      createdAt: new Date().toISOString()
    };

    const nextHolidays = [item, ...holidays];
    setHolidays(nextHolidays);
    setHolidayName('');
    setHolidayStart('');
    setHolidayEnd('');
    await persistScheduleConfig(
      selectedDays,
      nextHolidays,
      quranicDays,
      'تمت إضافة الإجازة وتفعيل المجدول التلقائي للتهيئة قبل العودة بـ 6 ساعات.'
    );
  };

  const handleDeleteHoliday = async (id: string) => {
    const nextHolidays = holidays.filter(h => h.id !== id);
    setHolidays(nextHolidays);
    await persistScheduleConfig(selectedDays, nextHolidays, quranicDays, 'تم حذف فترة الإجازة.');
  };

  const handleAddQuranicDay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quranicStart || !quranicEnd) {
      showToast('error', 'يرجى تحديد وقت/تاريخ بداية ونهاية اليوم القرآني.');
      return;
    }
    if (new Date(quranicEnd).getTime() <= new Date(quranicStart).getTime()) {
      showToast('error', 'نهاية اليوم القرآني يجب أن تكون بعد بدايته.');
      return;
    }

    const item: QuranicDayPeriod = {
      id: `qday_${Date.now()}`,
      title: quranicTitle.trim() || 'اليوم القرآني المكثف',
      startDate: quranicStart,
      endDate: quranicEnd,
      aiAdjustedPostEvent: false,
      createdAt: new Date().toISOString()
    };

    const nextQuranicDays = [item, ...quranicDays];
    setQuranicDays(nextQuranicDays);
    setQuranicTitle('');
    setQuranicStart('');
    setQuranicEnd('');
    await persistScheduleConfig(
      selectedDays,
      holidays,
      nextQuranicDays,
      'تمت جدولة اليوم القرآني مع إيقاف زيادة الحفظ المعتاد تلقائياً وتفعيل التقييم البعدي بـ 3 ساعات.'
    );
  };

  const handleDeleteQuranicDay = async (id: string) => {
    const nextQuranicDays = quranicDays.filter(q => q.id !== id);
    setQuranicDays(nextQuranicDays);
    await persistScheduleConfig(selectedDays, holidays, nextQuranicDays, 'تم حذف اليوم القرآني.');
  };

  const handleRunSchedulerNow = async () => {
    setIsRunningScheduler(true);
    try {
      const res = await fetch(ApiConfig.getEndpoint('/api/scheduler/run-now'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ complexId })
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        showToast(
          'success',
          `تم فحص المجدول الآلي بنجاح: ${data.executed?.length ? data.executed.join(' • ') : 'لا توجد مهام مستحقة في هذه اللحظة'}`
        );
      } else {
        showToast('error', data?.error || 'تعذر تشغيل المجدول التلقائي.');
      }
    } catch (err: any) {
      showToast('error', err?.message || 'تعذر الاتصال بخادم المجدول.');
    } finally {
      setIsRunningScheduler(false);
    }
  };

  const nowMs = Date.now();
  const activeQuranicDay = useMemo(() => {
    return quranicDays.find((q) => {
      const s = new Date(q.startDate).getTime();
      const e = new Date(q.endDate).getTime();
      return !isNaN(s) && !isNaN(e) && nowMs >= s && nowMs <= e;
    });
  }, [quranicDays, nowMs]);

  const activeHoliday = useMemo(() => {
    const todayIso = new Date().toISOString().split('T')[0];
    return holidays.find((h) => todayIso >= h.startDate.split('T')[0] && todayIso <= h.endDate.split('T')[0]);
  }, [holidays]);

  return (
    <div className="space-y-6 pb-8 text-right" dir="rtl" style={{ color: lightTheme.text }}>
      {/* Clean Header Banner */}
      <div
        className="rounded-3xl border-2 border-b-4 p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow
        }}
      >
        <div className="flex items-center gap-3.5">
          <div
            className="w-12 h-12 rounded-2xl border-2 border-b-4 flex items-center justify-center shrink-0"
            style={{
              backgroundColor: lightTheme.accentSoft,
              borderColor: lightTheme.accentSoftBorder,
              borderBottomColor: lightTheme.accent,
              color: lightTheme.accentInk
            }}
          >
            <CalendarDays className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black font-heading" style={{ color: lightTheme.text }}>
              ضبط الخطة وأيام الدوام والإجازات واليوم القرآني
            </h2>
            <p className="text-xs font-bold mt-1" style={{ color: lightTheme.subtext }}>
              تاريخ اليوم: {todayInfo.formattedArabic} • طلاب المجمع النشطون: {students.length} طالباً
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {activeQuranicDay && (
            <span className="px-3 py-1.5 rounded-xl border-2 font-black text-xs bg-amber-50 border-amber-400 text-amber-900 flex items-center gap-1.5">
              <PauseCircle className="w-4 h-4" />
              <span>اليوم القرآني مفعّل الآن: التقدم التلقائي في الحفظ متوقف مؤقتاً</span>
            </span>
          )}
          {activeHoliday && !activeQuranicDay && (
            <span className="px-3 py-1.5 rounded-xl border-2 font-black text-xs bg-sky-50 border-sky-400 text-sky-900 flex items-center gap-1.5">
              <Umbrella className="w-4 h-4" />
              <span>فترة إجازة نشطة: {activeHoliday.name}</span>
            </span>
          )}

          {(isDeveloper || isSupervisor) && (
            <button
              type="button"
              onClick={handleRunSchedulerNow}
              disabled={isRunningScheduler}
              className="px-4 py-2.5 rounded-2xl border-2 border-b-4 text-xs font-black flex items-center gap-2 cursor-pointer transition-all active:translate-y-[2px] active:border-b-2 disabled:opacity-60"
              style={{
                backgroundColor: lightTheme.bg,
                borderColor: lightTheme.border,
                borderBottomColor: lightTheme.cardShadow,
                color: lightTheme.accentInk
              }}
            >
              <RefreshCw className={`w-4 h-4 ${isRunningScheduler ? 'animate-spin' : ''}`} />
              <span>{isRunningScheduler ? 'جارٍ فحص المهام...' : 'فحص المهام التلقائية الآن'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-3.5 px-5 rounded-2xl border-2 text-xs font-black flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
              : 'bg-red-50 border-red-400 text-red-900'
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </span>
        </div>
      )}

      {/* 1. Workdays Card */}
      <div
        className="rounded-3xl border-2 border-b-4 p-5 sm:p-6 shadow-sm space-y-4"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow
        }}
      >
        <div className="flex items-center justify-between flex-wrap gap-3 border-b pb-3" style={{ borderColor: lightTheme.border }}>
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center border"
              style={{
                backgroundColor: lightTheme.accentSoft,
                borderColor: lightTheme.accentSoftBorder,
                color: lightTheme.accentInk
              }}
            >
              <Sun className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black" style={{ color: lightTheme.text }}>
                1. تحديد أيام الدوام الأسبوعية
              </h3>
              <p className="text-xs font-bold" style={{ color: lightTheme.subtext }}>
                الافتراضي من الأحد إلى الخميس (الجمعة والسبت إجازة أسبوعية) • مرتبط مباشرة مع الإعدادات العامة للمجمع
              </p>
            </div>
          </div>

          <span
            className="px-3 py-1 rounded-xl border font-black text-xs"
            style={{
              backgroundColor: lightTheme.accentSoft,
              borderColor: lightTheme.accentSoftBorder,
              color: lightTheme.accentInk
            }}
          >
            {selectedDays.length} أيام عمل أسبوعياً
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
          {WEEK_DAYS.map((day) => {
            const isSelected = selectedDays.includes(day.id);
            const isWeekend = day.id === 'fri' || day.id === 'sat';
            return (
              <button
                key={day.id}
                type="button"
                disabled={isLoading || isSaving}
                onClick={() => handleToggleDay(day.id)}
                className="p-3.5 rounded-2xl border-2 border-b-4 flex flex-col items-center justify-center gap-1.5 font-black text-xs cursor-pointer transition-all active:translate-y-[2px] active:border-b-2 disabled:opacity-60"
                style={
                  isSelected
                    ? {
                        backgroundColor: lightTheme.accent,
                        borderColor: lightTheme.accent,
                        borderBottomColor: lightTheme.accentShadow,
                        color: lightTheme.accentText
                      }
                    : {
                        backgroundColor: lightTheme.bg,
                        borderColor: lightTheme.border,
                        borderBottomColor: lightTheme.cardShadow,
                        color: lightTheme.subtext
                      }
                }
              >
                <div className="flex items-center gap-1">
                  {isSelected && <Check className="w-3.5 h-3.5" />}
                  <span>{day.label}</span>
                </div>
                <span className="text-[10px] opacity-80">
                  {isSelected ? 'يوم دوام' : isWeekend ? 'عطلة نهاية أسبوع' : 'إجازة'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between flex-wrap gap-2 pt-1 text-[11px] font-bold" style={{ color: lightTheme.subtext }}>
          <span>💡 يوم الجمعة الساعة 1:00 ظهراً: يراجع الذكاء الاصطناعي الطلاب الجدد وحلقاتهم وتثبيتهم وخطة الأسبوع القادم تلقائياً.</span>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => persistScheduleConfig(selectedDays, holidays, quranicDays, 'تم حفظ وتأكيد أيام الدوام في السحابة.')}
            className="px-4 py-2 rounded-xl border-2 border-b-4 font-black text-xs flex items-center gap-1.5 cursor-pointer"
            style={{
              backgroundColor: lightTheme.bg,
              borderColor: lightTheme.border,
              borderBottomColor: lightTheme.cardShadow,
              color: lightTheme.accentInk
            }}
          >
            <Save className="w-3.5 h-3.5" />
            <span>حفظ الآن</span>
          </button>
        </div>
      </div>

      {/* 2. Holidays & 3. Quranic Days Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 2: Holidays Manager */}
        <div
          className="rounded-3xl border-2 border-b-4 p-5 sm:p-6 shadow-sm space-y-4 flex flex-col justify-between"
          style={{
            backgroundColor: lightTheme.card,
            borderColor: lightTheme.border,
            borderBottomColor: lightTheme.cardShadow
          }}
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 border-b pb-3" style={{ borderColor: lightTheme.border }}>
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center border bg-sky-50 border-sky-200 text-sky-700"
              >
                <Umbrella className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black" style={{ color: lightTheme.text }}>
                  2. تحديد الإجازة (البداية والنهاية)
                </h3>
                <p className="text-xs font-bold" style={{ color: lightTheme.subtext }}>
                  قبل انتهاء الإجازة بـ 6 ساعات يُعيد الذكاء الاصطناعي ضبط خطط الطلاب للعودة بسلاسة
                </p>
              </div>
            </div>

            <form onSubmit={handleAddHoliday} className="space-y-3">
              <div>
                <label className="block text-xs font-black mb-1" style={{ color: lightTheme.text }}>
                  اسم / سبب الإجازة:
                </label>
                <input
                  type="text"
                  value={holidayName}
                  onChange={e => setHolidayName(e.target.value)}
                  placeholder="مثال: إجازة عيد الفطر / إجازة منتصف الفصل"
                  className="w-full rounded-xl border-2 px-3 py-2.5 text-xs font-bold outline-none"
                  style={{
                    backgroundColor: lightTheme.bg,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black mb-1" style={{ color: lightTheme.text }}>
                    متى تبدأ الإجازة:
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={holidayStart}
                    onChange={e => setHolidayStart(e.target.value)}
                    className="w-full rounded-xl border-2 px-3 py-2 text-xs font-bold outline-none"
                    style={{
                      backgroundColor: lightTheme.bg,
                      borderColor: lightTheme.border,
                      color: lightTheme.text
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-black mb-1" style={{ color: lightTheme.text }}>
                    متى تنتهي الإجازة:
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={holidayEnd}
                    onChange={e => setHolidayEnd(e.target.value)}
                    className="w-full rounded-xl border-2 px-3 py-2 text-xs font-bold outline-none"
                    style={{
                      backgroundColor: lightTheme.bg,
                      borderColor: lightTheme.border,
                      color: lightTheme.text
                    }}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full py-2.5 rounded-2xl border-2 border-b-4 text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-all active:translate-y-[2px] active:border-b-2 disabled:opacity-60"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                <Plus className="w-4 h-4" />
                <span>إضافة فترة الإجازة</span>
              </button>
            </form>

            {/* Holidays List */}
            <div className="space-y-2 pt-2">
              {holidays.length === 0 ? (
                <div
                  className="p-4 rounded-2xl border text-center text-xs font-bold"
                  style={{ backgroundColor: lightTheme.bg, borderColor: lightTheme.border, color: lightTheme.subtext }}
                >
                  لا توجد إجازات مجدولة حالياً.
                </div>
              ) : (
                holidays.map((hol) => (
                  <div
                    key={hol.id}
                    className="p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3"
                    style={{ backgroundColor: lightTheme.bg, borderColor: lightTheme.border }}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-xs" style={{ color: lightTheme.text }}>{hol.name}</span>
                        {hol.aiAdjustedPreReturn ? (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300">
                            ✓ تم الضبط قبل العودة بـ 6 ساعات
                          </span>
                        ) : (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-sky-100 text-sky-900 border border-sky-300">
                            مجدول للضبط قبل النهاية بـ 6س
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono font-bold" style={{ color: lightTheme.subtext }}>
                        من: {hol.startDate.replace('T', ' ')} — إلى: {hol.endDate.replace('T', ' ')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteHoliday(hol.id)}
                      className="p-2 rounded-xl border bg-red-50 border-red-200 text-red-700 hover:bg-red-100 cursor-pointer shrink-0"
                      title="حذف الإجازة"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Card 3: Quranic Day Manager */}
        <div
          className="rounded-3xl border-2 border-b-4 p-5 sm:p-6 shadow-sm space-y-4 flex flex-col justify-between"
          style={{
            backgroundColor: lightTheme.card,
            borderColor: lightTheme.border,
            borderBottomColor: lightTheme.cardShadow
          }}
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 border-b pb-3" style={{ borderColor: lightTheme.border }}>
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center border"
                style={{
                  backgroundColor: lightTheme.accentSoft,
                  borderColor: lightTheme.accentSoftBorder,
                  color: lightTheme.accentInk
                }}
              >
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black" style={{ color: lightTheme.text }}>
                  3. تحديد اليوم القرآني (البداية والنهاية)
                </h3>
                <p className="text-xs font-bold" style={{ color: lightTheme.subtext }}>
                  تُوقف المنصة زيادة الحفظ اليومي طوال اليوم القرآني، وبعد انتهائه بـ 3 ساعات يدرس الذكاء الاصطناعي النتائج ويضع خطة اليوم التالي
                </p>
              </div>
            </div>

            <form onSubmit={handleAddQuranicDay} className="space-y-3">
              <div>
                <label className="block text-xs font-black mb-1" style={{ color: lightTheme.text }}>
                  عنوان اليوم القرآني:
                </label>
                <input
                  type="text"
                  value={quranicTitle}
                  onChange={e => setQuranicTitle(e.target.value)}
                  placeholder="مثال: اليوم القرآني للتثبيت والسرد"
                  className="w-full rounded-xl border-2 px-3 py-2.5 text-xs font-bold outline-none"
                  style={{
                    backgroundColor: lightTheme.bg,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black mb-1" style={{ color: lightTheme.text }}>
                    متى يبدأ اليوم القرآني:
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={quranicStart}
                    onChange={e => setQuranicStart(e.target.value)}
                    className="w-full rounded-xl border-2 px-3 py-2 text-xs font-bold outline-none"
                    style={{
                      backgroundColor: lightTheme.bg,
                      borderColor: lightTheme.border,
                      color: lightTheme.text
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-black mb-1" style={{ color: lightTheme.text }}>
                    متى ينتهي اليوم القرآني:
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={quranicEnd}
                    onChange={e => setQuranicEnd(e.target.value)}
                    className="w-full rounded-xl border-2 px-3 py-2 text-xs font-bold outline-none"
                    style={{
                      backgroundColor: lightTheme.bg,
                      borderColor: lightTheme.border,
                      color: lightTheme.text
                    }}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full py-2.5 rounded-2xl border-2 border-b-4 text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-all active:translate-y-[2px] active:border-b-2 disabled:opacity-60"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                <Plus className="w-4 h-4" />
                <span>اعتماد اليوم القرآني</span>
              </button>
            </form>

            {/* Quranic Days List */}
            <div className="space-y-2 pt-2">
              {quranicDays.length === 0 ? (
                <div
                  className="p-4 rounded-2xl border text-center text-xs font-bold"
                  style={{ backgroundColor: lightTheme.bg, borderColor: lightTheme.border, color: lightTheme.subtext }}
                >
                  لم يتم جدولة أيام قرآنية بعد.
                </div>
              ) : (
                quranicDays.map((qd) => {
                  const sMs = new Date(qd.startDate).getTime();
                  const eMs = new Date(qd.endDate).getTime();
                  const isActiveNow = !isNaN(sMs) && !isNaN(eMs) && nowMs >= sMs && nowMs <= eMs;

                  return (
                    <div
                      key={qd.id}
                      className="p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3"
                      style={{
                        backgroundColor: isActiveNow ? lightTheme.accentSoft : lightTheme.bg,
                        borderColor: isActiveNow ? lightTheme.accentSoftBorder : lightTheme.border
                      }}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-xs" style={{ color: lightTheme.text }}>{qd.title}</span>
                          {isActiveNow && (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-amber-200 text-amber-950 border border-amber-400">
                              نشط الآن — وقف تقدم الحفظ المعتاد
                            </span>
                          )}
                          {qd.aiAdjustedPostEvent ? (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300">
                              ✓ تم التقييم البعدي (بعد 3 ساعات)
                            </span>
                          ) : (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-violet-100 text-violet-900 border border-violet-300">
                              سيُحلل بعد النهاية بـ 3 ساعات
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono font-bold" style={{ color: lightTheme.subtext }}>
                          من: {qd.startDate.replace('T', ' ')} — إلى: {qd.endDate.replace('T', ' ')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuranicDay(qd.id)}
                        className="p-2 rounded-xl border bg-red-50 border-red-200 text-red-700 hover:bg-red-100 cursor-pointer shrink-0"
                        title="حذف اليوم القرآني"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
