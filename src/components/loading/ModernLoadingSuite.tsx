import React, { useEffect, useState } from 'react';
import {
  RefreshCw,
  BookOpen,
  Users,
  UserCheck,
  Award,
  Trophy,
  ClipboardList,
  Home,
  Clock,
  FileText,
  ShieldAlert,
  MessageCircle,
  FolderArchive,
  UserCog,
  Database
} from 'lucide-react';
import { QuranComplex } from '../../types';
import { darkenHex, getContrastTextColor, resolveLightTheme } from '../../lib/themeUtils';

/* ========================================================================= */
/* 1. Global Top Loading Bar                                                 */
/* ========================================================================= */

interface TopProgressBarProps {
  isLoading: boolean;
  color?: string;
}

export const TopProgressBar: React.FC<TopProgressBarProps> = ({
  isLoading,
  color
}) => {
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let t1: ReturnType<typeof setTimeout> | undefined;
    let t2: ReturnType<typeof setTimeout> | undefined;
    let t3: ReturnType<typeof setTimeout> | undefined;
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;

    if (isLoading) {
      setVisible(true);
      setProgress(25);
      t1 = setTimeout(() => setProgress(65), 70);
      t2 = setTimeout(() => setProgress(90), 160);
      t3 = setTimeout(() => setProgress(97), 350);

      watchdog = setTimeout(() => {
        setProgress(100);
        hideTimer = setTimeout(() => {
          setVisible(false);
          setProgress(0);
        }, 220);
      }, 900);
    } else {
      setProgress(100);
      hideTimer = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 200);
    }

    return () => {
      if (t1) clearTimeout(t1);
      if (t2) clearTimeout(t2);
      if (t3) clearTimeout(t3);
      if (watchdog) clearTimeout(watchdog);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [isLoading]);

  if (!visible && progress === 0) return null;

  const activeBarColor = color || 'var(--omran-accent, #EA580C)';

  return (
    <div
      className="fixed top-0 left-0 right-0 z-[9999] h-[3.5px] pointer-events-none overflow-hidden transition-opacity duration-300"
      style={{ opacity: visible ? 1 : 0 }}
      role="progressbar"
      aria-label="جارٍ تحميل ومزامنة البيانات"
      aria-valuenow={progress}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full transition-all duration-300 ease-out relative"
        style={{
          width: `${progress}%`,
          background: `linear-gradient(90deg, ${activeBarColor}, var(--omran-accent-hover, #F97316))`
        }}
      >
        <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-white shadow" />
      </div>
    </div>
  );
};

/* ========================================================================= */
/* 2. Live Sync Status & Refresh Button                                      */
/* ========================================================================= */

interface LiveSyncButtonProps {
  isSyncing: boolean;
  onRefresh: () => void | Promise<void>;
  lastSyncedText?: string;
  label?: string;
  compact?: boolean;
  activeComplex?: QuranComplex | null;
}

export const LiveSyncButton: React.FC<LiveSyncButtonProps> = ({
  isSyncing,
  onRefresh,
  lastSyncedText = 'مُحدّث سحابياً',
  label = 'تحديث مباشر',
  compact = false,
  activeComplex
}) => {
  const lightTheme = resolveLightTheme(activeComplex?.theme);
  const accentCol = lightTheme.accent;
  const accentShadow = darkenHex(accentCol, 0.25);
  const contrastText = getContrastTextColor(accentCol);

  return (
    <button
      type="button"
      onClick={onRefresh}
      disabled={isSyncing}
      className={`group flex items-center gap-2 rounded-2xl border-2 border-b-4 transition-all cursor-pointer font-black select-none active:translate-y-[2px] active:border-b-2 hover:brightness-105 shadow-sm whitespace-nowrap shrink-0 ${
        compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs'
      } ${isSyncing ? 'opacity-85 pointer-events-none' : ''}`}
      style={{
        backgroundColor: accentCol,
        borderColor: accentCol,
        borderBottomColor: accentShadow,
        color: contrastText
      }}
      title="مزامنة وتأكيد البيانات فورياً مع السحابة المركزية"
    >
      <RefreshCw
        className={`w-3.5 h-3.5 transition-transform duration-500 shrink-0 ${
          isSyncing ? 'animate-spin' : 'group-hover:rotate-180'
        }`}
        style={{ color: contrastText }}
      />
      <span className="whitespace-nowrap font-black">
        {isSyncing ? 'جارٍ المزامنة والتأكيد...' : label}
      </span>
      {!compact && lastSyncedText && (
        <span
          className="hidden sm:inline-block text-[10px] pr-2 border-r font-bold opacity-90"
          style={{ borderColor: 'rgba(255,255,255,0.3)', color: contrastText }}
        >
          {lastSyncedText}
        </span>
      )}
    </button>
  );
};

/* ========================================================================= */
/* 3. Modern Tab Header Loader Banner                                        */
/* ========================================================================= */

const TAB_META_CONFIG: Record<string, { label: string; desc: string; icon: React.ElementType; color: string }> = {
  home: {
    label: 'الرئيسية ولوحة المؤشرات',
    desc: 'جارٍ جلب إحصائيات الحضور ونسب إنجاز التسميع والخطط المعتمدة...',
    icon: Home,
    color: '#EA580C'
  },
  students: {
    label: 'الطلاب والتسجيل',
    desc: 'جارٍ جلب سجلات الطلاب وأحدث مواضع الحفظ وربط الحلقات...',
    icon: Users,
    color: '#16A34A'
  },
  attendance: {
    label: 'حضور وغياب الطلاب',
    desc: 'جارٍ استدعاء كشوفات حضور وغياب اليوم وتأكيد المزامنة الفورية...',
    icon: UserCheck,
    color: '#0284C7'
  },
  teacher_attendance: {
    label: 'تحضير المعلمين والمناوبات',
    desc: 'جارٍ مزامنة سجل حضور ومناوبات المعلمين وتأكيد السجلات...',
    icon: Clock,
    color: '#D97706'
  },
  evaluation: {
    label: 'تقييم التسميع والمراجعة',
    desc: 'جارٍ استدعاء سجلات التسميع وتحديث مقررات الحفظ الجديد والمراجعة...',
    icon: BookOpen,
    color: '#EA580C'
  },
  exams: {
    label: 'قسم الاختبارات والتجويد',
    desc: 'جارٍ تجهيز بنك الاختبارات والأسئلة ودرجات أداء الطلاب...',
    icon: FileText,
    color: '#0284C7'
  },
  certificates: {
    label: 'قسم الشهادات والتكريم',
    desc: 'جارٍ تحميل قوالب الشهادات الفاخرة وسجلات الطلاب المكرمين...',
    icon: Award,
    color: '#D97706'
  },
  leaderboard: {
    label: 'لوحة الشرف والتميز',
    desc: 'جارٍ حساب نقاط الطلاب المعتمدة وتصنيف أبطال الحلقات...',
    icon: Trophy,
    color: '#D97706'
  },
  behavior: {
    label: 'المخالفات والتوجيهات السلوكية',
    desc: 'جارٍ مزامنة الملاحظات التربوية والتوجيهات وسجلات المتابعة...',
    icon: ShieldAlert,
    color: '#DC2626'
  },
  parents: {
    label: 'رسائل وتقارير الواتساب',
    desc: 'جارٍ إعداد كشوفات الإنجاز اليومي وروابط متابعة أولياء الأمور...',
    icon: MessageCircle,
    color: '#16A34A'
  },
  reports: {
    label: 'التقارير الدورية والرسوم البيانية',
    desc: 'جارٍ استخراج وتجميع الإحصائيات التراكمية وسجلات الأداء...',
    icon: ClipboardList,
    color: '#7C3AED'
  },
  library: {
    label: 'المكتبة والأرشيف السحابي',
    desc: 'جارٍ تحميل وثائق المكتبة ومقررات التجويد والأرشيف الموثق...',
    icon: FolderArchive,
    color: '#0284C7'
  },
  accounts: {
    label: 'إدارة الحسابات والرتب',
    desc: 'جارٍ مزامنة حسابات المعلمين والمشرفين والصلاحيات...',
    icon: UserCog,
    color: '#16A34A'
  },
  backup: {
    label: 'النسخ الاحتياطي السحابي',
    desc: 'جارٍ فحص سلامة البيانات وقواعد التخزين السحابية...',
    icon: Database,
    color: '#0284C7'
  }
};

function resolveHexColor(color?: string | null, fallback = '#EA580C'): string {
  if (!color || typeof color !== 'string') return fallback;
  const clean = color.trim();
  if (clean.startsWith('#') && (clean.length === 4 || clean.length === 7 || clean.length === 9)) {
    return clean;
  }
  return fallback;
}

export const TabHeaderLoaderBanner: React.FC<{ activeTab: string; activeComplex?: QuranComplex | null }> = ({
  activeTab,
  activeComplex
}) => {
  const lightTheme = resolveLightTheme(activeComplex?.theme);
  const meta = TAB_META_CONFIG[activeTab] || {
    label: 'المنظومة القرآنية',
    desc: 'جارٍ مزامنة وتأكيد أحدث البيانات القرآنية سحابياً ولحظياً...',
    icon: BookOpen,
    color: lightTheme.accent
  };
  const IconComp = meta.icon;
  const safeAccent = resolveHexColor(lightTheme.accent, meta.color);

  return (
    <div
      className="p-4 sm:p-5 rounded-3xl border-2 border-b-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all"
      style={{
        backgroundColor: lightTheme.card,
        borderColor: lightTheme.border,
        borderBottomColor: lightTheme.cardShadow
      }}
      dir="rtl"
    >
      <div className="flex items-center gap-4">
        <div
          className="w-14 h-14 rounded-2xl border-2 border-b-4 flex items-center justify-center shrink-0"
          style={{
            backgroundColor: lightTheme.accentSoft,
            borderColor: lightTheme.accentSoftBorder,
            borderBottomColor: safeAccent,
            color: safeAccent
          }}
        >
          <IconComp className="w-6 h-6" />
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm sm:text-base font-black font-heading" style={{ color: lightTheme.text }}>
              {meta.label}
            </h3>
            <span
              className="text-[11px] px-2.5 py-0.5 rounded-lg font-black border"
              style={{
                backgroundColor: lightTheme.accentSoft,
                borderColor: lightTheme.accentSoftBorder,
                color: lightTheme.accentInk
              }}
            >
              تحديث سحابي
            </span>
            {activeComplex?.name && (
              <span
                className="text-[11px] px-2 py-0.5 rounded-lg font-bold border"
                style={{
                  color: lightTheme.subtext,
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border
                }}
              >
                {activeComplex.name}
              </span>
            )}
          </div>
          <p className="text-xs font-semibold leading-relaxed" style={{ color: lightTheme.subtext }}>
            {meta.desc}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
        <RefreshCw className="w-4 h-4 animate-spin text-[#16A34A]" />
        <span className="text-xs text-[#15803D] font-black">
          مزامنة لحظية ✓
        </span>
      </div>
    </div>
  );
};

/* ========================================================================= */
/* 4. Domain-Specific Light Mode Skeleton Loaders                            */
/* ========================================================================= */

export const AttendanceSkeleton: React.FC<{ activeComplex?: QuranComplex | null }> = () => (
  <div className="space-y-5 animate-pulse" dir="rtl">
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
      {[1, 2, 3, 4].map(idx => (
        <div
          key={idx}
          className="bg-[var(--omran-card)] border-2 border-[var(--omran-border)] border-b-4 border-b-[var(--omran-card-shadow)] rounded-3xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="h-4 w-20 rounded-lg bg-[var(--omran-border)]" />
            <div className="w-9 h-9 rounded-2xl bg-[var(--omran-accent-soft)]" />
          </div>
          <div className="h-7 w-16 rounded-lg bg-[var(--omran-border)]" />
          <div className="h-2 w-full rounded-full bg-[var(--omran-input-bg)]" />
        </div>
      ))}
    </div>

    <div className="bg-[var(--omran-card)] border-2 border-[var(--omran-border)] border-b-4 border-b-[var(--omran-card-shadow)] rounded-3xl p-3 space-y-3">
      {[1, 2, 3, 4].map(i => (
        <div
          key={i}
          className="p-3.5 sm:p-4 rounded-2xl bg-[var(--omran-input-bg)] border border-[var(--omran-border)] flex flex-col md:flex-row items-start md:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="w-11 h-11 rounded-2xl bg-[var(--omran-border)] shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-4 w-40 rounded-lg bg-[var(--omran-border)]" />
              <div className="h-3 w-28 rounded-lg bg-[var(--omran-accent-soft)]" />
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2 w-full md:w-80">
            <div className="h-9 rounded-xl bg-[var(--omran-border)]" />
            <div className="h-9 rounded-xl bg-[var(--omran-border)]" />
            <div className="h-9 rounded-xl bg-[var(--omran-border)]" />
            <div className="h-9 rounded-xl bg-[var(--omran-border)]" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const StudentsSkeleton: React.FC<{ activeComplex?: QuranComplex | null }> = () => (
  <div className="space-y-5 animate-pulse" dir="rtl">
    <div className="bg-[var(--omran-card)] border-2 border-[var(--omran-border)] border-b-4 border-b-[var(--omran-card-shadow)] rounded-3xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
      <div className="h-10 w-full sm:w-72 rounded-2xl bg-[var(--omran-input-bg)]" />
      <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
        <div className="h-10 w-28 rounded-2xl bg-[var(--omran-input-bg)]" />
        <div className="h-10 w-36 rounded-2xl bg-[var(--omran-accent-soft)]" />
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {[1, 2, 3, 4, 5, 6].map(i => (
        <div
          key={i}
          className="bg-[var(--omran-card)] border-2 border-[var(--omran-border)] border-b-4 border-b-[var(--omran-card-shadow)] rounded-3xl p-4 space-y-4"
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[var(--omran-accent-soft)] shrink-0" />
              <div className="space-y-2">
                <div className="h-4 w-32 rounded-lg bg-[var(--omran-border)]" />
                <div className="h-3 w-20 rounded-lg bg-[var(--omran-input-bg)]" />
              </div>
            </div>
            <div className="h-6 w-16 rounded-lg bg-[var(--omran-input-bg)]" />
          </div>
          <div className="space-y-2 p-3 rounded-2xl bg-[var(--omran-input-bg)] border border-[var(--omran-border)]">
            <div className="flex justify-between">
              <div className="h-3 w-20 rounded bg-[var(--omran-border)]" />
              <div className="h-3 w-12 rounded bg-[var(--omran-border)]" />
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--omran-border)]" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const HomeSkeleton: React.FC<{ activeComplex?: QuranComplex | null }> = () => (
  <div className="space-y-5 animate-pulse" dir="rtl">
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
      {[1, 2, 3, 4].map(idx => (
        <div
          key={idx}
          className="bg-[var(--omran-card)] border-2 border-[var(--omran-border)] border-b-4 border-b-[var(--omran-card-shadow)] rounded-3xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="h-4 w-24 rounded-lg bg-[var(--omran-border)]" />
            <div className="w-10 h-10 rounded-2xl bg-[var(--omran-accent-soft)]" />
          </div>
          <div className="h-8 w-16 rounded-lg bg-[var(--omran-border)]" />
          <div className="h-3 w-28 rounded-lg bg-[var(--omran-input-bg)]" />
        </div>
      ))}
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 bg-[var(--omran-card)] border-2 border-[var(--omran-border)] border-b-4 border-b-[var(--omran-card-shadow)] rounded-3xl p-4 space-y-3">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-18 rounded-2xl bg-[var(--omran-input-bg)] border border-[var(--omran-border)]" />
        ))}
      </div>
      <div className="bg-[var(--omran-card)] border-2 border-[var(--omran-border)] border-b-4 border-b-[var(--omran-card-shadow)] rounded-3xl p-4 space-y-3">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-12 rounded-2xl bg-[var(--omran-input-bg)] border border-[var(--omran-border)]" />
        ))}
      </div>
    </div>
  </div>
);

export const EvaluationSkeleton: React.FC<{ activeComplex?: QuranComplex | null }> = () => (
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-pulse" dir="rtl">
    <div className="bg-[var(--omran-card)] border-2 border-[var(--omran-border)] border-b-4 border-b-[var(--omran-card-shadow)] rounded-3xl p-4 space-y-3">
      <div className="h-10 rounded-2xl bg-[var(--omran-input-bg)]" />
      {[1, 2, 3, 4, 5].map(i => (
        <div key={i} className="h-14 rounded-2xl bg-[var(--omran-input-bg)]" />
      ))}
    </div>
    <div className="lg:col-span-2 bg-[var(--omran-card)] border-2 border-[var(--omran-border)] border-b-4 border-b-[var(--omran-card-shadow)] rounded-3xl p-6 space-y-4">
      <div className="h-8 w-60 rounded-xl bg-[var(--omran-border)]" />
      <div className="grid grid-cols-2 gap-4">
        <div className="h-28 rounded-2xl bg-[var(--omran-input-bg)]" />
        <div className="h-28 rounded-2xl bg-[var(--omran-input-bg)]" />
      </div>
      {[1, 2, 3].map(i => (
        <div key={i} className="h-12 rounded-2xl bg-[var(--omran-input-bg)]" />
      ))}
    </div>
  </div>
);

export const TeacherAttendanceSkeleton: React.FC<{ activeComplex?: QuranComplex | null }> = AttendanceSkeleton;

export const LeaderboardSkeleton: React.FC<{ activeComplex?: QuranComplex | null }> = () => (
  <div className="space-y-5 animate-pulse" dir="rtl">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {[1, 2, 3].map(pos => (
        <div
          key={pos}
          className="p-6 rounded-3xl bg-[var(--omran-card)] border-2 border-[var(--omran-border)] border-b-4 border-b-[var(--omran-card-shadow)] space-y-4"
        >
          <div className="w-16 h-16 rounded-2xl mx-auto bg-[var(--omran-accent-soft)]" />
          <div className="h-5 w-32 rounded-xl mx-auto bg-[var(--omran-border)]" />
          <div className="h-12 rounded-2xl bg-[var(--omran-input-bg)]" />
        </div>
      ))}
    </div>
  </div>
);

export const ReportsSkeleton: React.FC<{ activeComplex?: QuranComplex | null }> = HomeSkeleton;

export const LibrarySkeleton: React.FC<{ activeComplex?: QuranComplex | null }> = StudentsSkeleton;

export const GenericTabSkeleton: React.FC<{ activeTab?: string; title?: string; activeComplex?: QuranComplex | null }> = () => (
  <div className="space-y-5 animate-pulse" dir="rtl">
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {[1, 2, 3].map(i => (
        <div
          key={i}
          className="bg-[var(--omran-card)] border-2 border-[var(--omran-border)] border-b-4 border-b-[var(--omran-card-shadow)] rounded-3xl p-5 space-y-2"
        >
          <div className="h-4 w-24 rounded-lg bg-[var(--omran-border)]" />
          <div className="h-7 w-16 rounded-lg bg-[var(--omran-input-bg)]" />
        </div>
      ))}
    </div>
    <div className="bg-[var(--omran-card)] border-2 border-[var(--omran-border)] border-b-4 border-b-[var(--omran-card-shadow)] rounded-3xl p-4 space-y-3">
      {[1, 2, 3, 4].map(i => (
        <div key={i} className="h-14 rounded-2xl bg-[var(--omran-input-bg)] border border-[var(--omran-border)]" />
      ))}
    </div>
  </div>
);

/* ========================================================================= */
/* 5. Tab Skeleton Router / Renderer                                         */
/* ========================================================================= */

interface TabSkeletonProps {
  activeTab: string;
  activeComplex?: QuranComplex | null;
}

export const TabSkeleton: React.FC<TabSkeletonProps> = ({ activeTab, activeComplex }) => {
  return (
    <div className="space-y-5" dir="rtl">
      <TabHeaderLoaderBanner activeTab={activeTab} activeComplex={activeComplex} />
      {(() => {
        switch (activeTab) {
          case 'attendance':
            return <AttendanceSkeleton activeComplex={activeComplex} />;
          case 'students':
            return <StudentsSkeleton activeComplex={activeComplex} />;
          case 'home':
            return <HomeSkeleton activeComplex={activeComplex} />;
          case 'evaluation':
            return <EvaluationSkeleton activeComplex={activeComplex} />;
          case 'teacher_attendance':
            return <TeacherAttendanceSkeleton activeComplex={activeComplex} />;
          case 'leaderboard':
            return <LeaderboardSkeleton activeComplex={activeComplex} />;
          case 'reports':
            return <ReportsSkeleton activeComplex={activeComplex} />;
          case 'library':
            return <LibrarySkeleton activeComplex={activeComplex} />;
          default:
            return <GenericTabSkeleton activeTab={activeTab} activeComplex={activeComplex} />;
        }
      })()}
    </div>
  );
};

/* ========================================================================= */
/* 6. Modern Quranic Themed Loader & Transition Overlay                      */
/* ========================================================================= */

export interface ModernQuranLoaderProps {
  title?: string;
  subtitle?: string;
  activeComplex?: QuranComplex | null;
  size?: 'sm' | 'md' | 'lg';
  isOverlay?: boolean;
}

export const ModernQuranLoader: React.FC<ModernQuranLoaderProps> = ({
  title = 'جارٍ تحميل وتأكيد البيانات...',
  subtitle = 'مُزامنة فورية مع قاعدة البيانات السحابية',
  activeComplex,
  size = 'md',
  isOverlay = false
}) => {
  const lightTheme = resolveLightTheme(activeComplex?.theme);
  const safeAccent = resolveHexColor(lightTheme.accent, '#EA580C');
  const accentShadow = darkenHex(safeAccent, 0.25);

  const dimensions =
    size === 'sm'
      ? { box: 'w-14 h-14', icon: 'w-7 h-7' }
      : size === 'lg'
      ? { box: 'w-20 h-20', icon: 'w-10 h-10' }
      : { box: 'w-16 h-16', icon: 'w-8 h-8' };

  const content = (
    <div
      className="flex flex-col items-center justify-center text-center gap-4 p-8 rounded-3xl border-2 border-b-4 shadow-xl max-w-sm w-full mx-auto"
      style={{
        backgroundColor: lightTheme.card,
        borderColor: lightTheme.border,
        borderBottomColor: lightTheme.cardShadow
      }}
      dir="rtl"
    >
      <div
        className={`${dimensions.box} rounded-2xl border-2 border-b-4 flex items-center justify-center shadow-sm`}
        style={{
          backgroundColor: safeAccent,
          borderColor: safeAccent,
          borderBottomColor: accentShadow,
          color: lightTheme.accentText
        }}
      >
        <BookOpen className={dimensions.icon} />
      </div>
      <div className="space-y-1.5">
        <h3 className="text-lg font-black font-heading" style={{ color: lightTheme.text }}>{title}</h3>
        {subtitle && (
          <p className="text-xs font-bold leading-relaxed" style={{ color: lightTheme.subtext }}>
            {subtitle}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2 text-xs font-black" style={{ color: lightTheme.accentInk }}>
        <RefreshCw className="w-4 h-4 animate-spin" />
        <span>يرجى الانتظار لحظات...</span>
      </div>
    </div>
  );

  if (isOverlay) {
    return (
      <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none">
        {content}
      </div>
    );
  }

  return content;
};

export const LoginSyncModalOverlay: React.FC<{
  isOpen: boolean;
  userName?: string;
  activeComplex?: QuranComplex | null;
  onDismiss?: () => void;
}> = ({ isOpen, userName, activeComplex, onDismiss }) => {
  const [active, setActive] = useState(isOpen);

  useEffect(() => {
    setActive(isOpen);
    if (isOpen) {
      const watchdog = setTimeout(() => {
        setActive(false);
        if (onDismiss) onDismiss();
      }, 750);
      return () => clearTimeout(watchdog);
    }
  }, [isOpen, onDismiss]);

  if (!isOpen || !active) return null;

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm select-none"
      dir="rtl"
    >
      <ModernQuranLoader
        title={userName ? `مرحباً بك، ${userName}` : 'مرحباً بك في منظومة عُمْرَان'}
        subtitle="جارٍ تأكيد السجلات وسرعة الدخول للمنظومة..."
        activeComplex={activeComplex}
        size="md"
        isOverlay={false}
      />
    </div>
  );
};

export const CloudLoadingScreen: React.FC<{
  isLoading?: boolean;
  onRetry?: () => void;
  onForceEnter?: () => void;
}> = ({ isLoading = true, onForceEnter }) => {
  useEffect(() => {
    if (onForceEnter) {
      const t = setTimeout(onForceEnter, 100);
      return () => clearTimeout(t);
    }
  }, [onForceEnter]);

  return <TopProgressBar isLoading={isLoading} />;
};

export const QuranInlineLoader: React.FC<{ message?: string; activeComplex?: QuranComplex | null }> = ({
  message = 'جارٍ تحديث البيانات سحابياً...',
  activeComplex
}) => {
  const lightTheme = resolveLightTheme(activeComplex?.theme);
  return (
    <div className="flex items-center justify-center gap-3 py-6 px-4 text-center select-none" dir="rtl">
      <RefreshCw className="w-4 h-4 animate-spin" style={{ color: lightTheme.accent }} />
      <span className="text-xs font-black tracking-wide" style={{ color: lightTheme.accent }}>
        {message}
      </span>
    </div>
  );
};

/* ========================================================================= */
/* 7. Modern Opening Splash Screen (White + Orange Light Theme)              */
/* ========================================================================= */

export interface ModernOpeningSplashProps {
  title?: string;
  subtitle?: string;
  activeComplex?: QuranComplex | null;
  onFinish?: () => void;
  minDurationMs?: number;
}

export const ModernOpeningSplash: React.FC<ModernOpeningSplashProps> = ({
  title = 'منظومة عُمْرَان القرآنية',
  subtitle = 'النظام الذكي لإدارة الحلقات والمجمعات التعليمية',
  activeComplex,
  onFinish,
  minDurationMs = 500
}) => {
  const [progress, setProgress] = useState(30);
  const [stageText, setStageText] = useState('تأكيد الاتصال السحابي...');
  const [isDone, setIsDone] = useState(false);
  const onFinishRef = React.useRef(onFinish);
  onFinishRef.current = onFinish;

  const lightTheme = resolveLightTheme(activeComplex?.theme);
  const safeAccent = resolveHexColor(lightTheme.accent, '#EA580C');
  const accentShadow = darkenHex(safeAccent, 0.25);

  const handleFinish = React.useCallback(() => {
    setIsDone(true);
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem('omran_splash_shown', 'true');
      }
    } catch {}
    if (onFinishRef.current) {
      onFinishRef.current();
    }
  }, []);

  useEffect(() => {
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('omran_splash_shown') === 'true') {
        handleFinish();
        return;
      }
    } catch {}

    const t1 = setTimeout(() => {
      setProgress(65);
      setStageText('مزامنة بيانات المجمع والحلقات...');
    }, 150);

    const t2 = setTimeout(() => {
      setProgress(92);
      setStageText('تهيئة الواجهة والوصول السريع...');
    }, 320);

    const t3 = setTimeout(() => {
      setProgress(100);
      setStageText('اكتمل التحضير بنجاح ✓');
    }, 450);

    const t4 = setTimeout(() => {
      handleFinish();
    }, Math.min(minDurationMs, 600));

    const watchdog = setTimeout(() => {
      handleFinish();
    }, 800);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      clearTimeout(watchdog);
    };
  }, [handleFinish, minDurationMs]);

  if (isDone) return null;

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 select-none overflow-hidden"
      style={{ backgroundColor: lightTheme.bg, color: lightTheme.text }}
      dir="rtl"
    >
      <div
        className="relative z-10 max-w-md w-full border-2 border-b-4 rounded-3xl p-8 sm:p-10 text-center space-y-6 shadow-xl"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow
        }}
      >
        <div
          className="w-20 h-20 mx-auto rounded-2xl border-2 border-b-4 flex items-center justify-center shadow-md"
          style={{
            backgroundColor: safeAccent,
            borderColor: safeAccent,
            borderBottomColor: accentShadow,
            color: lightTheme.accentText
          }}
        >
          <BookOpen className="w-10 h-10" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-xl sm:text-2xl font-black font-heading tracking-wide" style={{ color: lightTheme.text }}>
            {title}
          </h2>
          <p className="text-xs font-bold leading-relaxed" style={{ color: lightTheme.subtext }}>
            {subtitle}
          </p>
        </div>

        <div className="space-y-2.5 pt-2">
          <div className="flex items-center justify-between text-xs font-black">
            <span style={{ color: lightTheme.subtext }}>{stageText}</span>
            <span
              className="font-mono px-2.5 py-0.5 rounded-lg text-[11px] font-black tabular-nums border"
              style={{
                backgroundColor: lightTheme.accentSoft,
                color: lightTheme.accentInk,
                borderColor: lightTheme.accentSoftBorder
              }}
            >
              {progress}%
            </span>
          </div>

          <div
            className="w-full h-3 rounded-full border overflow-hidden p-0.5"
            style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
          >
            <div
              className="h-full rounded-full transition-all duration-300 ease-out"
              style={{
                width: `${progress}%`,
                backgroundColor: safeAccent
              }}
            />
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleFinish}
              className="text-xs font-bold underline underline-offset-4 cursor-pointer transition-colors hover:opacity-80"
              style={{ color: lightTheme.accentInk }}
            >
              تخطي والدخول للمنظومة الآن &larr;
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
