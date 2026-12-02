import React, { useState, useMemo, useEffect } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import {
  BookOpen,
  Award,
  Calendar,
  Users,
  CheckCircle2,
  Filter,
  Activity,
  Layers,
  FileText,
  Clock,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserX,
  ShieldCheck,
  ChevronLeft
} from 'lucide-react';
import { motion } from 'motion/react';
import { Student, StudentEvaluation, AttendanceRecord, AppSettings, QuranComplex } from '../../types';
import { getSurahInfo, QURAN_SURAHS } from '../../data/quranData';
import { resolveLightTheme } from '../../lib/themeUtils';

interface ReportsChartsViewProps {
  students: Student[];
  evaluations: StudentEvaluation[];
  attendance: AttendanceRecord[];
  settings: AppSettings;
  selectedStudentId?: string;
  activeComplex?: QuranComplex | null;
}

export const ReportsChartsView: React.FC<ReportsChartsViewProps> = ({
  students,
  evaluations,
  attendance,
  settings,
  selectedStudentId: initialStudentId,
  activeComplex
}) => {
  const [activeTab, setActiveTab] = useState<'surahs' | 'pages' | 'attendance' | 'master_table'>('surahs');
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | 'all'>('30d');
  const [selectedStudentForDetail, setSelectedStudentForDetail] = useState<string>(
    initialStudentId || (students[0]?.id || '')
  );

  const effectiveTheme = activeComplex?.theme || settings?.theme;
  const lightTheme = resolveLightTheme(effectiveTheme);
  const themePrimary = lightTheme.primary;
  const themeSecondary = lightTheme.secondary;
  const themeCard = lightTheme.card;
  const themeAccent = lightTheme.accent;
  const themeAccentShadow = lightTheme.accentShadow;
  const themeBorder = lightTheme.border;
  const themeBorderBottom = lightTheme.cardShadow;
  const themeText = lightTheme.text;
  const themeSubtext = lightTheme.subtext;
  const themeContrastText = lightTheme.accentText;

  useEffect(() => {
    if (students.length > 0) {
      if (!selectedStudentForDetail || !students.some(s => s.id === selectedStudentForDetail)) {
        setSelectedStudentForDetail(students[0].id);
      }
    } else {
      setSelectedStudentForDetail('');
    }
  }, [students, selectedStudentForDetail]);

  // Filter evaluations by time range
  const filteredEvaluations = useMemo(() => {
    if (timeRange === 'all') {
      return [...evaluations].sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    }

    const daysCount = timeRange === '7d' ? 7 : 30;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - daysCount);
    const cutoffStr = cutoff.toISOString().split('T')[0];

    return evaluations
      .filter(e => e.date && e.date >= cutoffStr)
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  }, [evaluations, timeRange]);

  // Filter attendance by time range
  const filteredAttendance = useMemo(() => {
    if (timeRange === 'all') return attendance;
    const daysCount = timeRange === '7d' ? 7 : 30;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - daysCount);
    const cutoffStr = cutoff.toISOString().split('T')[0];
    return attendance.filter(a => a.date && a.date >= cutoffStr);
  }, [attendance, timeRange]);

  // Comprehensive Student Stats Aggregation
  const studentMetrics = useMemo(() => {
    return students.map(student => {
      // 1. Current Surah & Progress
      const curSurahNum = student.currentSurah || 78;
      const curSurahInfo = getSurahInfo(curSurahNum);
      const curAyah = student.currentAyah || 1;
      const totalAyahsInCurSurah = curSurahInfo.numberOfAyahs || 1;
      const surahProgressPct = Math.min(100, Math.round((curAyah / totalAyahsInCurSurah) * 100));

      // Calculate approximate completed surahs based on progress or recorded milestones
      // E.g. in Juz Amma (Surahs 78 to 114): if student is at surah 90, they have finished 114 down to 91 or 78 up to 89
      let completedSurahsCount = 0;
      const completedSurahNames: string[] = [];

      // Check evaluations for finished surahs
      const studentEvals = filteredEvaluations.filter(e => e.studentId === student.id);
      studentEvals.forEach(ev => {
        const text = (ev.recitationDetails?.newMemorizationAchieved || '') + ' ' + (ev.recitationDetails?.reviewAchieved || '');
        if (text.includes('ختام سورة') || text.includes('كاملة')) {
          completedSurahsCount += 1;
        }
      });

      // Baseline estimate from currentSurah if > 1 or student has completed portions
      if (curAyah >= totalAyahsInCurSurah) {
        completedSurahNames.push(curSurahInfo.name);
      }

      // 2. Pages Completed in the selected period
      let pagesCount = 0;
      studentEvals.forEach(ev => {
        if (ev.recitationDetails?.pagesCompletedToday && ev.recitationDetails.pagesCompletedToday.length > 0) {
          pagesCount += ev.recitationDetails.pagesCompletedToday.length;
        } else {
          // Estimate from recitation text
          const hasNew = Boolean(
            ev.recitationDetails?.todayNewItem?.surahNumber ||
            (ev.recitationDetails?.newMemorizationAchieved &&
             !ev.recitationDetails.newMemorizationAchieved.includes('لم يسم'))
          );
          if (hasNew) pagesCount += 1;
        }
      });

      // 3. Attendance Stats
      const studentAtt = filteredAttendance.filter(a => a.studentId === student.id);
      const presentDays = studentAtt.filter(a => a.status === 'حاضر').length;
      const absentDays = studentAtt.filter(a => a.status === 'غائب').length;
      const excusedDays = studentAtt.filter(a => a.status === 'معتذر').length;
      const totalRecordedDays = presentDays + absentDays + excusedDays;
      const attendanceRate = totalRecordedDays > 0 ? Math.round((presentDays / totalRecordedDays) * 100) : 100;

      return {
        student,
        id: student.id,
        name: student.name,
        shortName: student.name.split(' ')[0] || student.name,
        currentSurahName: student.currentSurahName || curSurahInfo.name,
        currentAyah: curAyah,
        totalAyahsInCurSurah,
        surahProgressPct,
        completedSurahsCount: Math.max(completedSurahsCount, curAyah >= totalAyahsInCurSurah ? 1 : 0),
        pagesCount,
        presentDays,
        absentDays,
        excusedDays,
        totalRecordedDays,
        attendanceRate,
        evaluationsCount: studentEvals.length
      };
    });
  }, [students, filteredEvaluations, filteredAttendance]);

  // Overall KPIs
  const overallKPIs = useMemo(() => {
    let totalCompletedSurahs = 0;
    let totalPages = 0;
    let totalPresents = 0;
    let totalAbsents = 0;
    let totalExcuses = 0;

    studentMetrics.forEach(m => {
      totalCompletedSurahs += m.completedSurahsCount;
      totalPages += m.pagesCount;
      totalPresents += m.presentDays;
      totalAbsents += m.absentDays;
      totalExcuses += m.excusedDays;
    });

    const totalDays = totalPresents + totalAbsents + totalExcuses;
    const avgAttendance = totalDays > 0 ? Math.round((totalPresents / totalDays) * 100) : 100;

    return {
      totalCompletedSurahs,
      totalPages,
      totalPresents,
      totalAbsents,
      totalExcuses,
      avgAttendance,
      studentsCount: students.length
    };
  }, [studentMetrics, students]);

  // Chart Data: Surahs per student
  const surahsChartData = useMemo(() => {
    return studentMetrics.map(m => ({
      name: m.shortName,
      fullName: m.name,
      'السور المنجزة': m.completedSurahsCount,
      'نسبة إنجاز السورة الحالية': m.surahProgressPct
    }));
  }, [studentMetrics]);

  // Chart Data: Pages per student
  const pagesChartData = useMemo(() => {
    return studentMetrics.map(m => ({
      name: m.shortName,
      fullName: m.name,
      'الأوجه المنجزة': m.pagesCount,
      'جلسات التقييم': m.evaluationsCount
    }));
  }, [studentMetrics]);

  // Chart Data: Attendance vs Absence
  const attendanceChartData = useMemo(() => {
    return studentMetrics.map(m => ({
      name: m.shortName,
      fullName: m.name,
      'حضور': m.presentDays,
      'غياب': m.absentDays,
      'اعتذار': m.excusedDays
    }));
  }, [studentMetrics]);

  // Pie Data for overall attendance
  const attendancePieData = useMemo(() => {
    return [
      { name: 'حاضر', value: overallKPIs.totalPresents || 1, color: '#10b981' },
      { name: 'غائب', value: overallKPIs.totalAbsents || 0, color: '#ef4444' },
      { name: 'معتذر', value: overallKPIs.totalExcuses || 0, color: '#f59e0b' }
    ];
  }, [overallKPIs]);

  // Custom Tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div
          className="border-2 p-3 rounded-2xl shadow-2xl text-xs space-y-1"
          style={{
            backgroundColor: themeCard,
            borderColor: lightTheme.accentSoftBorder,
            color: themeText
          }}
          dir="rtl"
        >
          <div className="font-black border-b pb-1" style={{ color: lightTheme.accentInk, borderColor: themeBorder }}>
            {label}
          </div>
          {payload.map((item: any, idx: number) => (
            <div key={idx} className="flex items-center justify-between gap-3 text-[11px]">
              <span className="font-bold" style={{ color: themeSubtext }}>{item.name}:</span>
              <span className="font-black font-mono tabular-nums" style={{ color: themeText }}>{item.value}</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Top Banner */}
      <div
        className="border-2 border-b-4 rounded-[32px] p-6 shadow-xl backdrop-blur-md flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all"
        style={{
          backgroundColor: themeCard,
          borderColor: themeBorder,
          borderBottomColor: themeBorderBottom
        }}
      >
        <div>
          <h3 className="text-xl font-black font-heading flex items-center gap-2.5" style={{ color: themeText }}>
            <TrendingUp className="w-6 h-6" style={{ color: themeAccent }} />
            <span>لوحة الإحصائيات والإنجاز القرآني الشاملة</span>
          </h3>
          <p className="text-xs mt-1 font-bold" style={{ color: themeSubtext }}>
            إحصائيات واضحة ومباشرة عن: السور المنجزة، الأوجه المحفوظة، وسجل الحضور والغياب للطلاب
          </p>
        </div>

        {/* Time Range Filter */}
        <div
          className="flex items-center gap-2 border-2 p-1.5 rounded-2xl text-xs"
          style={{
            backgroundColor: themeSecondary,
            borderColor: themeBorder
          }}
        >
          <span className="text-xs font-bold px-2 flex items-center gap-1" style={{ color: themeSubtext }}>
            <Filter className="w-3.5 h-3.5" style={{ color: themeAccent }} />
            <span>الفترة:</span>
          </span>
          {([
            { id: '7d', label: 'آخر 7 أيام' },
            { id: '30d', label: 'آخر 30 يوماً' },
            { id: 'all', label: 'كامل السجل' }
          ] as const).map(opt => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTimeRange(opt.id)}
              className={`px-3 py-1.5 rounded-xl font-black transition-all cursor-pointer ${
                timeRange === opt.id ? 'shadow-md border-b-2' : 'hover:opacity-80'
              }`}
              style={
                timeRange === opt.id
                  ? {
                      backgroundColor: themeAccent,
                      color: themeContrastText,
                      borderBottomColor: themeAccentShadow
                    }
                  : { color: themeSubtext }
              }
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Summary Cards with Duolingo 3D Styling */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div
          className="rounded-3xl border-2 border-b-4 p-4 sm:p-5 shadow-lg space-y-1.5 transition-all"
          style={{
            backgroundColor: themeCard,
            borderColor: themeBorder,
            borderBottomColor: themeBorderBottom
          }}
        >
          <div className="text-xs font-bold flex items-center justify-between" style={{ color: themeSubtext }}>
            <span>إجمالي السور المنجزة</span>
            <Award className="w-4 h-4" style={{ color: themeAccent }} />
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono tabular-nums" style={{ color: lightTheme.accentInk }}>
            {overallKPIs.totalCompletedSurahs}
          </div>
          <p className="text-[10px] font-bold" style={{ color: themeSubtext }}>سورة مكتملة تم إتقانها</p>
        </div>

        <div
          className="rounded-3xl border-2 border-b-4 p-4 sm:p-5 shadow-lg space-y-1.5 transition-all"
          style={{
            backgroundColor: themeCard,
            borderColor: themeBorder,
            borderBottomColor: themeBorderBottom
          }}
        >
          <div className="text-xs font-bold flex items-center justify-between" style={{ color: themeSubtext }}>
            <span>الأوجه المنجزة (مصحف المدينة)</span>
            <BookOpen className="w-4 h-4" style={{ color: themeAccent }} />
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono tabular-nums" style={{ color: themeText }}>
            {overallKPIs.totalPages}
          </div>
          <p className="text-[10px] font-bold" style={{ color: themeSubtext }}>وجهاً تم حفظها وتسميعها</p>
        </div>

        <div
          className="rounded-3xl border-2 border-b-4 p-4 sm:p-5 shadow-lg space-y-1.5 transition-all"
          style={{
            backgroundColor: themeCard,
            borderColor: themeBorder,
            borderBottomColor: themeBorderBottom
          }}
        >
          <div className="text-xs font-bold flex items-center justify-between" style={{ color: themeSubtext }}>
            <span>نسبة مواظبة الطلاب</span>
            <UserCheck className={`w-4 h-4 ${lightTheme.isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono tabular-nums" style={{ color: themeText }}>
            {overallKPIs.avgAttendance}%
          </div>
          <p className="text-[10px] font-bold" style={{ color: themeSubtext }}>
            {overallKPIs.totalPresents} يوم حضور مقابل {overallKPIs.totalAbsents} غياب
          </p>
        </div>

        <div
          className="rounded-3xl border-2 border-b-4 p-4 sm:p-5 shadow-lg space-y-1.5 transition-all"
          style={{
            backgroundColor: themeCard,
            borderColor: themeBorder,
            borderBottomColor: themeBorderBottom
          }}
        >
          <div className="text-xs font-bold flex items-center justify-between" style={{ color: themeSubtext }}>
            <span>إجمالي الطلاب بالحلقة</span>
            <Users className="w-4 h-4" style={{ color: themeAccent }} />
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono tabular-nums" style={{ color: lightTheme.accentInk }}>
            {students.length}
          </div>
          <p className="text-[10px] font-bold" style={{ color: themeSubtext }}>طالباً مسجلين في المتابعة الحية</p>
        </div>
      </div>

      {/* Tabs Switcher: Exactly the 4 requested points + Master Table with Duolingo 3D styling */}
      <div
        className="flex items-center gap-2 p-1.5 rounded-2xl border-2 flex-wrap"
        style={{
          backgroundColor: themeSecondary,
          borderColor: themeBorder
        }}
      >
        <button
          type="button"
          onClick={() => setActiveTab('surahs')}
          className="flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer border-2 border-b-4 active:translate-y-0.5"
          style={
            activeTab === 'surahs'
              ? {
                  backgroundColor: themeAccent,
                  color: themeContrastText,
                  borderColor: themeAccent,
                  borderBottomColor: themeAccentShadow
                }
              : {
                  backgroundColor: 'transparent',
                  color: themeSubtext,
                  borderColor: 'transparent',
                  borderBottomColor: 'transparent'
                }
          }
        >
          <Award className="w-4 h-4" />
          <span>السور المنجزة والمحفوظة</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pages')}
          className="flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer border-2 border-b-4 active:translate-y-0.5"
          style={
            activeTab === 'pages'
              ? {
                  backgroundColor: themeAccent,
                  color: themeContrastText,
                  borderColor: themeAccent,
                  borderBottomColor: themeAccentShadow
                }
              : {
                  backgroundColor: 'transparent',
                  color: themeSubtext,
                  borderColor: 'transparent',
                  borderBottomColor: 'transparent'
                }
          }
        >
          <BookOpen className="w-4 h-4" />
          <span>الأوجه والآيات المنجزة</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('attendance')}
          className="flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer border-2 border-b-4 active:translate-y-0.5"
          style={
            activeTab === 'attendance'
              ? {
                  backgroundColor: themeAccent,
                  color: themeContrastText,
                  borderColor: themeAccent,
                  borderBottomColor: themeAccentShadow
                }
              : {
                  backgroundColor: 'transparent',
                  color: themeSubtext,
                  borderColor: 'transparent',
                  borderBottomColor: 'transparent'
                }
          }
        >
          <Calendar className="w-4 h-4" />
          <span>حضور وغياب الطلاب</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('master_table')}
          className="flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer border-2 border-b-4 active:translate-y-0.5"
          style={
            activeTab === 'master_table'
              ? {
                  backgroundColor: themeAccent,
                  color: themeContrastText,
                  borderColor: themeAccent,
                  borderBottomColor: themeAccentShadow
                }
              : {
                  backgroundColor: 'transparent',
                  color: themeSubtext,
                  borderColor: 'transparent',
                  borderBottomColor: 'transparent'
                }
          }
        >
          <FileText className="w-4 h-4" />
          <span>كشف الحصيلة الشامل للطلاب</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* 1. SURAHS COMPLETED TAB                                                   */}
      {/* ========================================================================= */}
      {activeTab === 'surahs' && (
        <div className="space-y-6">
          <div
            className="border-2 border-b-4 rounded-[32px] p-6 shadow-xl backdrop-blur-md space-y-4"
            style={{
              backgroundColor: themeCard,
              borderColor: themeBorder,
              borderBottomColor: themeBorderBottom
            }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: themeBorder }}>
              <div>
                <h4 className="text-base font-black font-heading flex items-center gap-2" style={{ color: themeText }}>
                  <Award className="w-5 h-5" style={{ color: themeAccent }} />
                  <span>رسم بياني: عدد السور المنجزة لكل طالب</span>
                </h4>
                <p className="text-xs font-bold mt-0.5" style={{ color: themeSubtext }}>
                  يوضح عدد السور التي أتم الطالب تسميعها وإتقانها بالكامل
                </p>
              </div>
            </div>

            <div className="h-64 sm:h-72 w-full pt-2" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={surahsChartData} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={themeBorder} opacity={0.7} />
                  <XAxis dataKey="name" stroke={themeSubtext} fontSize={11} angle={-20} textAnchor="end" />
                  <YAxis stroke={themeSubtext} fontSize={11} allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="السور المنجزة" fill={themeAccent} radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Student Surah Progress Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {studentMetrics.map(m => (
              <div
                key={m.id}
                className="border-2 border-b-4 rounded-2xl p-4 space-y-3 shadow-md"
                style={{
                  backgroundColor: themeCard,
                  borderColor: themeBorder,
                  borderBottomColor: themeBorderBottom
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-xl border flex items-center justify-center font-black text-xs shrink-0"
                      style={{
                        backgroundColor: lightTheme.accentSoft,
                        borderColor: lightTheme.accentSoftBorder,
                        color: lightTheme.accentInk
                      }}
                    >
                      {m.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <h5 className="font-black text-sm truncate" style={{ color: themeText }}>{m.name}</h5>
                      <span className="text-[10px] font-bold block" style={{ color: themeSubtext }}>
                        سورة {m.currentSurahName} (الآية {m.currentAyah} من {m.totalAyahsInCurSurah})
                      </span>
                    </div>
                  </div>

                  <span
                    className="text-xs px-2.5 py-0.5 rounded-full font-black border shrink-0 tabular-nums"
                    style={{
                      backgroundColor: lightTheme.accentSoft,
                      color: lightTheme.accentInk,
                      borderColor: lightTheme.accentSoftBorder
                    }}
                  >
                    {m.completedSurahsCount} سورة
                  </span>
                </div>

                {/* Progress in current Surah */}
                <div>
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-bold" style={{ color: themeSubtext }}>إنجاز سورة {m.currentSurahName}</span>
                    <span className="font-mono tabular-nums font-black" style={{ color: lightTheme.accentInk }}>{m.surahProgressPct}%</span>
                  </div>
                  <div
                    className="w-full h-2.5 rounded-full overflow-hidden border"
                    style={{ backgroundColor: themeSecondary, borderColor: themeBorder }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${m.surahProgressPct}%`, backgroundColor: themeAccent }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. PAGES COMPLETED TAB                                                    */}
      {/* ========================================================================= */}
      {activeTab === 'pages' && (
        <div className="space-y-6">
          <div
            className="border-2 border-b-4 rounded-[32px] p-6 shadow-xl backdrop-blur-md space-y-4"
            style={{
              backgroundColor: themeCard,
              borderColor: themeBorder,
              borderBottomColor: themeBorderBottom
            }}
          >
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: themeBorder }}>
              <div>
                <h4 className="text-base font-black font-heading flex items-center gap-2" style={{ color: themeText }}>
                  <BookOpen className="w-5 h-5" style={{ color: themeAccent }} />
                  <span>رسم بياني: الأوجه المنجزة لكل طالب (مصحف المدينة)</span>
                </h4>
                <p className="text-xs font-bold mt-0.5" style={{ color: themeSubtext }}>
                  إجمالي الأوجه القرآنية التي أنجزها كل طالب خلال الفترة المحددة ({timeRange === '7d' ? 'آخر 7 أيام' : timeRange === '30d' ? 'آخر 30 يوماً' : 'كامل السجل'})
                </p>
              </div>
            </div>

            <div className="h-64 sm:h-72 w-full pt-2" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pagesChartData} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={themeBorder} opacity={0.7} />
                  <XAxis dataKey="name" stroke={themeSubtext} fontSize={11} angle={-20} textAnchor="end" />
                  <YAxis stroke={themeSubtext} fontSize={11} allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="الأوجه المنجزة" fill={themeAccent} radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Detailed Pages Table */}
          <div
            className="border-2 border-b-4 rounded-3xl p-5 shadow-xl overflow-x-auto"
            style={{
              backgroundColor: themeCard,
              borderColor: themeBorder,
              borderBottomColor: themeBorderBottom
            }}
          >
            <table className="w-full text-right text-xs">
              <thead>
                <tr
                  className="border-b-2 font-black"
                  style={{
                    backgroundColor: themeSecondary,
                    borderColor: themeBorder,
                    color: themeText
                  }}
                >
                  <th className="p-3">اسم الطالب</th>
                  <th className="p-3">موضع الحفظ الحالي</th>
                  <th className="p-3 text-center">الأوجه المنجزة بالفترة</th>
                  <th className="p-3 text-center">جلسات التسميع</th>
                  <th className="p-3 text-center">المعدل اليومي</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: themeBorder, color: themeText }}>
                {studentMetrics.map(m => (
                  <tr
                    key={m.id}
                    className={`transition-colors ${lightTheme.isDark ? 'hover:bg-white/5' : 'hover:bg-black/[0.03]'}`}
                  >
                    <td className="p-3 font-black" style={{ color: themeText }}>{m.name}</td>
                    <td className="p-3 font-bold" style={{ color: themeSubtext }}>
                      سورة {m.currentSurahName} (الآية {m.currentAyah})
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-black text-sm" style={{ color: lightTheme.accentInk }}>
                      {m.pagesCount} أوجه
                    </td>
                    <td className={`p-3 text-center font-mono tabular-nums font-bold ${lightTheme.isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                      {m.evaluationsCount} جلسة
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-bold" style={{ color: themeSubtext }}>
                      {m.evaluationsCount > 0 ? (m.pagesCount / m.evaluationsCount).toFixed(1) : '0'} وجه/جلسة
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. ATTENDANCE & ABSENCE TAB                                               */}
      {/* ========================================================================= */}
      {activeTab === 'attendance' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Attendance vs Absence Bar Chart */}
            <div
              className="lg:col-span-2 border-2 border-b-4 rounded-[32px] p-6 shadow-xl backdrop-blur-md space-y-4"
              style={{
                backgroundColor: themeCard,
                borderColor: themeBorder,
                borderBottomColor: themeBorderBottom
              }}
            >
              <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: themeBorder }}>
                <div>
                  <h4 className="text-base font-black font-heading flex items-center gap-2" style={{ color: themeText }}>
                    <Calendar className="w-5 h-5" style={{ color: themeAccent }} />
                    <span>مقارنة أيام الحضور والغياب للطلاب</span>
                  </h4>
                  <p className="text-xs font-bold mt-0.5" style={{ color: themeSubtext }}>
                    رصد تفصيلي لالتزام كل طالب بالحضور والغياب
                  </p>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span className={`flex items-center gap-1.5 font-black ${lightTheme.isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span>حضور</span>
                  </span>
                  <span className={`flex items-center gap-1.5 font-black ${lightTheme.isDark ? 'text-rose-400' : 'text-rose-600'}`}>
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                    <span>غياب</span>
                  </span>
                </div>
              </div>

              <div className="h-64 sm:h-72 w-full pt-2" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={attendanceChartData} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={themeBorder} opacity={0.7} />
                    <XAxis dataKey="name" stroke={themeSubtext} fontSize={11} angle={-20} textAnchor="end" />
                    <YAxis stroke={themeSubtext} fontSize={11} allowDecimals={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="حضور" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="غياب" fill="#ef4444" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Attendance Distribution Pie */}
            <div
              className="border-2 border-b-4 rounded-[32px] p-6 shadow-xl flex flex-col items-center justify-between"
              style={{
                backgroundColor: themeCard,
                borderColor: themeBorder,
                borderBottomColor: themeBorderBottom
              }}
            >
              <h4 className="text-sm font-black font-heading pb-2 border-b w-full text-center" style={{ color: themeText, borderColor: themeBorder }}>
                توزيع نسب الحضور الإجمالية
              </h4>

              <div className="h-48 w-full my-auto flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={attendancePieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={65}
                      innerRadius={40}
                      paddingAngle={3}
                    >
                      {attendancePieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="w-full grid grid-cols-3 gap-2 text-center text-xs pt-3 border-t" style={{ borderColor: themeBorder }}>
                <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30">
                  <span className={`text-[10px] font-bold block ${lightTheme.isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>حاضر</span>
                  <strong className="font-mono tabular-nums font-black" style={{ color: themeText }}>{overallKPIs.totalPresents}</strong>
                </div>
                <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/30">
                  <span className={`text-[10px] font-bold block ${lightTheme.isDark ? 'text-rose-300' : 'text-rose-700'}`}>غائب</span>
                  <strong className="font-mono tabular-nums font-black" style={{ color: themeText }}>{overallKPIs.totalAbsents}</strong>
                </div>
                <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30">
                  <span className={`text-[10px] font-bold block ${lightTheme.isDark ? 'text-amber-300' : 'text-amber-700'}`}>معتذر</span>
                  <strong className="font-mono tabular-nums font-black" style={{ color: themeText }}>{overallKPIs.totalExcuses}</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Student Attendance Ranking List */}
          <div
            className="border-2 border-b-4 rounded-3xl p-5 shadow-xl overflow-x-auto"
            style={{
              backgroundColor: themeCard,
              borderColor: themeBorder,
              borderBottomColor: themeBorderBottom
            }}
          >
            <h4 className="text-sm font-black font-heading mb-3" style={{ color: themeText }}>
              ترتيب الطلاب حسب نسبة المواظبة والالتزام
            </h4>
            <table className="w-full text-right text-xs">
              <thead>
                <tr
                  className="border-b-2 font-black"
                  style={{
                    backgroundColor: themeSecondary,
                    borderColor: themeBorder,
                    color: themeText
                  }}
                >
                  <th className="p-3">اسم الطالب</th>
                  <th className="p-3 text-center">أيام الحضور</th>
                  <th className="p-3 text-center">أيام الغياب</th>
                  <th className="p-3 text-center">أيام الاعتذار</th>
                  <th className="p-3 text-center">نسبة الالتزام</th>
                  <th className="p-3 text-center">تقييم الالتزام</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: themeBorder, color: themeText }}>
                {studentMetrics
                  .slice()
                  .sort((a, b) => b.attendanceRate - a.attendanceRate)
                  .map(m => (
                    <tr
                      key={m.id}
                      className={`transition-colors ${lightTheme.isDark ? 'hover:bg-white/5' : 'hover:bg-black/[0.03]'}`}
                    >
                      <td className="p-3 font-black" style={{ color: themeText }}>{m.name}</td>
                      <td className={`p-3 text-center font-mono tabular-nums font-bold ${lightTheme.isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>{m.presentDays}</td>
                      <td className={`p-3 text-center font-mono tabular-nums font-bold ${lightTheme.isDark ? 'text-rose-400' : 'text-rose-600'}`}>{m.absentDays}</td>
                      <td className={`p-3 text-center font-mono tabular-nums font-bold ${lightTheme.isDark ? 'text-amber-300' : 'text-amber-700'}`}>{m.excusedDays}</td>
                      <td className="p-3 text-center font-mono tabular-nums font-black text-sm" style={{ color: lightTheme.accentInk }}>
                        {m.attendanceRate}%
                      </td>
                      <td className="p-3 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                            m.attendanceRate >= 90
                              ? `bg-emerald-500/15 border-emerald-500/30 ${lightTheme.isDark ? 'text-emerald-300' : 'text-emerald-700'}`
                              : m.attendanceRate >= 75
                              ? `bg-amber-500/15 border-amber-500/30 ${lightTheme.isDark ? 'text-amber-300' : 'text-amber-700'}`
                              : `bg-rose-500/15 border-rose-500/30 ${lightTheme.isDark ? 'text-rose-300' : 'text-rose-700'}`
                          }`}
                        >
                          {m.attendanceRate >= 90
                            ? 'مواظبة ممتازة'
                            : m.attendanceRate >= 75
                            ? 'مواظبة مقبولة'
                            : 'يحتاج متابعة وتنبيه'}
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. MASTER COMPREHENSIVE SUMMARY TABLE                                     */}
      {/* ========================================================================= */}
      {activeTab === 'master_table' && (
        <div
          className="border-2 border-b-4 rounded-3xl p-6 shadow-xl space-y-4"
          style={{
            backgroundColor: themeCard,
            borderColor: themeBorder,
            borderBottomColor: themeBorderBottom
          }}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-3" style={{ borderColor: themeBorder }}>
            <div>
              <h4 className="text-base font-black font-heading flex items-center gap-2" style={{ color: themeText }}>
                <FileText className="w-5 h-5" style={{ color: themeAccent }} />
                <span>كشف الحصيلة الشاملة لجميع طلاب الحلقة</span>
              </h4>
              <p className="text-xs font-bold mt-0.5" style={{ color: themeSubtext }}>
                جدول متكامل يجمع السور المنجزة، الأوجه المحفوظة، ونسب الحضور والغياب لكل طالب
              </p>
            </div>
            <span
              className="text-xs font-black font-mono tabular-nums px-3 py-1 rounded-xl border"
              style={{
                backgroundColor: lightTheme.accentSoft,
                color: lightTheme.accentInk,
                borderColor: lightTheme.accentSoftBorder
              }}
            >
              إجمالي الطلاب: {students.length}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr
                  className="border-b-2 font-black"
                  style={{
                    backgroundColor: themeSecondary,
                    borderColor: themeBorder,
                    color: themeText
                  }}
                >
                  <th className="p-3 w-8 text-center">م</th>
                  <th className="p-3">اسم الطالب المكرم</th>
                  <th className="p-3">موضع الحفظ الحالي</th>
                  <th className="p-3 text-center">السور المنجزة</th>
                  <th className="p-3 text-center">الأوجه المنجزة</th>
                  <th className="p-3 text-center">أيام الحضور</th>
                  <th className="p-3 text-center">أيام الغياب</th>
                  <th className="p-3 text-center">نسبة الالتزام</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: themeBorder, color: themeText }}>
                {studentMetrics.map((m, idx) => (
                  <tr
                    key={m.id}
                    className={`transition-colors ${lightTheme.isDark ? 'hover:bg-white/5' : 'hover:bg-black/[0.03]'}`}
                  >
                    <td className="p-3 text-center font-mono tabular-nums font-bold" style={{ color: themeSubtext }}>{idx + 1}</td>
                    <td className="p-3 font-black" style={{ color: themeText }}>{m.name}</td>
                    <td className="p-3 font-bold" style={{ color: themeSubtext }}>
                      سورة {m.currentSurahName} (آية {m.currentAyah})
                    </td>
                    <td className={`p-3 text-center font-black ${lightTheme.isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                      {m.completedSurahsCount} سورة
                    </td>
                    <td className="p-3 text-center font-mono tabular-nums font-black" style={{ color: lightTheme.accentInk }}>
                      {m.pagesCount} وجه
                    </td>
                    <td className={`p-3 text-center font-mono tabular-nums font-bold ${lightTheme.isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>{m.presentDays}</td>
                    <td className={`p-3 text-center font-mono tabular-nums font-bold ${lightTheme.isDark ? 'text-rose-400' : 'text-rose-600'}`}>{m.absentDays}</td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black border tabular-nums ${
                          m.attendanceRate >= 85
                            ? `bg-emerald-500/15 border-emerald-500/30 ${lightTheme.isDark ? 'text-emerald-300' : 'text-emerald-700'}`
                            : `bg-rose-500/15 border-rose-500/30 ${lightTheme.isDark ? 'text-rose-300' : 'text-rose-700'}`
                        }`}
                      >
                        {m.attendanceRate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
