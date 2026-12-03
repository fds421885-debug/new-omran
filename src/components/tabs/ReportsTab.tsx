import React, { useState, useMemo } from 'react';
import {
  Award,
  Calendar,
  Sparkles,
  Printer,
  FileText,
  User,
  Sliders,
  BarChart3,
  BookOpen,
  Phone,
  Layers,
  ClipboardList,
  CheckCircle2,
  X,
  Filter,
  Check,
  TrendingUp,
  Clock,
  ShieldCheck,
  UserCheck,
  UserX,
  Trophy,
  ChevronLeft,
  MessageSquare,
  Send,
  Copy,
  BookmarkCheck,
  Loader2,
  Stamp,
  Upload,
  Trash2
} from 'lucide-react';
import { Student, AttendanceRecord, StudentEvaluation, AppSettings, getStudentParentPhone, QuranComplex, LibraryDocument, Halaqah } from '../../types';
import { getSurahInfo } from '../../data/quranData';
import { calculateStudentCompletedPages } from '../../data/quranPagesData';
import { ReportsChartsView } from './ReportsChartsView';
import {
  PrintableQuranicReport,
  ReportDocumentType,
  CustomReportFields
} from '../reports/PrintableQuranicReport';
import { resolveLightTheme } from '../../lib/themeUtils';
import { compressImageToDataUrl } from '../../lib/imageCompressor';

interface ReportsTabProps {
  students: Student[];
  halaqahs?: Halaqah[];
  attendance: AttendanceRecord[];
  evaluations: StudentEvaluation[];
  settings: AppSettings;
  onUpdateSettings?: (settings: AppSettings) => Promise<void>;
  onSaveComplex?: (complex: QuranComplex) => Promise<void>;
  teacherName?: string;
  activeComplex?: QuranComplex | null;
  certificates?: any[];
  onSaveLibraryDoc?: (
    doc: LibraryDocument,
    options?: { blob?: Blob; htmlContent?: string; mimeType?: string; fileExtension?: string }
  ) => Promise<void>;
}

export const ReportsTab: React.FC<ReportsTabProps> = ({
  students,
  halaqahs = [],
  attendance,
  evaluations,
  settings,
  onUpdateSettings,
  onSaveComplex,
  teacherName,
  activeComplex,
  onSaveLibraryDoc
}) => {
  const [workDays, setWorkDays] = useState<number>(settings.workDaysPerWeek || 5);

  const effectiveTheme = activeComplex?.theme || settings?.theme;
  const lightTheme = resolveLightTheme(effectiveTheme);
  const themePrimary = lightTheme.primary;
  const themeSecondary = lightTheme.secondary;
  const themeCard = lightTheme.card;
  const themeBg = lightTheme.bg;
  const themeAccent = lightTheme.accent;
  const themeAccentShadow = lightTheme.accentShadow;
  const themeCardShadow = lightTheme.cardShadow;
  const themeBorder = lightTheme.border;
  const themeBorderBottom = lightTheme.cardShadow;
  const themeText = lightTheme.text;
  const themeSubtext = lightTheme.subtext;
  const themeContrastText = lightTheme.accentText;

  // Modal 1: Comprehensive Single Student Profile Modal
  const [detailedStudent, setDetailedStudent] = useState<Student | null>(null);

  // Modal 2: Custom Report Builder Modal
  const [isCustomReportModalOpen, setIsCustomReportModalOpen] = useState(false);
  const [customReportTargetMode, setCustomReportTargetMode] = useState<'all' | 'multiple' | 'single'>('all');
  const [customSelectedStudentIds, setCustomSelectedStudentIds] = useState<string[]>([]);
  const [customSingleStudentId, setCustomSingleStudentId] = useState<string>(students[0]?.id || '');
  const [customReportTimeframe, setCustomReportTimeframe] = useState<'comprehensive' | 'monthly' | 'weekly'>('comprehensive');
  const [customFields, setCustomFields] = useState<CustomReportFields>({
    includeAttendance: true,
    includeMemorization: true,
    includeEvaluations: true,
    includeParentPhone: true,
    includePagesAndVerses: true,
    includeTeacherNotes: true
  });

  // Modal 3: Printable Quranic Report (PDF Preview & Print)
  const [printDocumentType, setPrintDocumentType] = useState<ReportDocumentType | null>(null);
  const [studentForPrint, setStudentForPrint] = useState<Student | undefined>(undefined);
  const [targetStudentIdsForPrint, setTargetStudentIdsForPrint] = useState<string[]>([]);

  // Modal 4: Text Message Export
  const [isTextMessageModalOpen, setIsTextMessageModalOpen] = useState(false);
  const [generatedReportText, setGeneratedReportText] = useState('');
  const [textMessageStudent, setTextMessageStudent] = useState<Student | null>(null);
  const [textMessageCopied, setTextMessageCopied] = useState(false);

  // Search in Student Roster
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [isSavingReportToLibrary, setIsSavingReportToLibrary] = useState(false);

  // Stamp Modal state
  const [isStampModalOpen, setIsStampModalOpen] = useState(false);
  const [isSavingStamp, setIsSavingStamp] = useState(false);
  const [stampError, setStampError] = useState<string | null>(null);

  const effectiveStampUrl = (activeComplex?.stampUrl || settings?.themeStampUrl || settings?.stampUrl || '').trim();
  const isStampEnabled = Boolean(
    effectiveStampUrl &&
    (activeComplex ? activeComplex.stampEnabled === true : settings?.stampEnabled === true)
  );

  const resolveStudentHalaqahName = (std?: Student): string => {
    if (std) {
      const matched = std.halaqahId ? halaqahs.find(h => h.id === std.halaqahId)?.name : undefined;
      if (matched && matched.trim()) return matched.trim();
      if (std.halaqahName && std.halaqahName.trim() && std.halaqahName.trim() !== 'الحلقة القرآنية') {
        return std.halaqahName.trim();
      }
    }
    if (halaqahs.length === 1 && halaqahs[0]?.name) return halaqahs[0].name;
    return settings.halaqahName || 'غير محددة';
  };

  const handleUploadStampFile = async (file: File) => {
    setStampError(null);
    if (file.size > 5 * 1024 * 1024) {
      setStampError('حجم صورة الختم يجب ألا يتجاوز 5 ميجابايت.');
      return;
    }
    setIsSavingStamp(true);
    try {
      let compressed = '';
      try {
        compressed = await compressImageToDataUrl(file, 512, 512, 0.88);
      } catch {
        compressed = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
          reader.readAsDataURL(file);
        });
      }
      if (!compressed) throw new Error('ملف الصورة غير صالح');

      if (activeComplex && onSaveComplex) {
        await onSaveComplex({
          ...activeComplex,
          stampUrl: compressed,
          stampEnabled: true,
          updatedAt: new Date().toISOString()
        });
      }
      if (onUpdateSettings) {
        await onUpdateSettings({
          ...settings,
          themeStampUrl: compressed,
          stampUrl: compressed,
          stampEnabled: true
        });
      }
    } catch (err: any) {
      setStampError(err?.message || 'تعذر حفظ صورة الختم.');
    } finally {
      setIsSavingStamp(false);
    }
  };

  const handleDisableStamp = async () => {
    setStampError(null);
    setIsSavingStamp(true);
    try {
      if (activeComplex && onSaveComplex) {
        await onSaveComplex({
          ...activeComplex,
          stampUrl: undefined,
          stampEnabled: false,
          updatedAt: new Date().toISOString()
        });
      }
      if (onUpdateSettings) {
        await onUpdateSettings({
          ...settings,
          themeStampUrl: '',
          stampUrl: '',
          stampEnabled: false
        });
      }
      setIsStampModalOpen(false);
    } catch (err: any) {
      setStampError(err?.message || 'تعذر إلغاء الختم.');
    } finally {
      setIsSavingStamp(false);
    }
  };

  const handleSavePeriodicReportToLibrary = async () => {
    if (!onSaveLibraryDoc || isSavingReportToLibrary) return;
    setIsSavingReportToLibrary(true);
    try {
      const todayIso = new Date().toISOString().split('T')[0];
      const todayArabic = new Intl.DateTimeFormat('ar-SA', { dateStyle: 'long' }).format(new Date());
      const complexTitle = activeComplex?.name || settings.complexName || 'مجمع تحفيظ القرآن الكريم';
      const halaqahTitle = halaqahs.length === 1 ? halaqahs[0].name : (halaqahs.length > 1 ? `جميع الحلقات (${halaqahs.length})` : (settings.halaqahName || 'الحلقة القرآنية'));
      const supervisorTeacher = teacherName || settings.teacherName || 'معلم الحلقة';

      const rowsHtml = students
        .map((st, idx) => {
          const rec = getStudentLatestRecitations(st);
          const stAtt = attendance.filter(a => a.studentId === st.id);
          const pres = stAtt.filter(a => a.status === 'حاضر').length;
          const attPct = stAtt.length > 0 ? Math.round((pres / stAtt.length) * 100) : 100;
          const pagesInfo = calculateStudentCompletedPages(st, evaluations);
          return `<tr>
            <td style="padding:10px;border:1px solid #cbd5e1;text-align:center;font-weight:700;">${idx + 1}</td>
            <td style="padding:10px;border:1px solid #cbd5e1;font-weight:800;">${st.name}</td>
            <td style="padding:10px;border:1px solid #cbd5e1;">${rec.latestNew}</td>
            <td style="padding:10px;border:1px solid #cbd5e1;">${rec.latestReview}</td>
            <td style="padding:10px;border:1px solid #cbd5e1;text-align:center;">${pagesInfo.totalPagesCount}</td>
            <td style="padding:10px;border:1px solid #cbd5e1;text-align:center;font-weight:700;">${attPct}%</td>
            <td style="padding:10px;border:1px solid #cbd5e1;text-align:center;font-weight:800;">${st.points || 0}</td>
          </tr>`;
        })
        .join('');

      const htmlContent = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>التقرير الدوري الشامل - ${halaqahTitle} - ${todayIso}</title>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap" rel="stylesheet" />
</head>
<body style="font-family:'Cairo',sans-serif;background:#f8fafc;color:#0f172a;padding:32px;direction:rtl;">
  <div style="max-width:1020px;margin:0 auto;background:#ffffff;border:3px solid ${themeAccent};border-radius:20px;padding:28px;">
    <div style="border-bottom:2px solid #e2e8f0;padding-bottom:16px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
      <div>
        <h1 style="margin:0;color:${lightTheme.accentInk};font-size:22px;font-weight:900;">${complexTitle}</h1>
        <p style="margin:6px 0 0;color:#475569;font-size:14px;font-weight:700;">التقرير الإحصائي الدوري الشامل • ${halaqahTitle}</p>
      </div>
      <div style="text-align:left;font-size:13px;color:#334155;font-weight:700;">
        <div>التاريخ: ${todayArabic} (${todayIso})</div>
        <div>المعلم المشرف: ${supervisorTeacher}</div>
        <div>إجمالي الطلاب: ${students.length} طالب</div>
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:13px;">
      <thead>
        <tr style="background:${themeAccent};color:${themeContrastText};">
          <th style="padding:10px;border:1px solid ${themeAccentShadow};">#</th>
          <th style="padding:10px;border:1px solid ${themeAccentShadow};text-align:right;">اسم الطالب</th>
          <th style="padding:10px;border:1px solid ${themeAccentShadow};text-align:right;">آخر حفظ جديد</th>
          <th style="padding:10px;border:1px solid ${themeAccentShadow};text-align:right;">آخر مراجعة</th>
          <th style="padding:10px;border:1px solid ${themeAccentShadow};">الأوجه</th>
          <th style="padding:10px;border:1px solid ${themeAccentShadow};">المواظبة</th>
          <th style="padding:10px;border:1px solid ${themeAccentShadow};">النقاط</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </div>
</body>
</html>`;

      const docPayload: LibraryDocument = {
        id: `lib_rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        title: `التقرير الدوري الشامل - ${halaqahTitle} - ${todayIso}`,
        type: 'periodic_report',
        sectionCategory: 'reports',
        halaqahName: halaqahTitle,
        complexId: activeComplex?.id,
        createdAt: new Date().toISOString(),
        createdBy: supervisorTeacher,
        htmlContent,
        summaryText: `تقرير إحصائي دوري شامل لـ ${students.length} طالب في ${halaqahTitle} بتاريخ ${todayIso}`
      };

      await onSaveLibraryDoc(docPayload, {
        htmlContent,
        mimeType: 'text/html',
        fileExtension: '.html'
      });
    } catch (err: any) {
      if (err?.message !== 'LIBRARY_NOT_LINKED') {
        console.warn('Failed saving periodic report to library:', err);
      }
    } finally {
      setIsSavingReportToLibrary(false);
    }
  };

  // Save work days setting
  const handleSaveWorkDays = async (days: number) => {
    setWorkDays(days);
    if (onUpdateSettings) {
      await onUpdateSettings({
        ...settings,
        workDaysPerWeek: days
      });
    }
  };

  // Helper to get latest recitations for a student
  const getStudentLatestRecitations = (std: Student) => {
    const studentEvals = evaluations
      .filter(e => e.studentId === std.id)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const latest = studentEvals[0];
    const sInfo = getSurahInfo(std.currentSurah || 78);

    const todayNew = latest?.recitationDetails?.todayNewItem;
    let latestNew = latest?.recitationDetails?.newMemorizationAchieved || `سورة ${std.currentSurahName || sInfo.name} (${std.currentAyah || 1})`;
    if (todayNew) {
      const s1 = getSurahInfo(todayNew.surahNumber || 78);
      const s2 = todayNew.toSurahNumber ? getSurahInfo(todayNew.toSurahNumber) : s1;
      if (todayNew.toSurahNumber && todayNew.toSurahNumber !== todayNew.surahNumber) {
        latestNew = `من سورة ${s1.name} (آية ${todayNew.fromAyah || 1}) إلى سورة ${s2.name} (آية ${todayNew.toAyah || 1})`;
      } else {
        latestNew = `سورة ${s1.name} (${todayNew.fromAyah || 1}-${todayNew.toAyah || 1})`;
      }
    }

    const latestReview = latest?.recitationDetails?.todayReviewItems && latest.recitationDetails.todayReviewItems.length > 0
      ? latest.recitationDetails.todayReviewItems.map(item => {
          const s1 = getSurahInfo(item.surahNumber || 78);
          const s2 = item.toSurahNumber ? getSurahInfo(item.toSurahNumber) : s1;
          const typePrefix = item.type ? `[${item.type}] ` : '';
          if (item.toSurahNumber && item.toSurahNumber !== item.surahNumber) {
            return `${typePrefix}من سورة ${s1.name} (آية ${item.fromAyah || 1}) إلى سورة ${s2.name} (آية ${item.toAyah || 1})`;
          }
          return `${typePrefix}سورة ${s1.name} (${item.fromAyah || 1}-${item.toAyah || 1})`;
        }).join(' • ')
      : latest?.recitationDetails?.reviewAchieved || 'المراجعة المقررة';

    return {
      name: std.name,
      parentPhone: getStudentParentPhone(std),
      latestNew,
      latestNewDate: latest?.date || '',
      latestReview,
      latestReviewDate: latest?.date || ''
    };
  };

  // Open single student print
  const handlePrintSingleStudent = (std: Student) => {
    setStudentForPrint(std);
    setPrintDocumentType('individual');
  };

  // Generate formatted Arabic text report for WhatsApp or copying
  const handleGenerateTextMessage = (std?: Student) => {
    const today = new Intl.DateTimeFormat('ar-SA', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    }).format(new Date());

    const timeframeLabel = customReportTimeframe === 'weekly'
      ? 'التقرير الأسبوعي'
      : (customReportTimeframe === 'monthly' ? 'التقرير الشهري' : 'السجل القرآني الشامل');

    const complex = activeComplex?.name || settings.complexName || 'مجمع تحفيظ القرآن الكريم';
    const teacher = teacherName || settings.teacherName || 'معلم الحلقة';

    let msg = `🌿 *${timeframeLabel}* 🌿\n`;
    msg += `🏛️ ${complex}\n`;
    msg += `📅 تاريخ التقرير: ${today}\n`;
    msg += `👨‍🏫 إشراف المعلم: ${teacher}\n`;
    msg += `------------------------------------\n\n`;

    let targetList: Student[] = [];
    if (std) {
      targetList = [std];
    } else if (customReportTargetMode === 'single') {
      const found = students.find(s => s.id === customSingleStudentId) || students[0];
      if (found) targetList = [found];
    } else if (customReportTargetMode === 'multiple') {
      targetList = students.filter(s => customSelectedStudentIds.includes(s.id));
    } else {
      targetList = students;
    }

    targetList.forEach((st, idx) => {
      const parentPhone = getStudentParentPhone(st);
      const recData = getStudentLatestRecitations(st);
      const stAtt = attendance.filter(a => a.studentId === st.id);
      const pres = stAtt.filter(a => a.status === 'حاضر').length;
      const abs = stAtt.filter(a => a.status === 'غائب').length;
      const attPct = stAtt.length > 0 ? Math.round((pres / stAtt.length) * 100) : 100;
      const pagesInfo = calculateStudentCompletedPages(st, evaluations);
      const latestEval = evaluations.find(e => e.studentId === st.id);
      const evalScore = latestEval ? (Object.values(latestEval.criteriaValues || {})[0] || 'متقن') : 'منتظم';

      msg += `⭐ *الطالب (${idx + 1}): ${st.name}*\n`;
      msg += `📖 الحلقة: ${resolveStudentHalaqahName(st)}\n`;

      if (customFields.includeMemorization) {
        msg += `• الحفظ الجديد: ${recData.latestNew}\n`;
        msg += `• المراجعة والتثبيت: ${recData.latestReview}\n`;
      }
      if (customFields.includePagesAndVerses) {
        msg += `• إجمالي الأوجه المنجزة: ${pagesInfo.totalPagesCount} وجه | النقاط: ${st.points || 0} نقطة\n`;
      }
      if (customFields.includeAttendance) {
        msg += `• نسبة المواظبة: ${attPct}% (حاضر: ${pres} ، غائب: ${abs})\n`;
      }
      if (customFields.includeEvaluations) {
        msg += `• مستوى التقييم والإتقان: ${evalScore}\n`;
      }
      if (customFields.includeTeacherNotes && (latestEval?.recitationDetails?.teacherNotes || st.notes)) {
        msg += `• توجيهات المعلم: ${latestEval?.recitationDetails?.teacherNotes || st.notes}\n`;
      }
      if (customFields.includeParentPhone && parentPhone) {
        msg += `• هاتف ولي الأمر: ${parentPhone}\n`;
      }
      msg += `\n`;
    });

    msg += `------------------------------------\n`;
    msg += `✅ *معتمد إلكترونياً* من إدارة ${complex}\n`;
    msg += `﴿ وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا ﴾`;

    setGeneratedReportText(msg);
    setTextMessageStudent(std || (targetList.length === 1 ? targetList[0] : null));
    setIsTextMessageModalOpen(true);
    setTextMessageCopied(false);
  };

  // Open custom builder print
  const handlePrintCustomReport = () => {
    let resolvedIds: string[] = [];
    if (customReportTargetMode === 'all') {
      resolvedIds = students.map(s => s.id);
    } else if (customReportTargetMode === 'single') {
      resolvedIds = customSingleStudentId ? [customSingleStudentId] : (students[0] ? [students[0].id] : []);
    } else {
      resolvedIds = customSelectedStudentIds.length > 0 ? customSelectedStudentIds : students.map(s => s.id);
    }

    setTargetStudentIdsForPrint(resolvedIds);
    if (customReportTargetMode === 'single' && resolvedIds[0]) {
      const single = students.find(s => s.id === resolvedIds[0]);
      setStudentForPrint(single);
      setPrintDocumentType('individual');
    } else {
      setPrintDocumentType('custom');
    }
    setIsCustomReportModalOpen(false);
  };

  // Filtered students for roster
  const filteredRosterStudents = useMemo(() => {
    if (!studentSearchQuery.trim()) return students;
    const q = studentSearchQuery.trim().toLowerCase();
    return students.filter(s =>
      s.name.toLowerCase().includes(q) ||
      (s.currentSurahName && s.currentSurahName.toLowerCase().includes(q)) ||
      getStudentParentPhone(s).includes(q)
    );
  }, [students, studentSearchQuery]);

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER & ACTION BAR                                               */}
      {/* ========================================================================= */}
      <div
        className="rounded-[32px] border-2 border-b-4 p-6 shadow-xl backdrop-blur-md flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all"
        style={{
          backgroundColor: themePrimary,
          borderColor: lightTheme.accentSoftBorder,
          borderBottomColor: themeAccentShadow
        }}
      >
        <div>
          <h2 className="text-xl font-black font-heading flex items-center gap-2" style={{ color: themeText }}>
            <BarChart3 className="w-5 h-5" style={{ color: themeAccent }} />
            <span>التقارير الإحصائية والرسوم التوضيحية للحلقة القرآنية</span>
          </h2>
          <p className="text-xs mt-1 font-bold" style={{ color: themeSubtext }}>
            الرسوم البيانية المباشرة، سجلات الطلاب الفردية الشاملة، وأداة استخراج تقارير PDF الفاخرة المخصصة
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Save Periodic Report to Library (Google Drive) */}
          {onSaveLibraryDoc && (
            <button
              type="button"
              disabled={isSavingReportToLibrary}
              onClick={handleSavePeriodicReportToLibrary}
              className="px-4 py-2.5 rounded-2xl border-2 border-b-4 text-xs font-black flex items-center gap-2 shadow-md transition-all cursor-pointer active:translate-y-[2px] hover:brightness-95 disabled:opacity-60"
              style={{
                backgroundColor: lightTheme.accentSoft,
                borderColor: lightTheme.accentSoftBorder,
                borderBottomColor: themeAccentShadow,
                color: lightTheme.accentInk
              }}
            >
              {isSavingReportToLibrary ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <BookmarkCheck className="w-4 h-4" />
              )}
              <span>{isSavingReportToLibrary ? 'جاري الحفظ...' : 'حفظ في المكتبة'}</span>
            </button>
          )}

          {/* Stamp Management Button */}
          <button
            type="button"
            onClick={() => {
              setStampError(null);
              setIsStampModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-2xl border-2 border-b-4 text-xs font-black flex items-center gap-2 shadow-md transition-all cursor-pointer active:translate-y-0.5 hover:brightness-95"
            style={{
              backgroundColor: isStampEnabled ? lightTheme.accentSoft : themeSecondary,
              borderColor: isStampEnabled ? themeAccent : themeBorder,
              borderBottomColor: isStampEnabled ? themeAccentShadow : themeBorderBottom,
              color: isStampEnabled ? lightTheme.accentInk : themeText
            }}
            title="إعدادات ختم المجمع في التقارير والشهادات"
          >
            <Stamp className="w-4 h-4" style={{ color: isStampEnabled ? themeAccent : themeSubtext }} />
            <span>الختم</span>
            <span
              className="px-2 py-0.5 rounded-full text-[10px] font-black border"
              style={
                isStampEnabled
                  ? {
                      backgroundColor: themeAccent,
                      color: themeContrastText,
                      borderColor: themeAccent
                    }
                  : {
                      backgroundColor: themeCard,
                      color: themeSubtext,
                      borderColor: themeBorder
                    }
              }
            >
              {isStampEnabled ? 'مفعّل' : 'مقفول'}
            </span>
          </button>

          {/* Custom Report Builder Button with Duolingo 3D styling */}
          <button
            type="button"
            onClick={() => {
              setCustomSelectedStudentIds(students.map(s => s.id));
              setIsCustomReportModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-2xl border-2 border-b-4 text-xs font-black flex items-center gap-2 shadow-lg transition-all cursor-pointer active:translate-y-0.5 hover:brightness-110"
            style={{
              backgroundColor: themeAccent,
              borderColor: themeAccent,
              borderBottomColor: themeAccentShadow,
              color: themeContrastText
            }}
          >
            <Printer className="w-4 h-4" />
            <span>أداة استخراج تقارير PDF مخصصة</span>
          </button>

          {/* Schedule Settings: Work Days */}
          <div
            className="flex items-center gap-1.5 border-2 px-3 py-1.5 rounded-2xl text-xs"
            style={{
              backgroundColor: themeSecondary,
              borderColor: themeBorder
            }}
          >
            <span className="font-bold text-[11px]" style={{ color: themeSubtext }}>أيام الحلقة:</span>
            <button
              type="button"
              onClick={() => handleSaveWorkDays(4)}
              className="px-2.5 py-1 rounded-xl text-xs font-black transition-all cursor-pointer border"
              style={
                workDays === 4
                  ? {
                      backgroundColor: themeAccent,
                      color: themeContrastText,
                      borderColor: themeAccent
                    }
                  : {
                      backgroundColor: 'transparent',
                      color: themeSubtext,
                      borderColor: 'transparent'
                    }
              }
            >
              4 أيام
            </button>
            <button
              type="button"
              onClick={() => handleSaveWorkDays(5)}
              className="px-2.5 py-1 rounded-xl text-xs font-black transition-all cursor-pointer border"
              style={
                workDays === 5
                  ? {
                      backgroundColor: themeAccent,
                      color: themeContrastText,
                      borderColor: themeAccent
                    }
                  : {
                      backgroundColor: 'transparent',
                      color: themeSubtext,
                      borderColor: 'transparent'
                    }
              }
            >
              5 أيام
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. INTERACTIVE CHARTS & VISUAL ANALYTICS VIEW                             */}
      {/* ========================================================================= */}
      <ReportsChartsView
        students={students}
        evaluations={evaluations}
        attendance={attendance}
        settings={settings}
        activeComplex={activeComplex}
      />

      {/* ========================================================================= */}
      {/* 3. STUDENT ROSTER CARDS (Click any student for full record & PDF export)  */}
      {/* ========================================================================= */}
      <div
        className="border-2 border-b-4 rounded-[32px] p-6 shadow-xl space-y-4 transition-all"
        style={{
          backgroundColor: themeCard,
          borderColor: themeBorder,
          borderBottomColor: themeBorderBottom
        }}
      >
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b"
          style={{ borderColor: themeBorder }}
        >
          <div>
            <h3 className="text-base font-black font-heading flex items-center gap-2" style={{ color: themeText }}>
              <User className="w-5 h-5" style={{ color: themeAccent }} />
              <span>قائمة طلاب الحلقة (اضغط على أي طالب لفتح سجله كاملاً واستخراج تقريره)</span>
            </h3>
            <p className="text-xs font-bold mt-0.5" style={{ color: themeSubtext }}>
              يعرض عدد الآيات التي سمعها الطالب، الأوجه المحفوظة، تقييماته، حضوره وغيابه، مع إمكانية طباعة تقرير فردي فاخر
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={studentSearchQuery}
              onChange={e => setStudentSearchQuery(e.target.value)}
              placeholder="بحث بالاسم أو السورة..."
              className="border-2 rounded-xl py-1.5 px-3 text-xs outline-none w-48 font-bold"
              style={{
                backgroundColor: lightTheme.inputBg,
                borderColor: themeBorder,
                color: themeText
              }}
            />
            <span
              className="text-xs font-black px-3 py-1.5 rounded-xl border-2 tabular-nums"
              style={{
                backgroundColor: lightTheme.accentSoft,
                color: lightTheme.accentInk,
                borderColor: lightTheme.accentSoftBorder
              }}
            >
              {filteredRosterStudents.length} طالب
            </span>
          </div>
        </div>

        {/* Student Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredRosterStudents.map(student => {
            const stdEvals = evaluations
              .filter(e => e.studentId === student.id)
              .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

            const stdAtt = attendance.filter(a => a.studentId === student.id);
            const presents = stdAtt.filter(a => a.status === 'حاضر').length;
            const totalRecorded = stdAtt.length;
            const attRate = totalRecorded > 0 ? Math.round((presents / totalRecorded) * 100) : 100;

            const versesHeard = student.listenedAyahsCount || (student.currentAyah || 1) * 3 + stdEvals.length * 10;
            const studentPagesInfo = calculateStudentCompletedPages(student, evaluations);
            const pagesCount = studentPagesInfo.totalPagesCount;

            const latestEval = stdEvals[0];
            const evalSummary = latestEval ? Object.values(latestEval.criteriaValues || {})[0] || 'ممتاز' : '—';

            return (
              <div
                key={student.id}
                onClick={() => setDetailedStudent(student)}
                className="border-2 border-b-4 rounded-2xl p-4 transition-all duration-200 cursor-pointer shadow-sm hover:shadow-lg space-y-3 group active:translate-y-[1px]"
                style={{
                  backgroundColor: themeSecondary,
                  borderColor: themeBorder,
                  borderBottomColor: themeBorderBottom
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl border-2 border-b-2 font-black flex items-center justify-center text-sm shrink-0"
                      style={{
                        backgroundColor: lightTheme.accentSoft,
                        borderColor: lightTheme.accentSoftBorder,
                        color: lightTheme.accentInk
                      }}
                    >
                      {student.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-black truncate" style={{ color: themeText }}>
                        {student.name}
                      </h4>
                      <span className="text-[11px] font-bold block" style={{ color: themeSubtext }}>
                        المستوى: {student.level}
                      </span>
                    </div>
                  </div>

                  <span
                    className="text-[10px] px-2.5 py-0.5 rounded-full font-black border shrink-0"
                    style={{
                      backgroundColor: lightTheme.accentSoft,
                      color: lightTheme.accentInk,
                      borderColor: lightTheme.accentSoftBorder
                    }}
                  >
                    {student.currentSurahName || 'النبأ'} ({student.currentAyah || 1})
                  </span>
                </div>

                {/* Metrics Badges */}
                <div
                  className="grid grid-cols-3 gap-2 text-center text-[11px] pt-2 border-t"
                  style={{ borderColor: themeBorder }}
                >
                  <div className="p-2 rounded-xl border" style={{ backgroundColor: themeCard, borderColor: themeBorder }}>
                    <span className="block text-[10px] font-bold" style={{ color: themeSubtext }}>الآيات المسموعة</span>
                    <strong className="font-mono tabular-nums text-xs font-black" style={{ color: lightTheme.accentInk }}>{versesHeard}</strong>
                  </div>
                  <div className="p-2 rounded-xl border" style={{ backgroundColor: themeCard, borderColor: themeBorder }}>
                    <span className="block text-[10px] font-bold" style={{ color: themeSubtext }}>الأوجه المحفوظة</span>
                    <strong className="font-mono tabular-nums text-xs font-black" style={{ color: themeText }}>{pagesCount} وجه</strong>
                  </div>
                  <div className="p-2 rounded-xl border" style={{ backgroundColor: themeCard, borderColor: themeBorder }}>
                    <span className="block text-[10px] font-bold" style={{ color: themeSubtext }}>نسبة الحضور</span>
                    <strong className={`font-mono tabular-nums text-xs font-black ${lightTheme.isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>{attRate}%</strong>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] pt-1 font-bold" style={{ color: themeSubtext }}>
                  <span>آخر تقييم: <strong style={{ color: themeText }}>{evalSummary}</strong></span>
                  <span className="font-black group-hover:underline flex items-center gap-1" style={{ color: lightTheme.accentInk }}>
                    <span>فتح السجل الكامل</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: COMPREHENSIVE SINGLE STUDENT PROFILE MODAL                       */}
      {/* ========================================================================= */}
      {detailedStudent && (() => {
        const student = detailedStudent;
        const studentEvals = evaluations
          .filter(e => e.studentId === student.id)
          .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

        const studentAtt = attendance.filter(a => a.studentId === student.id);
        const presents = studentAtt.filter(a => a.status === 'حاضر').length;
        const absents = studentAtt.filter(a => a.status === 'غائب').length;
        const totalDays = studentAtt.length;
        const attRate = totalDays > 0 ? Math.round((presents / totalDays) * 100) : 100;

        const versesHeard = student.listenedAyahsCount || (student.currentAyah || 1) * 3 + studentEvals.length * 10;
        const studentPagesInfo = calculateStudentCompletedPages(student, evaluations);
        const newPages = studentPagesInfo.newPagesCount;
        const revPages = studentPagesInfo.reviewPagesCount;
        const totalPages = studentPagesInfo.totalPagesCount;

        return (
          <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
            <div
              className="relative w-full max-w-3xl border-2 border-b-4 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] my-auto overflow-hidden animate-fadeIn text-right"
              style={{
                backgroundColor: themeCard,
                borderColor: lightTheme.accentSoftBorder,
                borderBottomColor: themeAccentShadow
              }}
            >
              {/* Header */}
              <div
                className="flex items-center justify-between p-5 border-b shrink-0 flex-wrap gap-3"
                style={{
                  backgroundColor: themePrimary,
                  borderColor: themeBorder
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-12 h-12 rounded-2xl border-2 border-b-4 font-black text-lg flex items-center justify-center shadow-md shrink-0"
                    style={{
                      backgroundColor: themeAccent,
                      borderColor: themeAccent,
                      borderBottomColor: themeAccentShadow,
                      color: themeContrastText
                    }}
                  >
                    {(student.name || 'ط').trim().charAt(0) || 'ط'}
                  </div>
                  <div>
                    <h3 className="text-lg font-black font-heading" style={{ color: themeText }}>
                      السجل القرآني الشامل: {student.name || 'طالب'}
                    </h3>
                    <p className="text-xs font-bold" style={{ color: themeSubtext }}>
                      المستوى: {student.level} • هاتف ولي الأمر: {getStudentParentPhone(student) || 'غير مسجل'} • الحلقة: {resolveStudentHalaqahName(student)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleGenerateTextMessage(student)}
                    className="px-3 py-2 rounded-xl border-2 border-b-4 text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer transition-all hover:brightness-95"
                    style={{
                      backgroundColor: lightTheme.accentSoft,
                      borderColor: lightTheme.accentSoftBorder,
                      borderBottomColor: themeAccentShadow,
                      color: lightTheme.accentInk
                    }}
                    title="استخراج تقرير الطالب كرسالة نصية منسقة للواتساب"
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>رسالة التقرير</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handlePrintSingleStudent(student);
                    }}
                    className="px-3.5 py-2 rounded-xl border-2 border-b-4 text-xs font-black flex items-center gap-1.5 shadow-md cursor-pointer transition-all hover:brightness-110"
                    style={{
                      backgroundColor: themeAccent,
                      borderColor: themeAccent,
                      borderBottomColor: themeAccentShadow,
                      color: themeContrastText
                    }}
                  >
                    <Printer className="w-4 h-4" />
                    <span>استخراج PDF فاخر</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDetailedStudent(null)}
                    className="p-2 rounded-xl cursor-pointer transition-colors"
                    style={{ backgroundColor: lightTheme.inputBg, color: themeSubtext }}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="p-5 overflow-y-auto flex-1 space-y-5">
                {/* 4 KPI Big Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="p-3.5 rounded-2xl border-2" style={{ backgroundColor: themeSecondary, borderColor: themeBorder }}>
                    <span className="text-[11px] font-bold block" style={{ color: themeSubtext }}>الآيات التي سمعها</span>
                    <strong className="text-xl font-black font-mono tabular-nums" style={{ color: lightTheme.accentInk }}>{versesHeard}</strong>
                    <span className="text-[10px] font-bold block" style={{ color: themeSubtext }}>آية مسجلة</span>
                  </div>

                  <div className="p-3.5 rounded-2xl border-2" style={{ backgroundColor: themeSecondary, borderColor: themeBorder }}>
                    <span className="text-[11px] font-bold block" style={{ color: themeSubtext }}>الأوجه المحفوظة</span>
                    <strong className="text-xl font-black font-mono tabular-nums" style={{ color: themeText }}>{totalPages}</strong>
                    <span className="text-[10px] font-bold block" style={{ color: themeSubtext }}>({newPages} جديد • {revPages} مراجعة)</span>
                  </div>

                  <div className="p-3.5 rounded-2xl border-2" style={{ backgroundColor: themeSecondary, borderColor: themeBorder }}>
                    <span className="text-[11px] font-bold block" style={{ color: themeSubtext }}>نسبة الحضور</span>
                    <strong className={`text-xl font-black font-mono tabular-nums ${lightTheme.isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>{attRate}%</strong>
                    <span className="text-[10px] font-bold block" style={{ color: themeSubtext }}>({presents} حاضر • {absents} غائب)</span>
                  </div>

                  <div
                    className="p-3.5 rounded-2xl border-2"
                    style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accentSoftBorder }}
                  >
                    <span className="text-[11px] font-bold block" style={{ color: lightTheme.accentInk }}>إجمالي النقاط</span>
                    <strong className="text-xl font-black font-mono tabular-nums" style={{ color: lightTheme.accentInk }}>{student.points || 0}</strong>
                    <span className="text-[10px] font-bold block" style={{ color: themeSubtext }}>نقطة تميز</span>
                  </div>
                </div>

                {/* Recitation Current Position */}
                <div className="p-4 rounded-2xl border-2 space-y-2" style={{ backgroundColor: themeSecondary, borderColor: themeBorder }}>
                  <span className="text-xs font-black block" style={{ color: lightTheme.accentInk }}>الموضع الحالي في التسميع:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="font-bold" style={{ color: themeSubtext }}>السورة والآية:</span>
                      <strong className="block mt-0.5 font-black" style={{ color: themeText }}>سورة {student.currentSurahName || 'النبأ'} (آية {student.currentAyah || 1})</strong>
                    </div>
                    <div>
                      <span className="font-bold" style={{ color: themeSubtext }}>المقرر اليومي للحفظ:</span>
                      <strong className="block mt-0.5 font-black" style={{ color: themeText }}>{student.dailyNewTarget || 'محدد من المعلم'}</strong>
                    </div>
                  </div>
                </div>

                {/* Full Evaluations History Table */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-black flex items-center gap-1.5" style={{ color: themeText }}>
                    <BookOpen className="w-4 h-4" style={{ color: themeAccent }} />
                    <span>سجل التسميع والتقييمات المسجلة للطالب ({studentEvals.length}):</span>
                  </h4>

                  {studentEvals.length === 0 ? (
                    <div
                      className="p-6 text-center text-xs font-bold rounded-2xl border-2"
                      style={{ backgroundColor: themeSecondary, borderColor: themeBorder, color: themeSubtext }}
                    >
                      لا توجد جلسات تقييم مسجلة بعد لهذا الطالب.
                    </div>
                  ) : (
                    <div className="border-2 rounded-2xl overflow-hidden" style={{ backgroundColor: themeCard, borderColor: themeBorder }}>
                      <table className="w-full text-right text-xs">
                        <thead>
                          <tr
                            className="text-[11px] font-black border-b-2"
                            style={{ backgroundColor: themeSecondary, borderColor: themeBorder, color: lightTheme.accentInk }}
                          >
                            <th className="p-2.5 w-24">التاريخ</th>
                            <th className="p-2.5">الحفظ الجديد</th>
                            <th className="p-2.5">المراجعة</th>
                            <th className="p-2.5 w-20 text-center">التقييم</th>
                            <th className="p-2.5">توجيه المعلم</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y" style={{ borderColor: themeBorder, color: themeText }}>
                          {studentEvals.map(ev => {
                            const newRec = ev.recitationDetails?.todayNewItem
                              ? `سورة ${getSurahInfo(ev.recitationDetails.todayNewItem.surahNumber).name} (${ev.recitationDetails.todayNewItem.fromAyah || 1}-${ev.recitationDetails.todayNewItem.toAyah || 1})`
                              : ev.recitationDetails?.newMemorizationAchieved || '—';

                            const revRec = ev.recitationDetails?.todayReviewItems && ev.recitationDetails.todayReviewItems.length > 0
                              ? ev.recitationDetails.todayReviewItems.map(item => {
                                  const s1 = getSurahInfo(item.surahNumber || 78);
                                  const s2 = item.toSurahNumber ? getSurahInfo(item.toSurahNumber) : s1;
                                  const typePrefix = item.type ? `[${item.type}] ` : '';
                                  if (item.toSurahNumber && item.toSurahNumber !== item.surahNumber) {
                                    return `${typePrefix}من سورة ${s1.name} (آية ${item.fromAyah || 1}) إلى سورة ${s2.name} (آية ${item.toAyah || 1})`;
                                  }
                                  return `${typePrefix}سورة ${s1.name} (${item.fromAyah || 1}-${item.toAyah || 1})`;
                                }).join(' • ')
                              : ev.recitationDetails?.reviewAchieved || '—';

                            const scoreVal = Object.values(ev.criteriaValues || {})[0] || 'متقن';

                            return (
                              <tr key={ev.id} className={lightTheme.isDark ? 'hover:bg-white/5' : 'hover:bg-black/[0.02]'}>
                                <td className="p-2.5 font-mono text-[11px] font-bold" style={{ color: lightTheme.accentInk }}>{ev.date}</td>
                                <td className="p-2.5 font-black" style={{ color: themeText }}>{newRec}</td>
                                <td className="p-2.5 font-bold" style={{ color: themeSubtext }}>{revRec}</td>
                                <td className="p-2.5 text-center">
                                  <span
                                    className={`px-2 py-0.5 rounded-full font-black text-[10px] border bg-emerald-500/15 border-emerald-500/30 ${
                                      lightTheme.isDark ? 'text-emerald-300' : 'text-emerald-700'
                                    }`}
                                  >
                                    {scoreVal}
                                  </span>
                                </td>
                                <td className="p-2.5 text-[11px] font-bold" style={{ color: themeSubtext }}>
                                  {ev.recitationDetails?.teacherNotes || 'أداء طيب ومتقن.'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Attendance & Absence Log */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-black flex items-center gap-1.5" style={{ color: themeText }}>
                    <Calendar className="w-4 h-4" style={{ color: themeAccent }} />
                    <span>سجل الحضور والغياب والمواظبة ({studentAtt.length} يوم مسجل):</span>
                  </h4>

                  {studentAtt.length === 0 ? (
                    <div
                      className="p-4 text-center text-xs font-bold rounded-2xl border-2"
                      style={{ backgroundColor: themeSecondary, borderColor: themeBorder, color: themeSubtext }}
                    >
                      لا توجد سجلات حضور مسجلة للطالب.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      {studentAtt.slice(0, 16).map(att => (
                        <div
                          key={att.id}
                          className="p-2 rounded-xl border flex items-center justify-between"
                          style={{ backgroundColor: themeSecondary, borderColor: themeBorder }}
                        >
                          <span className="font-mono text-[11px] font-bold" style={{ color: themeText }}>{att.date}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                              att.status === 'حاضر'
                                ? `bg-emerald-500/15 border-emerald-500/30 ${lightTheme.isDark ? 'text-emerald-300' : 'text-emerald-700'}`
                                : att.status === 'غائب'
                                ? `bg-rose-500/15 border-rose-500/30 ${lightTheme.isDark ? 'text-rose-300' : 'text-rose-700'}`
                                : `bg-amber-500/15 border-amber-500/30 ${lightTheme.isDark ? 'text-amber-300' : 'text-amber-700'}`
                            }`}
                          >
                            {att.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div
                className="p-4 border-t shrink-0 flex flex-wrap justify-between items-center gap-2"
                style={{ backgroundColor: themeSecondary, borderColor: themeBorder }}
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handlePrintSingleStudent(student)}
                    className="px-4 py-2.5 rounded-2xl border-2 border-b-4 font-black text-xs flex items-center gap-2 cursor-pointer shadow-md hover:brightness-110"
                    style={{
                      backgroundColor: themeAccent,
                      borderColor: themeAccent,
                      borderBottomColor: themeAccentShadow,
                      color: themeContrastText
                    }}
                  >
                    <Printer className="w-4 h-4" />
                    <span>طباعة تقرير PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleGenerateTextMessage(student);
                    }}
                    className="px-4 py-2.5 rounded-2xl border-2 border-b-4 font-black text-xs flex items-center gap-2 cursor-pointer shadow-sm hover:brightness-95"
                    style={{
                      backgroundColor: lightTheme.accentSoft,
                      borderColor: lightTheme.accentSoftBorder,
                      borderBottomColor: themeAccentShadow,
                      color: lightTheme.accentInk
                    }}
                  >
                    <MessageSquare className="w-4 h-4" />
                    <span>استخراج كرسالة واتساب منسقة</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setDetailedStudent(null)}
                  className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                  style={{ backgroundColor: themeCard, borderColor: themeBorder, color: themeText }}
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL 2: CUSTOM REPORT BUILDER MODAL (Choose students & fields to export) */}
      {/* ========================================================================= */}
      {isCustomReportModalOpen && (
        <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div
            className="relative w-full max-w-xl border-2 border-b-4 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] my-auto overflow-hidden animate-fadeIn text-right"
            style={{ backgroundColor: themeCard, borderColor: themeBorder, borderBottomColor: themeBorderBottom }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between p-5 border-b shrink-0"
              style={{ backgroundColor: themePrimary, borderColor: themeBorder }}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="w-10 h-10 rounded-2xl border flex items-center justify-center"
                  style={{
                    backgroundColor: lightTheme.accentSoft,
                    borderColor: lightTheme.accentSoftBorder,
                    color: lightTheme.accentInk
                  }}
                >
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black font-heading" style={{ color: themeText }}>
                    أداة استخراج التقارير القرآنية المخصصة (PDF)
                  </h3>
                  <p className="text-xs font-bold" style={{ color: themeSubtext }}>
                    حدد الطلاب والبيانات التي ترغب باستخراجها في تقرير فاخر بالثيم المعتمد
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCustomReportModalOpen(false)}
                className="p-1.5 rounded-xl cursor-pointer transition-colors hover:opacity-80"
                style={{ backgroundColor: themeSecondary, color: themeSubtext }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content Form */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {/* 1. Target Students Mode */}
              <div className="space-y-2">
                <label className="block text-xs font-black" style={{ color: lightTheme.accentInk }}>
                  1. تحديد الطلاب المستهدفين بالتقرير:
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomReportTargetMode('all');
                      setCustomSelectedStudentIds(students.map(s => s.id));
                    }}
                    className="p-2.5 rounded-2xl text-xs font-black border-2 transition-all cursor-pointer"
                    style={
                      customReportTargetMode === 'all'
                        ? {
                            backgroundColor: themeAccent,
                            borderColor: themeAccent,
                            color: themeContrastText
                          }
                        : {
                            backgroundColor: themeSecondary,
                            borderColor: themeBorder,
                            color: themeText
                          }
                    }
                  >
                    جميع الطلاب ({students.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setCustomReportTargetMode('multiple')}
                    className="p-2.5 rounded-2xl text-xs font-black border-2 transition-all cursor-pointer"
                    style={
                      customReportTargetMode === 'multiple'
                        ? {
                            backgroundColor: themeAccent,
                            borderColor: themeAccent,
                            color: themeContrastText
                          }
                        : {
                            backgroundColor: themeSecondary,
                            borderColor: themeBorder,
                            color: themeText
                          }
                    }
                  >
                    تحديد طلاب معينين ({customSelectedStudentIds.length})
                  </button>

                  <button
                    type="button"
                    onClick={() => setCustomReportTargetMode('single')}
                    className="p-2.5 rounded-2xl text-xs font-black border-2 transition-all cursor-pointer"
                    style={
                      customReportTargetMode === 'single'
                        ? {
                            backgroundColor: themeAccent,
                            borderColor: themeAccent,
                            color: themeContrastText
                          }
                        : {
                            backgroundColor: themeSecondary,
                            borderColor: themeBorder,
                            color: themeText
                          }
                    }
                  >
                    طالب واحد فقط
                  </button>
                </div>
              </div>

              {/* Single Student Selector */}
              {customReportTargetMode === 'single' && (
                <div
                  className="p-3 rounded-2xl border space-y-1.5"
                  style={{ backgroundColor: themeSecondary, borderColor: themeBorder }}
                >
                  <label className="text-xs font-bold block" style={{ color: themeSubtext }}>اختر الطالب:</label>
                  <select
                    value={customSingleStudentId}
                    onChange={e => setCustomSingleStudentId(e.target.value)}
                    className="w-full border rounded-xl py-2 px-3 text-xs outline-none cursor-pointer font-bold"
                    style={{
                      backgroundColor: lightTheme.inputBg,
                      borderColor: themeBorder,
                      color: themeText
                    }}
                  >
                    {students.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.currentSurahName || 'النبأ'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Multi-student Checkboxes */}
              {customReportTargetMode === 'multiple' && (
                <div
                  className="p-3 rounded-2xl border space-y-2 max-h-48 overflow-y-auto"
                  style={{ backgroundColor: themeSecondary, borderColor: themeBorder }}
                >
                  <div
                    className="flex items-center justify-between pb-1.5 border-b text-xs"
                    style={{ borderColor: themeBorder }}
                  >
                    <span className="font-bold" style={{ color: themeSubtext }}>حدد الطلاب المطلوب إدراجهم:</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (customSelectedStudentIds.length === students.length) {
                          setCustomSelectedStudentIds([]);
                        } else {
                          setCustomSelectedStudentIds(students.map(s => s.id));
                        }
                      }}
                      className="font-black hover:underline cursor-pointer"
                      style={{ color: lightTheme.accentInk }}
                    >
                      {customSelectedStudentIds.length === students.length ? 'إلغاء التحديد' : 'تحديد الكل'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {students.map(std => {
                      const isChecked = customSelectedStudentIds.includes(std.id);
                      return (
                        <label
                          key={std.id}
                          className="p-2 rounded-xl border flex items-center gap-2 cursor-pointer transition-colors font-bold"
                          style={
                            isChecked
                              ? {
                                  backgroundColor: lightTheme.accentSoft,
                                  borderColor: lightTheme.accentSoftBorder,
                                  color: lightTheme.accentInk
                                }
                              : {
                                  backgroundColor: themeCard,
                                  borderColor: themeBorder,
                                  color: themeText
                                }
                          }
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={e => {
                              if (e.target.checked) {
                                setCustomSelectedStudentIds(prev => [...prev, std.id]);
                              } else {
                                setCustomSelectedStudentIds(prev => prev.filter(id => id !== std.id));
                              }
                            }}
                            style={{ accentColor: themeAccent }}
                            className="rounded cursor-pointer"
                          />
                          <span className="truncate">{std.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 2. Choose Fields to Include */}
              <div className="space-y-2">
                <label className="block text-xs font-black" style={{ color: lightTheme.accentInk }}>
                  2. حدد الأعمدة والبيانات التي ترغب باستخراجها:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <label
                    className="p-3 rounded-2xl border flex items-center gap-2.5 cursor-pointer transition-all hover:opacity-90"
                    style={{
                      backgroundColor: customFields.includeAttendance ? lightTheme.accentSoft : themeSecondary,
                      borderColor: customFields.includeAttendance ? lightTheme.accentSoftBorder : themeBorder
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={customFields.includeAttendance}
                      onChange={e => setCustomFields(f => ({ ...f, includeAttendance: e.target.checked }))}
                      style={{ accentColor: themeAccent }}
                      className="w-4 h-4 rounded cursor-pointer"
                    />
                    <div>
                      <span className="font-black block" style={{ color: themeText }}>سجل الحضور والغياب والمواظبة</span>
                      <span className="text-[10px] font-bold" style={{ color: themeSubtext }}>نسبة الحضور وأيام الالتزام</span>
                    </div>
                  </label>

                  <label
                    className="p-3 rounded-2xl border flex items-center gap-2.5 cursor-pointer transition-all hover:opacity-90"
                    style={{
                      backgroundColor: customFields.includeMemorization ? lightTheme.accentSoft : themeSecondary,
                      borderColor: customFields.includeMemorization ? lightTheme.accentSoftBorder : themeBorder
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={customFields.includeMemorization}
                      onChange={e => setCustomFields(f => ({ ...f, includeMemorization: e.target.checked }))}
                      style={{ accentColor: themeAccent }}
                      className="w-4 h-4 rounded cursor-pointer"
                    />
                    <div>
                      <span className="font-black block" style={{ color: themeText }}>أين وصلوا في الحفظ والمراجعة</span>
                      <span className="text-[10px] font-bold" style={{ color: themeSubtext }}>السورة والآية ومقرر المراجعة</span>
                    </div>
                  </label>

                  <label
                    className="p-3 rounded-2xl border flex items-center gap-2.5 cursor-pointer transition-all hover:opacity-90"
                    style={{
                      backgroundColor: customFields.includeEvaluations ? lightTheme.accentSoft : themeSecondary,
                      borderColor: customFields.includeEvaluations ? lightTheme.accentSoftBorder : themeBorder
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={customFields.includeEvaluations}
                      onChange={e => setCustomFields(f => ({ ...f, includeEvaluations: e.target.checked }))}
                      style={{ accentColor: themeAccent }}
                      className="w-4 h-4 rounded cursor-pointer"
                    />
                    <div>
                      <span className="font-black block" style={{ color: themeText }}>سجل التقييمات ومستويات الإتقان</span>
                      <span className="text-[10px] font-bold" style={{ color: themeSubtext }}>آخر التقييمات والدرجات المستحقة</span>
                    </div>
                  </label>

                  <label
                    className="p-3 rounded-2xl border flex items-center gap-2.5 cursor-pointer transition-all hover:opacity-90"
                    style={{
                      backgroundColor: customFields.includeParentPhone ? lightTheme.accentSoft : themeSecondary,
                      borderColor: customFields.includeParentPhone ? lightTheme.accentSoftBorder : themeBorder
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={customFields.includeParentPhone}
                      onChange={e => setCustomFields(f => ({ ...f, includeParentPhone: e.target.checked }))}
                      style={{ accentColor: themeAccent }}
                      className="w-4 h-4 rounded cursor-pointer"
                    />
                    <div>
                      <span className="font-black block" style={{ color: themeText }}>أرقام هواتف أولياء أمور الطلاب</span>
                      <span className="text-[10px] font-bold" style={{ color: themeSubtext }}>للتواصل والمتابعة المباشرة</span>
                    </div>
                  </label>

                  <label
                    className="p-3 rounded-2xl border flex items-center gap-2.5 cursor-pointer transition-all hover:opacity-90"
                    style={{
                      backgroundColor: customFields.includePagesAndVerses ? lightTheme.accentSoft : themeSecondary,
                      borderColor: customFields.includePagesAndVerses ? lightTheme.accentSoftBorder : themeBorder
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={customFields.includePagesAndVerses}
                      onChange={e => setCustomFields(f => ({ ...f, includePagesAndVerses: e.target.checked }))}
                      style={{ accentColor: themeAccent }}
                      className="w-4 h-4 rounded cursor-pointer"
                    />
                    <div>
                      <span className="font-black block" style={{ color: themeText }}>الأوجه والآيات المنجزة والنقاط</span>
                      <span className="text-[10px] font-bold" style={{ color: themeSubtext }}>إجمالي الأوجه المحفوظة ورصيد النقاط</span>
                    </div>
                  </label>

                  <label
                    className="p-3 rounded-2xl border flex items-center gap-2.5 cursor-pointer transition-all hover:opacity-90"
                    style={{
                      backgroundColor: customFields.includeTeacherNotes ? lightTheme.accentSoft : themeSecondary,
                      borderColor: customFields.includeTeacherNotes ? lightTheme.accentSoftBorder : themeBorder
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={customFields.includeTeacherNotes}
                      onChange={e => setCustomFields(f => ({ ...f, includeTeacherNotes: e.target.checked }))}
                      style={{ accentColor: themeAccent }}
                      className="w-4 h-4 rounded cursor-pointer"
                    />
                    <div>
                      <span className="font-black block" style={{ color: themeText }}>ملاحظات وتوجيهات المعلم</span>
                      <span className="text-[10px] font-bold" style={{ color: themeSubtext }}>توصيات المحفظ لولي الأمر</span>
                    </div>
                  </label>
                </div>
              </div>

              {/* 3. Timeframe */}
              <div
                className="p-3 rounded-2xl border flex items-center justify-between text-xs"
                style={{ backgroundColor: themeSecondary, borderColor: themeBorder }}
              >
                <span className="font-black" style={{ color: themeSubtext }}>فترة التقرير:</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCustomReportTimeframe('comprehensive')}
                    className="px-3 py-1 rounded-xl font-black cursor-pointer transition-all"
                    style={
                      customReportTimeframe === 'comprehensive'
                        ? { backgroundColor: themeAccent, color: themeContrastText }
                        : { color: themeSubtext }
                    }
                  >
                    السجل الشامل
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomReportTimeframe('monthly')}
                    className="px-3 py-1 rounded-xl font-black cursor-pointer transition-all"
                    style={
                      customReportTimeframe === 'monthly'
                        ? { backgroundColor: themeAccent, color: themeContrastText }
                        : { color: themeSubtext }
                    }
                  >
                    شهري
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomReportTimeframe('weekly')}
                    className="px-3 py-1 rounded-xl font-black cursor-pointer transition-all"
                    style={
                      customReportTimeframe === 'weekly'
                        ? { backgroundColor: themeAccent, color: themeContrastText }
                        : { color: themeSubtext }
                    }
                  >
                    أسبوعي
                  </button>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div
              className="p-4 border-t shrink-0 flex flex-wrap justify-between items-center gap-3"
              style={{ backgroundColor: themeSecondary, borderColor: themeBorder }}
            >
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handlePrintCustomReport}
                  className="px-5 py-2.5 rounded-2xl border-2 border-b-4 font-black text-xs sm:text-sm flex items-center gap-2 shadow-md cursor-pointer transition-all hover:brightness-110 active:translate-y-0.5"
                  style={{
                    backgroundColor: themeAccent,
                    borderColor: themeAccent,
                    borderBottomColor: themeAccentShadow,
                    color: themeContrastText
                  }}
                >
                  <Printer className="w-4 h-4" />
                  <span>استخراج PDF فاخر</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsCustomReportModalOpen(false);
                    handleGenerateTextMessage();
                  }}
                  className="px-4 py-2.5 rounded-2xl border-2 border-b-4 font-black text-xs sm:text-sm flex items-center gap-2 shadow-sm cursor-pointer transition-all hover:brightness-95 active:translate-y-0.5"
                  style={{
                    backgroundColor: lightTheme.accentSoft,
                    borderColor: lightTheme.accentSoftBorder,
                    borderBottomColor: themeAccentShadow,
                    color: lightTheme.accentInk
                  }}
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>استخراج كرسالة منسقة (واتساب)</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsCustomReportModalOpen(false)}
                className="px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer"
                style={{ backgroundColor: themeCard, borderColor: themeBorder, color: themeText }}
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: FORMATTED TEXT MESSAGE REPORT PREVIEW & SEND                    */}
      {/* ========================================================================= */}
      {isTextMessageModalOpen && (
        <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto">
          <div
            className="border-2 border-b-4 rounded-3xl w-full max-w-2xl flex flex-col shadow-2xl overflow-hidden text-right"
            style={{ backgroundColor: themeCard, borderColor: themeBorder, borderBottomColor: themeBorderBottom }}
          >
            {/* Header */}
            <div
              className="px-6 py-4 border-b flex items-center justify-between gap-4"
              style={{ backgroundColor: themePrimary, borderColor: themeBorder }}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="w-10 h-10 rounded-xl border flex items-center justify-center"
                  style={{
                    backgroundColor: lightTheme.accentSoft,
                    borderColor: lightTheme.accentSoftBorder,
                    color: lightTheme.accentInk
                  }}
                >
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black font-heading" style={{ color: themeText }}>
                    تقرير المتابعة كرسالة نصية منسقة
                  </h3>
                  <p className="text-[11px] font-bold" style={{ color: themeSubtext }}>
                    جاهزة للنسخ والمشاركة المباشرة عبر الواتساب مع أولياء الأمور
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsTextMessageModalOpen(false)}
                className="p-2 rounded-xl cursor-pointer transition-colors hover:opacity-80"
                style={{ backgroundColor: themeSecondary, color: themeSubtext }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Message Body */}
            <div className="p-6 space-y-4">
              <div
                className="border rounded-2xl p-4 max-h-96 overflow-y-auto font-mono text-xs sm:text-sm whitespace-pre-wrap leading-relaxed select-text"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: themeBorder,
                  color: themeText
                }}
                dir="rtl"
              >
                {generatedReportText}
              </div>

              {textMessageCopied && (
                <div
                  className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                    lightTheme.isDark
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  }`}
                >
                  <CheckCircle2 className={`w-4 h-4 shrink-0 ${lightTheme.isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                  <span>تم نسخ نص التقرير بالكامل للحافظة بنجاح! يمكنك الآن لصقه في أي محادثة.</span>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div
              className="p-4 border-t flex flex-wrap items-center justify-between gap-3"
              style={{ backgroundColor: themeSecondary, borderColor: themeBorder }}
            >
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(generatedReportText);
                    setTextMessageCopied(true);
                    setTimeout(() => setTextMessageCopied(false), 3000);
                  }}
                  className="px-4 py-2.5 rounded-xl border-2 border-b-4 font-black text-xs flex items-center gap-2 cursor-pointer transition-all hover:brightness-95"
                  style={{
                    backgroundColor: themeCard,
                    borderColor: lightTheme.accentSoftBorder,
                    borderBottomColor: themeAccentShadow,
                    color: themeText
                  }}
                >
                  <Copy className="w-4 h-4" style={{ color: lightTheme.accentInk }} />
                  <span>{textMessageCopied ? 'تم النسخ!' : 'نسخ الرسالة بالكامل'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {textMessageStudent ? (
                  <button
                    type="button"
                    onClick={() => {
                      const parentPhone = getStudentParentPhone(textMessageStudent);
                      const cleanPhone = parentPhone ? parentPhone.replace(/\D/g, '') : '';
                      if (cleanPhone) {
                        window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(generatedReportText)}`, '_blank');
                      } else {
                        window.open(`https://wa.me/?text=${encodeURIComponent(generatedReportText)}`, '_blank');
                      }
                    }}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 hover:brightness-110 text-white font-black text-xs flex items-center gap-2 shadow-md cursor-pointer transition-all"
                  >
                    <Send className="w-4 h-4" />
                    <span>إرسال عبر واتساب لولي الأمر</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      window.open(`https://wa.me/?text=${encodeURIComponent(generatedReportText)}`, '_blank');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 hover:brightness-110 text-white font-black text-xs flex items-center gap-2 shadow-md cursor-pointer transition-all"
                  >
                    <Send className="w-4 h-4" />
                    <span>مشاركة عبر واتساب</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: PRINTABLE QURANIC REPORT (PDF PREVIEW & PRINT)                   */}
      {/* ========================================================================= */}
      {printDocumentType && (
        <PrintableQuranicReport
          isOpen={true}
          onClose={() => {
            setPrintDocumentType(null);
            setStudentForPrint(undefined);
            setTargetStudentIdsForPrint([]);
          }}
          documentType={printDocumentType}
          students={students}
          halaqahs={halaqahs}
          selectedStudent={studentForPrint}
          selectedStudentIds={targetStudentIdsForPrint}
          customFields={customFields}
          attendance={attendance}
          evaluations={evaluations}
          settings={settings}
          teacherName={teacherName || settings.teacherName}
          reportType={customReportTimeframe}
          complex={activeComplex}
          getStudentLatestRecitations={getStudentLatestRecitations}
          onSaveDocument={onSaveLibraryDoc}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: STAMP MANAGEMENT MODAL (الختم الرسمي للمجمع)                    */}
      {/* ========================================================================= */}
      {isStampModalOpen && (
        <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 overflow-y-auto">
          <div
            className="border-2 border-b-4 rounded-3xl w-full max-w-md flex flex-col shadow-2xl overflow-hidden text-right animate-fadeIn"
            style={{ backgroundColor: themeCard, borderColor: themeBorder, borderBottomColor: themeBorderBottom }}
          >
            <div
              className="px-5 py-4 border-b flex items-center justify-between gap-3"
              style={{ backgroundColor: themePrimary, borderColor: themeBorder }}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="w-10 h-10 rounded-xl border flex items-center justify-center"
                  style={{
                    backgroundColor: lightTheme.accentSoft,
                    borderColor: lightTheme.accentSoftBorder,
                    color: lightTheme.accentInk
                  }}
                >
                  <Stamp className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black font-heading" style={{ color: themeText }}>
                    إعدادات الختم الرسمي للمجمع
                  </h3>
                  <p className="text-[11px] font-bold" style={{ color: themeSubtext }}>
                    يتحكم في ظهور الختم أسفل التقارير والشهادات
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsStampModalOpen(false)}
                className="p-2 rounded-xl cursor-pointer transition-colors hover:opacity-80"
                style={{ backgroundColor: themeSecondary, color: themeSubtext }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div
                className="p-4 rounded-2xl border-2 flex items-center gap-4"
                style={{ backgroundColor: themeSecondary, borderColor: themeBorder }}
              >
                <div
                  className="w-20 h-20 rounded-full border-2 border-dashed flex items-center justify-center overflow-hidden shrink-0"
                  style={{
                    backgroundColor: themeCard,
                    borderColor: isStampEnabled ? themeAccent : themeBorder
                  }}
                >
                  {isStampEnabled && effectiveStampUrl ? (
                    <img src={effectiveStampUrl} alt="ختم المجمع" className="w-full h-full object-contain" />
                  ) : (
                    <Stamp className="w-7 h-7 opacity-40" style={{ color: themeSubtext }} />
                  )}
                </div>

                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black" style={{ color: themeText }}>حالة الختم الحالية:</span>
                    <span
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-black border"
                      style={
                        isStampEnabled
                          ? {
                              backgroundColor: themeAccent,
                              color: themeContrastText,
                              borderColor: themeAccent
                            }
                          : {
                              backgroundColor: themeCard,
                              color: themeSubtext,
                              borderColor: themeBorder
                            }
                      }
                    >
                      {isStampEnabled ? 'مفعّل ويظهر' : 'مقفول'}
                    </span>
                  </div>
                  <p className="text-[11px] font-bold leading-relaxed" style={{ color: themeSubtext }}>
                    {isStampEnabled
                      ? 'الختم مفعّل الآن وسيظهر أسفل الشهادات والتقارير الرسمية للمجمع.'
                      : 'الختم مقفول تلقائياً؛ لن يظهر أي ختم في أسفل الشهادات أو التقارير إلا بعد رفع ختم وتفعيله.'}
                  </p>
                </div>
              </div>

              {stampError && (
                <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 text-xs font-bold">
                  {stampError}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5">
                <label
                  className={`flex-1 py-3 px-4 rounded-2xl border-2 border-b-4 font-black text-xs flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer hover:brightness-110 ${isSavingStamp ? 'opacity-60 pointer-events-none' : ''}`}
                  style={{
                    backgroundColor: themeAccent,
                    borderColor: themeAccent,
                    borderBottomColor: themeAccentShadow,
                    color: themeContrastText
                  }}
                >
                  {isSavingStamp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  <span>{isStampEnabled ? 'تغيير ورفع ختم جديد' : 'رفع وتفعيل ختم المجمع'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) await handleUploadStampFile(file);
                    }}
                  />
                </label>

                <button
                  type="button"
                  disabled={isSavingStamp || !isStampEnabled}
                  onClick={handleDisableStamp}
                  className="py-3 px-4 rounded-2xl border-2 border-b-4 font-black text-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed bg-rose-500/15 border-rose-500/40 border-b-rose-600 text-rose-600 hover:bg-rose-500/25"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>إلغاء الختم</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
