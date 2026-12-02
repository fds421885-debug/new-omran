import React from 'react';
import {
  Users,
  CheckCircle,
  Clock,
  Sparkles,
  BookOpen,
  Award,
  TrendingUp,
  ArrowLeft,
  CalendarDays,
  Volume2,
  UserPlus,
  ShieldAlert,
  MessageCircle,
  CheckCircle2
} from 'lucide-react';
import { Student, AttendanceRecord, StudentEvaluation, AppSettings, TeacherAccount, QuranComplex } from '../../types';
import { darkenHex, resolveLightTheme } from '../../lib/themeUtils';
import { StudentProgressAnalyticsSection } from './StudentProgressAnalyticsSection';
import { RANK_HIERARCHY, resolveTeacherRank } from '../../lib/rankUtils';

interface HomeTabProps {
  students: Student[];
  attendance: AttendanceRecord[];
  evaluations: StudentEvaluation[];
  settings: AppSettings;
  teachers?: TeacherAccount[];
  currentUserName?: string;
  isSupervisor?: boolean;
  isDeveloper?: boolean;
  pendingApplicationsCount?: number;
  onOpenApplications?: () => void;
  activeComplex?: QuranComplex | null;
  onNavigateTab: (tab: string) => void;
  onSelectStudentForEval?: (studentId: string) => void;
  onOpenTeacherManagement?: () => void;
}

export const HomeTab: React.FC<HomeTabProps> = ({
  students,
  attendance,
  evaluations,
  settings,
  teachers = [],
  currentUserName,
  isSupervisor = false,
  isDeveloper = false,
  pendingApplicationsCount = 0,
  onOpenApplications,
  activeComplex,
  onNavigateTab,
  onSelectStudentForEval,
  onOpenTeacherManagement
}) => {
  const getLocalDateStr = () => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const todayStr = getLocalDateStr();

  const lightTheme = resolveLightTheme(activeComplex?.theme || settings?.theme);
  const themeAccent = lightTheme.accent;
  const themeAccentShadow = lightTheme.accentShadow;
  const accentTextColor = lightTheme.accentText;
  const rankId = resolveTeacherRank(undefined, isDeveloper, isSupervisor);
  const rankMeta = RANK_HIERARCHY[rankId];

  const todayAttendance = attendance.filter(a => a.date === todayStr);
  const presentCount = todayAttendance.filter(a => a.status === 'حاضر').length;
  const lateCount = todayAttendance.filter(a => a.status === 'متأخر').length;
  const unrecordedCount = Math.max(0, students.length - todayAttendance.length);

  const attendanceRate = students.length > 0
    ? Math.round(((presentCount + lateCount) / students.length) * 100)
    : 0;

  const todayEvals = evaluations.filter(e => e.date === todayStr);
  const evaluatedCount = todayEvals.length;
  const evalRate = presentCount > 0
    ? Math.round((evaluatedCount / presentCount) * 100)
    : 0;

  const strongCount = students.filter(s => s.level === 'قوي').length;
  const mediumCount = students.filter(s => s.level === 'متوسط').length;
  const weakCount = students.filter(s => s.level === 'ضعيف').length;

  const rawTeacherName = (currentUserName || settings.teacherName || '').trim();
  let cleanName = rawTeacherName
    .replace(/^أ\/\s*/, '')
    .replace(/^الأستاذ\s*\/\s*/, '')
    .replace(/^الشيخ\s*\/\s*/, '')
    .trim();

  if (cleanName.includes('@')) {
    cleanName = cleanName.split('@')[0];
  }

  let formattedGreetingName = '';
  if (!cleanName || cleanName.toLowerCase() === 'admin' || cleanName.toLowerCase() === 'developer') {
    formattedGreetingName = isDeveloper ? 'المشرف والمطور العام' : isSupervisor ? 'مشرف المجمع القرآني' : 'معلم ومحفظ الحلقة';
  } else if (cleanName.includes('منتصر') || isDeveloper) {
    formattedGreetingName = cleanName.includes('منتصر') ? `المهندس ${cleanName}` : (cleanName || 'المشرف والمطور العام');
  } else if (isSupervisor) {
    formattedGreetingName = cleanName.startsWith('الشيخ') ? cleanName : `فضيلة الشيخ / ${cleanName}`;
  } else {
    formattedGreetingName = cleanName.startsWith('الشيخ') || cleanName.startsWith('الأستاذ') ? cleanName : `الأستاذ / ${cleanName}`;
  }

  const showTeachersButton = Boolean((isSupervisor || isDeveloper) && onOpenTeacherManagement);
  const cardSurfaceStyle: React.CSSProperties = {
    backgroundColor: lightTheme.card,
    borderColor: lightTheme.border,
    borderBottomColor: lightTheme.cardShadow,
    color: lightTheme.text
  };
  const iconChipStyle: React.CSSProperties = {
    backgroundColor: lightTheme.accentSoft,
    borderColor: lightTheme.accentSoftBorder,
    color: lightTheme.accentInk
  };

  return (
    <div className="space-y-6 w-full max-w-full">
      {/* 1. Dynamic Complex Theme Welcome Hero + Symmetrical Primary Actions Bar */}
      <div
        className="border-2 border-b-4 rounded-3xl p-4 sm:p-6 lg:p-7 shadow-xs transition-colors"
        style={cardSurfaceStyle}
      >
        <div className="space-y-5">
          {/* Identity & Greeting Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
              <div
                className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl border-2 border-b-4 flex items-center justify-center shrink-0 shadow-xs"
                style={{
                  backgroundColor: themeAccent,
                  borderColor: themeAccent,
                  borderBottomColor: themeAccentShadow,
                  color: accentTextColor
                }}
              >
                <BookOpen className="w-6 h-6 sm:w-8 sm:h-8" />
              </div>

              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-[11px] sm:text-xs font-black"
                    style={iconChipStyle}
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: themeAccent }} />
                    <span className="truncate">{activeComplex?.name || 'مجمع تحفيظ القرآن الكريم'}</span>
                  </span>
                  <span
                    className="text-[11px] px-2.5 py-1 rounded-xl font-black border"
                    style={{
                      backgroundColor: rankMeta.softBgHex,
                      borderColor: rankMeta.softBorderHex,
                      color: rankMeta.textOnSoftHex
                    }}
                  >
                    {rankMeta.badgeText}
                  </span>
                </div>

                <h2
                  className="text-lg sm:text-2xl lg:text-3xl font-black font-heading flex items-center gap-1.5 sm:gap-2 flex-wrap leading-snug"
                  style={{ color: lightTheme.text }}
                >
                  <span>مرحباً بك،</span>
                  <span style={{ color: lightTheme.accentInk }}>{formattedGreetingName}</span>
                </h2>
                <p className="text-xs sm:text-sm font-semibold" style={{ color: lightTheme.subtext }}>
                  نطاق الصلاحية: {rankMeta.scopeSummary}
                </p>
              </div>
            </div>
          </div>

          {/* Symmetrical Responsive Action Grid (Clean alignment on Mobile, Tablet, and Desktop) */}
          <div
            className={`pt-4 border-t-2 grid gap-2.5 sm:gap-3 ${
              showTeachersButton
                ? 'grid-cols-2 sm:grid-cols-3'
                : 'grid-cols-1 min-[420px]:grid-cols-2'
            }`}
            style={{ borderColor: lightTheme.border }}
          >
            {/* Primary Action: Daily Attendance */}
            <button
              type="button"
              onClick={() => onNavigateTab('attendance')}
              className={`${
                showTeachersButton ? 'col-span-2 sm:col-span-1' : ''
              } w-full min-h-[54px] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-black flex items-center justify-between gap-2.5 border-2 border-b-4 active:translate-y-[1px] cursor-pointer transition-all hover:brightness-105 shadow-xs`}
              style={{
                backgroundColor: themeAccent,
                borderColor: themeAccent,
                borderBottomColor: themeAccentShadow,
                color: accentTextColor
              }}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-black/15 flex items-center justify-center shrink-0">
                  <CheckCircle className="w-4 h-4 shrink-0" />
                </span>
                <span className="truncate">
                  {unrecordedCount === 0 && students.length > 0 ? 'تم تحضير اليوم' : 'تسجيل حضور اليوم'}
                </span>
              </span>
              {students.length > 0 && (
                <span className="px-2.5 py-1 rounded-xl text-[11px] bg-black/15 font-black tabular-nums shrink-0">
                  {unrecordedCount === 0 ? `${presentCount}/${students.length}` : `${todayAttendance.length}/${students.length}`}
                </span>
              )}
            </button>

            {/* Secondary Action 1: Daily Recitation Evaluation */}
            <button
              type="button"
              onClick={() => onNavigateTab('evaluation')}
              className="w-full min-h-[54px] px-3.5 sm:px-4 py-2.5 rounded-2xl border-2 border-b-4 text-xs sm:text-sm font-black flex items-center justify-between gap-2 active:translate-y-[1px] cursor-pointer transition-all hover:bg-[var(--omran-accent-soft)] hover:border-[var(--omran-accent)]"
              style={{
                backgroundColor: lightTheme.inputBg,
                borderColor: lightTheme.border,
                borderBottomColor: lightTheme.cardShadow,
                color: lightTheme.text
              }}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
                  style={iconChipStyle}
                >
                  <BookOpen className="w-4 h-4 shrink-0" style={{ color: themeAccent }} />
                </span>
                <span className="truncate">تقييم التسميع اليوم</span>
              </span>
              <span
                className="hidden sm:inline-flex px-2 py-0.5 rounded-lg text-[11px] font-black tabular-nums shrink-0 border"
                style={iconChipStyle}
              >
                {evaluatedCount}/{presentCount || students.length}
              </span>
            </button>

            {/* Secondary Action 2: Teachers Management (for Supervisor / Developer) */}
            {showTeachersButton && (
              <button
                type="button"
                onClick={onOpenTeacherManagement}
                className="w-full min-h-[54px] px-3.5 sm:px-4 py-2.5 rounded-2xl border-2 border-b-4 text-xs sm:text-sm font-black flex items-center justify-between gap-2 active:translate-y-[1px] cursor-pointer transition-all hover:bg-[var(--omran-accent-soft)] hover:border-[var(--omran-accent)]"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  borderBottomColor: lightTheme.cardShadow,
                  color: lightTheme.text
                }}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
                    style={iconChipStyle}
                  >
                    <Users className="w-4 h-4 shrink-0" style={{ color: themeAccent }} />
                  </span>
                  <span className="truncate">المعلمون</span>
                </span>
                <span
                  className="px-2 py-0.5 rounded-lg text-[11px] font-black tabular-nums shrink-0 border"
                  style={iconChipStyle}
                >
                  {teachers.length}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Incoming Applications Alert Banner */}
      {(isSupervisor || isDeveloper) && pendingApplicationsCount > 0 && onOpenApplications && (
        <div
          className="p-4 sm:p-5 rounded-3xl border-2 border-b-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
          style={{
            backgroundColor: lightTheme.accentSoft,
            borderColor: lightTheme.accentSoftBorder,
            borderBottomColor: themeAccent,
            color: lightTheme.text
          }}
        >
          <div className="flex items-center gap-3.5">
            <div
              className="w-11 h-11 rounded-2xl border-b-4 flex items-center justify-center shrink-0"
              style={{
                backgroundColor: themeAccent,
                borderBottomColor: themeAccentShadow,
                color: accentTextColor
              }}
            >
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-sm sm:text-base font-black font-heading" style={{ color: lightTheme.text }}>
                  طلبات انضمام جديدة واردة إلى المجمع
                </h4>
                <span className="px-2.5 py-0.5 rounded-lg text-xs font-black bg-[#DC2626] text-white tabular-nums">
                  {pendingApplicationsCount} بانتظار الاعتماد
                </span>
              </div>
              <p className="text-xs font-semibold mt-0.5" style={{ color: lightTheme.subtext }}>
                وصلت طلبات تسجيل طلاب جديدة عبر بوابة المجمع، اضغط لمراجعتها وإلحاقهم بالحلقات.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenApplications}
            className="px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-black border-2 border-b-4 active:translate-y-[1px] flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0 hover:brightness-105"
            style={{
              backgroundColor: themeAccent,
              borderColor: themeAccent,
              borderBottomColor: themeAccentShadow,
              color: accentTextColor
            }}
          >
            <span>مراجعة الطلبات الآن</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Main KPI Stats Grid */}
      <div className="grid grid-cols-1 min-[400px]:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="border-2 border-b-4 rounded-3xl p-4 sm:p-5 shadow-xs" style={cardSurfaceStyle}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black" style={{ color: lightTheme.subtext }}>إجمالي طلاب الحلقة</span>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border" style={iconChipStyle}>
              <Users className="w-4 h-4" style={{ color: themeAccent }} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-heading tabular-nums" style={{ color: lightTheme.text }}>
            {students.length}
          </div>
          <div className="text-[11px] mt-2.5 flex flex-wrap items-center gap-1.5 font-bold" style={{ color: lightTheme.subtext }}>
            <span className="px-2 py-0.5 rounded-lg border" style={iconChipStyle}>{strongCount} متقدم</span>
            <span
              className="px-2 py-0.5 rounded-lg border"
              style={{
                backgroundColor: lightTheme.inputBg,
                borderColor: lightTheme.border,
                color: lightTheme.subtext
              }}
            >
              {mediumCount} متوسط
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]">{weakCount} متابعة</span>
          </div>
        </div>

        <div className="border-2 border-b-4 rounded-3xl p-4 sm:p-5 shadow-xs" style={cardSurfaceStyle}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black" style={{ color: lightTheme.subtext }}>حضور اليوم ({todayStr})</span>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border" style={iconChipStyle}>
              <CalendarDays className="w-4 h-4" style={{ color: themeAccent }} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-heading tabular-nums" style={{ color: lightTheme.text }}>
            {presentCount} <span className="text-xs font-bold" style={{ color: lightTheme.subtext }}>/ {students.length}</span>
          </div>
          <div className="text-[11px] mt-2.5 flex items-center gap-1.5 font-bold" style={{ color: lightTheme.subtext }}>
            <span>نسبة الحضور:</span>
            <span className="px-2 py-0.5 rounded-lg border font-black tabular-nums" style={iconChipStyle}>
              {attendanceRate}%
            </span>
          </div>
        </div>

        <div className="border-2 border-b-4 rounded-3xl p-4 sm:p-5 shadow-xs" style={cardSurfaceStyle}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black" style={{ color: lightTheme.subtext }}>التسميع المنجز اليوم</span>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border" style={iconChipStyle}>
              <BookOpen className="w-4 h-4" style={{ color: themeAccent }} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-heading tabular-nums" style={{ color: lightTheme.accentInk }}>
            {evaluatedCount} <span className="text-xs font-bold" style={{ color: lightTheme.subtext }}>من {presentCount} حاضر</span>
          </div>
          <div className="text-[11px] mt-2.5 flex items-center gap-1.5 font-bold" style={{ color: lightTheme.subtext }}>
            <span>نسبة الإنجاز:</span>
            <span className="px-2 py-0.5 rounded-lg bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0] font-black tabular-nums">
              {evalRate}%
            </span>
          </div>
        </div>

        <div className="border-2 border-b-4 rounded-3xl p-4 sm:p-5 shadow-xs" style={cardSurfaceStyle}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-black" style={{ color: lightTheme.subtext }}>الخطط المنهجية المعتمدة</span>
            <div className="w-9 h-9 rounded-xl flex items-center justify-center border" style={iconChipStyle}>
              <Sparkles className="w-4 h-4" style={{ color: themeAccent }} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black font-heading tabular-nums" style={{ color: lightTheme.accentInk }}>
            {students.filter(s => s.aiPlan).length}
          </div>
          <div className="text-[11px] mt-2.5 font-bold" style={{ color: lightTheme.subtext }}>
            <span className="px-2 py-0.5 rounded-lg border font-black inline-flex items-center gap-1" style={iconChipStyle}>
              <Sparkles className="w-3 h-3" />
              <span>خطط مخصصة نشطة</span>
            </span>
          </div>
        </div>
      </div>

      {/* 2.5 Student Progress Analytics Section */}
      <div className="omran-legacy-bridge">
        <StudentProgressAnalyticsSection
          students={students}
          evaluations={evaluations}
          activeComplex={activeComplex}
          settings={settings}
          onNavigateTab={onNavigateTab}
        />
      </div>

      {/* 3. Main Content Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Student Recitation Roster */}
        <div className="lg:col-span-2 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black font-heading flex items-center gap-2" style={{ color: lightTheme.text }}>
              <BookOpen className="w-5 h-5" style={{ color: themeAccent }} />
              <span>متابعة تسميع طلاب الحلقة اليوم</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('evaluation')}
              className="text-xs flex items-center gap-1 font-black cursor-pointer hover:opacity-80"
              style={{ color: lightTheme.accentInk }}
            >
              <span>شاشة التقييم الكاملة</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="border-2 border-b-4 rounded-3xl p-3 space-y-2.5 shadow-xs" style={cardSurfaceStyle}>
            {students.length === 0 ? (
              <div className="p-8 text-center text-sm font-bold" style={{ color: lightTheme.subtext }}>
                لم يتم تسجيل أي طلاب بعد. يمكنك إضافة طلاب من قسم "الطلاب والتسجيل".
              </div>
            ) : (
              students.map(student => {
                const att = todayAttendance.find(a => a.studentId === student.id);
                const isPresent = att?.status === 'حاضر';
                const isAbsent = att?.status === 'غائب';
                const isExcused = att?.status === 'معتذر';
                const isLate = att?.status === 'متأخر';
                const hasEvaluation = todayEvals.some(e => e.studentId === student.id);

                return (
                  <div
                    key={student.id}
                    className={`p-4 rounded-2xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                      isExcused ? 'opacity-80' : ''
                    } hover:border-[var(--omran-accent)]`}
                    style={{
                      backgroundColor: isAbsent ? '#FEF2F222' : lightTheme.inputBg,
                      borderColor: isAbsent ? '#FCA5A5' : lightTheme.border
                    }}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className="w-11 h-11 rounded-2xl border-2 flex items-center justify-center font-black text-base shrink-0"
                        style={iconChipStyle}
                      >
                        {(student.name || 'ط').trim().charAt(0) || 'ط'}
                      </div>

                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-black truncate font-heading" style={{ color: lightTheme.text }}>
                            {student.name || 'طالب'}
                          </h4>
                          <span
                            className="text-[10px] px-2 py-0.5 rounded-lg font-black border"
                            style={{
                              backgroundColor: lightTheme.card,
                              borderColor: lightTheme.border,
                              color: lightTheme.subtext
                            }}
                          >
                            {student.level}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap text-xs font-semibold" style={{ color: lightTheme.subtext }}>
                          <span className="inline-flex items-center gap-1">
                            <BookOpen className="w-3.5 h-3.5" style={{ color: themeAccent }} />
                            <span>سورة {student.currentSurahName} (آية {student.currentAyah})</span>
                          </span>
                          <span className="opacity-40">•</span>
                          <span>
                            الحفظ: <strong style={{ color: lightTheme.text }}>{student.dailyNewTarget}</strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <span
                        className={`text-xs px-3 py-1.5 rounded-xl font-black border select-none ${
                          isPresent
                            ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#15803D]'
                            : isAbsent
                            ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                            : isLate
                            ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                            : ''
                        }`}
                        style={
                          !isPresent && !isAbsent && !isLate
                            ? {
                                backgroundColor: lightTheme.card,
                                borderColor: lightTheme.border,
                                color: lightTheme.subtext
                              }
                            : undefined
                        }
                      >
                        {att?.status ? `سجل: ${att.status}` : 'لم يسجل بعد'}
                      </span>

                      {hasEvaluation ? (
                        <span className="text-xs px-3 py-1.5 rounded-xl font-black bg-[#ECFDF5] border border-[#BBF7D0] text-[#15803D] inline-flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>تم التسميع ✓</span>
                        </span>
                      ) : isPresent ? (
                        <button
                          type="button"
                          onClick={() => {
                            if (onSelectStudentForEval) {
                              onSelectStudentForEval(student.id);
                            }
                            onNavigateTab('evaluation');
                          }}
                          className="min-h-[40px] text-xs px-3.5 py-2 rounded-xl font-black border-b-4 active:translate-y-[1px] transition-all cursor-pointer flex items-center gap-1.5 hover:brightness-105"
                          style={{
                            backgroundColor: themeAccent,
                            borderBottomColor: themeAccentShadow,
                            color: accentTextColor
                          }}
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>تسميع الآن</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right 1 Col: Quick Access Tiles & Spotlight */}
        <div className="space-y-5">
          <div className="border-2 border-b-4 rounded-3xl p-5 shadow-xs space-y-3" style={cardSurfaceStyle}>
            <h3 className="text-sm font-black font-heading flex items-center gap-2 mb-3" style={{ color: lightTheme.text }}>
              <TrendingUp className="w-4 h-4" style={{ color: themeAccent }} />
              <span>الوصول السريع للأقسام</span>
            </h3>

            <div className="space-y-2">
              {showTeachersButton && (
                <button
                  type="button"
                  onClick={onOpenTeacherManagement}
                  className="w-full p-3 rounded-2xl border-2 flex items-center justify-between text-right transition-all cursor-pointer hover:bg-[var(--omran-accent-soft)] hover:border-[var(--omran-accent)]"
                  style={{
                    backgroundColor: lightTheme.inputBg,
                    borderColor: lightTheme.border,
                    color: lightTheme.text
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <Users className="w-4 h-4" style={{ color: themeAccent }} />
                    <span className="text-xs font-black">إدارة المعلمين ({teachers.length})</span>
                  </div>
                  <ArrowLeft className="w-4 h-4" style={{ color: themeAccent }} />
                </button>
              )}

              <button
                type="button"
                onClick={() => onNavigateTab('students')}
                className="w-full p-3 rounded-2xl border-2 flex items-center justify-between text-right transition-all cursor-pointer hover:bg-[var(--omran-accent-soft)] hover:border-[var(--omran-accent)]"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  color: lightTheme.text
                }}
              >
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4" style={{ color: themeAccent }} />
                  <span className="text-xs font-black">إدارة الطلاب والتسجيل</span>
                </div>
                <ArrowLeft className="w-4 h-4" style={{ color: themeAccent }} />
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('attendance')}
                className="w-full p-3 rounded-2xl border-2 flex items-center justify-between text-right transition-all cursor-pointer hover:bg-[var(--omran-accent-soft)] hover:border-[var(--omran-accent)]"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  color: lightTheme.text
                }}
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle className="w-4 h-4 text-[#16A34A]" />
                  <span className="text-xs font-black">تحضير حضور الطلاب</span>
                </div>
                <ArrowLeft className="w-4 h-4" style={{ color: themeAccent }} />
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('teacher_attendance')}
                className="w-full p-3 rounded-2xl border-2 flex items-center justify-between text-right transition-all cursor-pointer hover:bg-[var(--omran-accent-soft)] hover:border-[var(--omran-accent)]"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  color: lightTheme.text
                }}
              >
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[#D97706]" />
                  <span className="text-xs font-black">تحضير المعلمين والمناوبات</span>
                </div>
                <ArrowLeft className="w-4 h-4" style={{ color: themeAccent }} />
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('behavior')}
                className="w-full p-3 rounded-2xl border-2 flex items-center justify-between text-right transition-all cursor-pointer hover:bg-[var(--omran-accent-soft)] hover:border-[var(--omran-accent)]"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  color: lightTheme.text
                }}
              >
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-[#DC2626]" />
                  <span className="text-xs font-black">المخالفات والتوجيهات السلوكية</span>
                </div>
                <ArrowLeft className="w-4 h-4" style={{ color: themeAccent }} />
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('reports')}
                className="w-full p-3 rounded-2xl border-2 flex items-center justify-between text-right transition-all cursor-pointer hover:bg-[var(--omran-accent-soft)] hover:border-[var(--omran-accent)]"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  color: lightTheme.text
                }}
              >
                <div className="flex items-center gap-2.5">
                  <Award className="w-4 h-4" style={{ color: themeAccent }} />
                  <span className="text-xs font-black">التقارير الأسبوعية والشهرية</span>
                </div>
                <ArrowLeft className="w-4 h-4" style={{ color: themeAccent }} />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('parents')}
            className="w-full p-4 sm:p-5 rounded-3xl border-2 border-b-4 cursor-pointer transition-all text-right flex items-center justify-between gap-3 active:translate-y-[1px] hover:brightness-95"
            style={{
              backgroundColor: lightTheme.accentSoft,
              borderColor: lightTheme.accentSoftBorder,
              borderBottomColor: themeAccent,
              color: lightTheme.text
            }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: themeAccent,
                  color: accentTextColor
                }}
              >
                <MessageCircle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-black font-heading" style={{ color: lightTheme.text }}>إرسال تقارير الواتساب</h4>
                <p className="text-xs font-semibold mt-0.5" style={{ color: lightTheme.subtext }}>مشاركة الإنجاز اليومي لأولياء الأمور</p>
              </div>
            </div>
            <ArrowLeft className="w-5 h-5 shrink-0" style={{ color: themeAccent }} />
          </button>

          <div className="border-2 border-b-4 rounded-3xl p-5 shadow-xs space-y-1.5" style={cardSurfaceStyle}>
            <div className="flex items-center gap-2 text-xs font-black" style={{ color: lightTheme.accentInk }}>
              <Volume2 className="w-4 h-4" />
              <span>القارئ الموصى به اليوم للحلقة</span>
            </div>
            <h4 className="text-sm font-black" style={{ color: lightTheme.text }}>الشيخ محمود خليل الحصري (المصحف المعلم)</h4>
            <p className="text-xs font-medium leading-relaxed" style={{ color: lightTheme.subtext }}>
              يوصى بالاستماع لقصار السور وأجزاء التلاوة بصوت الشيخ الحصري لترسيخ مخارج الحروف وأحكام التجويد قبل التسميع.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
