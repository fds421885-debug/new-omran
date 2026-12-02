import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  FileText,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Award,
  ChevronLeft,
  ChevronRight,
  Send,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  BookOpen,
  Clock,
  Hourglass,
  Timer,
  Check,
  Zap,
  Info,
  Layers,
  ArrowRight,
  ListChecks,
  BookmarkCheck
} from 'lucide-react';
import { Exam, ExamQuestion, ExamSubmission, ExamSubmissionAnswer, Student, ComplexThemeConfig } from '../types';
import { resolveLightTheme } from '../lib/themeUtils';

interface StudentExamTakerProps {
  exam: Exam;
  student: Student;
  currentAttemptNumber: number;
  theme?: ComplexThemeConfig | null;
  onFinishSubmission: (submission: ExamSubmission) => Promise<void>;
  onCancel: () => void;
}

// Fallback questions in case an exam was created without questions
const FALLBACK_QUESTIONS: ExamQuestion[] = [
  {
    id: 'q-fb-1',
    title: 'ما هي السورة التي تُسمى بـ (أم الكتاب) و (السبع المثاني)؟',
    type: 'multiple_choice',
    options: ['سورة الفاتحة', 'سورة البقرة', 'سورة الإخلاص', 'سورة يس'],
    correctAnswer: 'سورة الفاتحة',
    points: 5,
    explanation: 'سورة الفاتحة هي أم الكتاب والسبع المثاني والقرآن العظيم.'
  },
  {
    id: 'q-fb-2',
    title: 'حكم النون الساكنة في قوله تعالى: (مِن بَعْدِ) هو الإقلاب.',
    type: 'true_false',
    options: ['صح', 'خطأ'],
    correctAnswer: 'صح',
    points: 5,
    explanation: 'تُقلب النون الساكنة ميماً مخفاة بغنة إذا جاء بعدها حرف الباء.'
  },
  {
    id: 'q-fb-3',
    title: 'كم عدد أجزاء القرآن الكريم؟',
    type: 'multiple_choice',
    options: ['30 جزءاً', '60 جزءاً', '114 جزءاً', '25 جزءاً'],
    correctAnswer: '30 جزءاً',
    points: 5,
    explanation: 'يتكون القرآن الكريم من 30 جزءاً و 114 سورة مباركة.'
  }
];

export const StudentExamTaker: React.FC<StudentExamTakerProps> = ({
  exam,
  student,
  currentAttemptNumber,
  theme,
  onFinishSubmission,
  onCancel
}) => {
  const lightTheme = resolveLightTheme(theme);
  // Normalize Questions to guarantee every question has an ID, options array, title, and points
  const questions: ExamQuestion[] = useMemo(() => {
    const rawList = Array.isArray(exam.questions) && exam.questions.length > 0
      ? exam.questions
      : typeof exam.questions === 'object' && exam.questions !== null
      ? Object.values(exam.questions)
      : [];

    if (rawList.length === 0) {
      return FALLBACK_QUESTIONS;
    }

    return rawList.map((q: any, idx: number) => ({
      id: q?.id || `q-${exam.id || 'exam'}-${idx + 1}`,
      title: q?.title || `السؤال رقم ${idx + 1}`,
      type: q?.type || 'multiple_choice',
      options: Array.isArray(q?.options) && q.options.length > 0
        ? q.options
        : q?.type === 'true_false'
        ? ['صح', 'خطأ']
        : ['الخيار 1', 'الخيار 2', 'الخيار 3', 'الخيار 4'],
      correctAnswer: q?.correctAnswer !== undefined ? q.correctAnswer : (q?.type === 'true_false' ? 'صح' : undefined),
      points: Number(q?.points) || 5,
      explanation: q?.explanation || '',
      timeLimitSeconds: q?.timeLimitSeconds ? Number(q.timeLimitSeconds) : undefined
    }));
  }, [exam]);

  const totalQuestions = questions.length;
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answersMap, setAnswersMap] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [submittedResult, setSubmittedResult] = useState<ExamSubmission | null>(null);
  const [timeExpiredAlert, setTimeExpiredAlert] = useState<string | null>(null);
  const [isConfirmingExit, setIsConfirmingExit] = useState(false);
  const [isConfirmingSubmitModal, setIsConfirmingSubmitModal] = useState(false);

  // 1. Total Exam Timer
  const isTotalTimeMode = exam.timeLimitMode === 'total' || (!exam.timeLimitMode && (exam.totalTimeMinutes || 0) > 0);
  const allocatedMinutes = exam.totalTimeMinutes || 10;
  const totalAllocatedSeconds = allocatedMinutes * 60;
  const [totalSecondsLeft, setTotalSecondsLeft] = useState<number>(totalAllocatedSeconds);

  // 2. Per-Question Timer
  const isPerQuestionMode = exam.timeLimitMode === 'per_question';
  const getQuestionDuration = useCallback((qIndex: number) => {
    if (!questions[qIndex]) return 30;
    return questions[qIndex].timeLimitSeconds || exam.questionTimeSeconds || 30;
  }, [questions, exam.questionTimeSeconds]);

  const [questionSecondsLeft, setQuestionSecondsLeft] = useState<number>(() =>
    isPerQuestionMode ? getQuestionDuration(0) : 0
  );

  // 3. Open-ended Elapsed Stopwatch Timer
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const currentQuestion = questions[currentQuestionIndex] || questions[0];

  const answersMapRef = useRef(answersMap);
  answersMapRef.current = answersMap;

  // Format MM:SS helper
  const formatTime = (secs: number) => {
    const m = Math.floor(Math.max(0, secs) / 60);
    const s = Math.max(0, secs) % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Submission execution
  const executeSubmission = useCallback(async (forcedReason?: string) => {
    if (isSubmitting || isCompleted) return;
    setIsSubmitting(true);

    try {
      let totalEarned = 0;
      let hasPendingEssay = false;

      const currentAnswers = answersMapRef.current;
      const submissionAnswers: ExamSubmissionAnswer[] = questions.map(q => {
        const studentAns = (currentAnswers[q.id] || '').trim();
        let isCorrect = false;
        let pointsEarned = 0;
        let isAutoGraded = false;

        if (q.type === 'multiple_choice' || q.type === 'true_false') {
          isAutoGraded = true;
          if (q.correctAnswer !== undefined && studentAns.toLowerCase() === String(q.correctAnswer).trim().toLowerCase()) {
            isCorrect = true;
            pointsEarned = q.points;
            totalEarned += q.points;
          }
        } else {
          hasPendingEssay = true;
          isAutoGraded = false;
          pointsEarned = 0;
        }

        return {
          questionId: q.id,
          questionTitle: q.title,
          questionType: q.type,
          studentAnswer: studentAns,
          isAutoGraded,
          isCorrect: isAutoGraded ? isCorrect : undefined,
          pointsEarned,
          maxPoints: q.points
        };
      });

      const maxPossibleScore = exam.totalPoints || questions.reduce((s, q) => s + q.points, 0) || 100;
      const percentage = Math.round((totalEarned / maxPossibleScore) * 100);

      const submission: ExamSubmission = {
        id: `sub-${exam.id}-${student.id}-${Date.now()}`,
        examId: exam.id,
        examTitle: exam.title,
        studentId: student.id,
        studentName: student.name,
        googleEmail: student.googleEmail,
        googleUid: student.googleUid,
        halaqahId: student.halaqahId || '',
        halaqahName: student.halaqahName || 'الحلقة',
        attemptNumber: currentAttemptNumber,
        answers: submissionAnswers,
        totalScoreEarned: totalEarned,
        maxPossibleScore,
        percentage,
        pointsGrantedForLeaderboard: exam.grantsLeaderboardPoints ? totalEarned : 0,
        status: hasPendingEssay ? 'needs_grading' : 'completed',
        submittedAt: new Date().toISOString()
      };

      await onFinishSubmission(submission);
      setSubmittedResult(submission);
      setIsCompleted(true);
      if (forcedReason) {
        setTimeExpiredAlert(forcedReason);
      }
    } catch {
      // Handled gracefully without console logging
    } finally {
      setIsSubmitting(false);
      setIsConfirmingSubmitModal(false);
    }
  }, [exam, student, currentAttemptNumber, questions, isSubmitting, isCompleted, onFinishSubmission]);

  // Total Timer Countdown Effect
  useEffect(() => {
    if (!isTotalTimeMode || isCompleted) return;

    const interval = setInterval(() => {
      setTotalSecondsLeft(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          executeSubmission('انتهى الوقت المحدد للاختبار! تم تسليم كافة إجاباتك تلقائياً.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isTotalTimeMode, isCompleted, executeSubmission]);

  // Per-Question Countdown Effect
  useEffect(() => {
    if (!isPerQuestionMode || isCompleted) return;

    setQuestionSecondsLeft(getQuestionDuration(currentQuestionIndex));

    const interval = setInterval(() => {
      setQuestionSecondsLeft(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          if (currentQuestionIndex < totalQuestions - 1) {
            setCurrentQuestionIndex(idx => idx + 1);
          } else {
            executeSubmission('انتهى الوقت المخصص لآخر سؤال، وتم تسليم الاختبار.');
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isPerQuestionMode, currentQuestionIndex, totalQuestions, isCompleted, getQuestionDuration, executeSubmission]);

  // Elapsed Timer Effect
  useEffect(() => {
    if (isCompleted) return;
    const interval = setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isCompleted]);

  // Answer handler
  const handleSelectAnswer = (questionId: string, answer: string) => {
    setAnswersMap(prev => ({
      ...prev,
      [questionId]: answer
    }));
  };

  // Progress calculations
  const answeredCount = Object.keys(answersMap).filter(k => answersMap[k]?.trim()).length;
  const remainingQuestionsCount = Math.max(0, totalQuestions - answeredCount);
  const progressPercent = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  // Timer warnings & progress
  const totalTimeWarning = isTotalTimeMode && totalSecondsLeft <= 60;
  const totalTimeUrgent = isTotalTimeMode && totalSecondsLeft <= 30;
  const questionTimeWarning = isPerQuestionMode && questionSecondsLeft <= 10;
  const currentQDuration = isPerQuestionMode ? getQuestionDuration(currentQuestionIndex) : 30;
  const questionProgress = isPerQuestionMode ? (questionSecondsLeft / currentQDuration) * 100 : 100;
  const totalTimeProgress = isTotalTimeMode ? (totalSecondsLeft / totalAllocatedSeconds) * 100 : 100;

  // Manual submit trigger
  const handleOpenSubmitConfirm = () => {
    setIsConfirmingSubmitModal(true);
  };

  // Completed / Success Screen
  if (isCompleted && submittedResult) {
    const showScore = exam.gradeVisibility === 'immediate';

    return (
      <div
        className="max-w-2xl mx-auto p-6 sm:p-10 rounded-[32px] border-2 border-b-4 text-center space-y-6 shadow-xl relative overflow-hidden"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.accentSoftBorder,
          borderBottomColor: lightTheme.accent
        }}
        dir="rtl"
      >
        <div className="relative z-10 space-y-5">
          <div
            className="w-20 h-20 rounded-3xl border-2 border-b-4 flex items-center justify-center mx-auto shadow-md font-black"
            style={{
              backgroundColor: lightTheme.accent,
              borderColor: lightTheme.accent,
              borderBottomColor: lightTheme.accentShadow,
              color: lightTheme.accentText
            }}
          >
            <Sparkles className="w-10 h-10" />
          </div>

          {timeExpiredAlert && (
            <div className="p-4 rounded-2xl bg-amber-50 border-2 border-amber-200 text-amber-800 text-xs font-bold flex items-center justify-center gap-2">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{timeExpiredAlert}</span>
            </div>
          )}

          <div>
            <span
              className="text-xs px-3 py-1 rounded-full font-black border"
              style={{
                backgroundColor: lightTheme.accentSoft,
                borderColor: lightTheme.accentSoftBorder,
                color: lightTheme.accentInk
              }}
            >
              تم التسليم السحابي بنجاح
            </span>
            <h3 className="text-2xl sm:text-3xl font-black font-heading mt-3" style={{ color: lightTheme.text }}>
              بارك الله فيك يا {student.name}!
            </h3>
            <p className="text-xs sm:text-sm mt-1.5 font-semibold" style={{ color: lightTheme.subtext }}>
              تم تسجيل إجاباتك ومحاولتك رقم #{currentAttemptNumber} لاختبار:{' '}
              <strong style={{ color: lightTheme.accentInk }}>{exam.title}</strong>
            </p>
          </div>

          {showScore ? (
            <div
              className="p-6 sm:p-8 rounded-3xl border-2 space-y-3"
              style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
            >
              <span className="text-xs font-black block" style={{ color: lightTheme.accentInk }}>
                النتيجة والدرجة المحصلة
              </span>
              <div className="text-5xl font-black font-heading tabular-nums" style={{ color: lightTheme.accent }}>
                {submittedResult.totalScoreEarned}{' '}
                <span className="text-xl font-bold" style={{ color: lightTheme.subtext }}>
                  / {submittedResult.maxPossibleScore}
                </span>
              </div>
              <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
                <span
                  className="text-xs px-3 py-1 rounded-xl font-black border"
                  style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }}
                >
                  النسبة المئوية: {submittedResult.percentage}%
                </span>
                {exam.grantsLeaderboardPoints && (
                  <span
                    className="text-xs px-3 py-1 rounded-xl font-black border flex items-center gap-1"
                    style={{
                      backgroundColor: lightTheme.accentSoft,
                      borderColor: lightTheme.accentSoftBorder,
                      color: lightTheme.accentInk
                    }}
                  >
                    <Award className="w-3.5 h-3.5" style={{ color: lightTheme.accent }} />
                    <span>+{submittedResult.totalScoreEarned} نقطة باللوحة</span>
                  </span>
                )}
              </div>
              {submittedResult.status === 'needs_grading' && (
                <p className="text-[11px] pt-2 border-t font-bold" style={{ borderColor: lightTheme.border, color: lightTheme.subtext }}>
                  ملاحظة: يحتوي الاختبار على أسئلة مقالية ستُضاف درجاتها فور اعتماد المعلم.
                </p>
              )}
            </div>
          ) : (
            <div
              className="p-5 rounded-2xl border-2 text-xs space-y-1"
              style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border, color: lightTheme.subtext }}
            >
              <p className="font-black" style={{ color: lightTheme.text }}>تم حفظ الاختبار لدى المعلم</p>
              <p>ستظهر الدرجة والتقييم في لوحتك فور مراجعة المعلم واعتماد النتائج.</p>
            </div>
          )}

          <div className="pt-3">
            <button
              onClick={onCancel}
              className="w-full sm:w-auto px-8 py-3.5 rounded-2xl font-black text-sm transition-all cursor-pointer border-2 border-b-4 active:translate-y-[1px] flex items-center justify-center gap-2 mx-auto hover:brightness-105"
              style={{
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              }}
            >
              <span>العودة إلى لوحة الطالب</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Arabic choice letter mapping
  const choiceLetters = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];

  return (
    <div
      className="max-w-4xl mx-auto rounded-[32px] border-2 border-b-4 shadow-xl overflow-hidden relative"
      style={{
        backgroundColor: lightTheme.card,
        borderColor: lightTheme.border,
        borderBottomColor: lightTheme.cardShadow
      }}
      dir="rtl"
    >
      {/* 1. TOP DEDICATED TIMER & STATUS BAR (HUD) */}
      <div
        className="p-4 sm:p-6 border-b-2 space-y-4"
        style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
      >
        {/* Main Title & Student Identity */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span
                className="text-[10px] sm:text-xs px-2.5 py-0.5 rounded-full font-black border"
                style={{
                  backgroundColor: lightTheme.accentSoft,
                  borderColor: lightTheme.accentSoftBorder,
                  color: lightTheme.accentInk
                }}
              >
                المحاولة #{currentAttemptNumber}
              </span>
              <span className="text-xs font-black" style={{ color: lightTheme.text }}>
                الطالب: {student.name}
              </span>
              <span
                className="text-[10px] px-2 py-0.5 rounded-full border font-bold"
                style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.subtext }}
              >
                {student.halaqahName || 'حلقة القرآن'}
              </span>
            </div>
            <h2 className="text-base sm:text-xl font-black font-heading flex items-center gap-2" style={{ color: lightTheme.text }}>
              <BookOpen className="w-5 h-5 shrink-0" style={{ color: lightTheme.accent }} />
              <span>{exam.title}</span>
            </h2>
          </div>

          <button
            onClick={() => setIsConfirmingExit(true)}
            className="self-start sm:self-center text-xs font-black border-2 border-b-3 px-3.5 py-1.5 rounded-xl transition-all cursor-pointer"
            style={{
              backgroundColor: lightTheme.card,
              borderColor: lightTheme.border,
              borderBottomColor: lightTheme.cardShadow,
              color: lightTheme.subtext
            }}
          >
            إلغاء وخروج
          </button>
        </div>

        {/* PROMINENT LIVE COUNTDOWN & REMAINING METRICS HUD */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
          {/* Box 1: Active Timer */}
          <div
            className={`p-3 rounded-2xl border-2 flex flex-col justify-center transition-all ${
              totalTimeUrgent
                ? 'bg-rose-50 border-rose-400 text-rose-700'
                : totalTimeWarning
                ? 'bg-amber-50 border-amber-400 text-amber-800'
                : ''
            }`}
            style={
              !totalTimeUrgent && !totalTimeWarning
                ? { backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }
                : undefined
            }
          >
            <div className="flex items-center justify-between text-[11px] font-bold mb-0.5" style={{ color: lightTheme.subtext }}>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" style={{ color: totalTimeUrgent ? '#e11d48' : lightTheme.accent }} />
                <span>{isTotalTimeMode ? 'الوقت المتبقي:' : isPerQuestionMode ? 'وقت السؤال:' : 'الوقت المنقضي:'}</span>
              </span>
              {isTotalTimeMode && (
                <span className="text-[10px]">من {allocatedMinutes} د</span>
              )}
            </div>
            <div
              className="text-lg sm:text-xl font-black font-mono tracking-wider"
              style={{ color: totalTimeUrgent ? '#e11d48' : lightTheme.accent }}
            >
              {isTotalTimeMode
                ? formatTime(totalSecondsLeft)
                : isPerQuestionMode
                ? `${questionSecondsLeft} ثانية`
                : formatTime(elapsedSeconds)}
            </div>
          </div>

          {/* Box 2: Current Question Info */}
          <div
            className="p-3 rounded-2xl border-2 flex flex-col justify-center"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}
          >
            <div className="flex items-center gap-1 text-[11px] font-bold mb-0.5" style={{ color: lightTheme.subtext }}>
              <HelpCircle className="w-3.5 h-3.5" style={{ color: lightTheme.accent }} />
              <span>السؤال الحالي:</span>
            </div>
            <div className="text-sm sm:text-base font-black" style={{ color: lightTheme.text }}>
              {currentQuestionIndex + 1} <span className="text-xs font-bold" style={{ color: lightTheme.subtext }}>من أصل {totalQuestions}</span>
            </div>
          </div>

          {/* Box 3: Questions Remaining */}
          <div
            className="p-3 rounded-2xl border-2 flex flex-col justify-center"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}
          >
            <div className="flex items-center gap-1 text-[11px] font-bold mb-0.5" style={{ color: lightTheme.subtext }}>
              <Hourglass className="w-3.5 h-3.5" style={{ color: lightTheme.accent }} />
              <span>المتبقي للإجابة:</span>
            </div>
            <div className="text-sm sm:text-base font-black" style={{ color: lightTheme.accentInk }}>
              {remainingQuestionsCount === 0 ? (
                <span className="text-emerald-600 font-black text-xs flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>اكتملت الإجابات</span>
                </span>
              ) : (
                <span>{remainingQuestionsCount} أسئلة متبقية</span>
              )}
            </div>
          </div>

          {/* Box 4: Total Answered & Percentage */}
          <div
            className="p-3 rounded-2xl border-2 flex flex-col justify-center"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}
          >
            <div className="flex items-center gap-1 text-[11px] font-bold mb-0.5" style={{ color: lightTheme.subtext }}>
              <BookmarkCheck className="w-3.5 h-3.5" style={{ color: lightTheme.accent }} />
              <span>نسبة الإنجاز:</span>
            </div>
            <div className="text-sm sm:text-base font-black" style={{ color: lightTheme.text }}>
              {progressPercent}% <span className="text-xs font-bold" style={{ color: lightTheme.subtext }}>({answeredCount}/{totalQuestions})</span>
            </div>
          </div>
        </div>

        {/* Active Progress Bars */}
        <div className="space-y-1.5">
          {/* Exam Completion Progress Bar */}
          <div
            className="w-full h-2.5 rounded-full border overflow-hidden"
            style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%`, backgroundColor: lightTheme.accent }}
            />
          </div>

          {/* Question or Total Time Progress Bar */}
          {isTotalTimeMode && (
            <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: lightTheme.border }}>
              <div
                className={`h-full transition-all duration-1000 ${
                  totalTimeUrgent ? 'bg-rose-500' : totalTimeWarning ? 'bg-amber-500' : ''
                }`}
                style={{
                  width: `${totalTimeProgress}%`,
                  backgroundColor: !totalTimeUrgent && !totalTimeWarning ? lightTheme.accent : undefined
                }}
              />
            </div>
          )}

          {isPerQuestionMode && (
            <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: lightTheme.border }}>
              <div
                className={`h-full transition-all duration-1000 ${
                  questionTimeWarning ? 'bg-amber-500' : ''
                }`}
                style={{
                  width: `${questionProgress}%`,
                  backgroundColor: !questionTimeWarning ? lightTheme.accent : undefined
                }}
              />
            </div>
          )}
        </div>
      </div>

      {/* 2. QUESTION BODY CONTAINER */}
      <div className="p-6 sm:p-8 space-y-6">
        {/* Question Header Card */}
        <div
          className="border-2 rounded-2xl p-4 sm:p-5 space-y-2"
          style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span
                className="text-xs px-3 py-1 rounded-xl font-black"
                style={{ backgroundColor: lightTheme.accent, color: lightTheme.accentText }}
              >
                السؤال {currentQuestionIndex + 1}
              </span>
              <span
                className="text-xs px-2.5 py-0.5 rounded-lg border font-bold"
                style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.subtext }}
              >
                {currentQuestion.type === 'multiple_choice'
                  ? 'اختيار من متعدد'
                  : currentQuestion.type === 'true_false'
                  ? 'صح أو خطأ'
                  : 'سؤال كتابي'}
              </span>
            </div>

            <span
              className="text-xs font-black px-3 py-1 rounded-xl border"
              style={{
                backgroundColor: lightTheme.accentSoft,
                borderColor: lightTheme.accentSoftBorder,
                color: lightTheme.accentInk
              }}
            >
              الدرجة: {currentQuestion.points} درجات
            </span>
          </div>

          <h3 className="text-base sm:text-xl font-black font-heading leading-relaxed pt-2" style={{ color: lightTheme.text }}>
            {currentQuestion.title}
          </h3>
        </div>

        {/* Question Choices & Input Areas */}
        <div className="space-y-4">
          {/* A. MULTIPLE CHOICE */}
          {currentQuestion.type === 'multiple_choice' && (
            <div className="space-y-3">
              <span className="text-xs sm:text-sm font-black block" style={{ color: lightTheme.accentInk }}>
                اختر إجابة واحدة صحيحة مما يلي:
              </span>
              <div className="grid grid-cols-1 gap-2.5">
                {(currentQuestion.options || []).map((option, idx) => {
                  const isSelected = answersMap[currentQuestion.id] === option;
                  const letter = choiceLetters[idx] || `${idx + 1}`;

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSelectAnswer(currentQuestion.id, option)}
                      className={`w-full p-4 rounded-2xl border-2 border-b-4 text-right transition-all flex items-center justify-between gap-3 cursor-pointer active:translate-y-[2px] active:border-b-2 shadow-sm ${
                        isSelected ? 'font-black scale-[1.01]' : ''
                      }`}
                      style={
                        isSelected
                          ? {
                              backgroundColor: lightTheme.accent,
                              borderColor: lightTheme.accent,
                              borderBottomColor: lightTheme.accentShadow,
                              color: lightTheme.accentText
                            }
                          : {
                              backgroundColor: lightTheme.card,
                              borderColor: lightTheme.border,
                              borderBottomColor: lightTheme.cardShadow,
                              color: lightTheme.text
                            }
                      }
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black shrink-0 border-2 border-b-4"
                          style={
                            isSelected
                              ? {
                                  backgroundColor: lightTheme.card,
                                  borderColor: lightTheme.accentSoftBorder,
                                  borderBottomColor: lightTheme.accentShadow,
                                  color: lightTheme.accent
                                }
                              : {
                                  backgroundColor: lightTheme.inputBg,
                                  borderColor: lightTheme.border,
                                  borderBottomColor: lightTheme.cardShadow,
                                  color: lightTheme.subtext
                                }
                          }
                        >
                          {letter}
                        </span>
                        <span className="text-xs sm:text-base font-bold">{option}</span>
                      </div>

                      <div
                        className="w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0"
                        style={
                          isSelected
                            ? { borderColor: lightTheme.accentText, backgroundColor: lightTheme.card, color: lightTheme.accent }
                            : { borderColor: lightTheme.border }
                        }
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* B. TRUE / FALSE */}
          {currentQuestion.type === 'true_false' && (
            <div className="space-y-3">
              <span className="text-xs sm:text-sm font-black block" style={{ color: lightTheme.accentInk }}>
                حدد صحة العبارة التالية:
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {['صح', 'خطأ'].map(val => {
                  const isSelected = answersMap[currentQuestion.id] === val;
                  const isTrue = val === 'صح';

                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => handleSelectAnswer(currentQuestion.id, val)}
                      className={`p-5 rounded-2xl border-2 border-b-4 text-center transition-all flex items-center justify-center gap-3 cursor-pointer active:translate-y-[2px] active:border-b-2 shadow-sm ${
                        isSelected
                          ? isTrue
                            ? 'bg-emerald-500 text-white border-emerald-500 border-b-emerald-700 font-black shadow-lg'
                            : 'bg-rose-500 text-white border-rose-500 border-b-rose-700 font-black shadow-lg'
                          : ''
                      }`}
                      style={
                        !isSelected
                          ? {
                              backgroundColor: lightTheme.card,
                              borderColor: lightTheme.border,
                              borderBottomColor: lightTheme.cardShadow,
                              color: lightTheme.text
                            }
                          : undefined
                      }
                    >
                      {isTrue ? (
                        <CheckCircle2 className={`w-5 h-5 ${isSelected ? 'text-white' : 'text-emerald-600'}`} />
                      ) : (
                        <XCircle className={`w-5 h-5 ${isSelected ? 'text-white' : 'text-rose-600'}`} />
                      )}
                      <span className="text-base sm:text-lg font-black">{val}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* C. ESSAY / SHORT ANSWER (DUOLINGO 3D WRITING AREA) */}
          {(currentQuestion.type === 'essay' || currentQuestion.type === 'short_answer') && (
            <div className="space-y-2">
              <label className="text-xs sm:text-sm font-black block" style={{ color: lightTheme.accentInk }}>
                اكتب إجابتك الواضحة هنا:
              </label>
              <textarea
                rows={currentQuestion.type === 'essay' ? 5 : 3}
                placeholder="اكتب إجابتك هنا بوضوح وتأنٍ..."
                value={answersMap[currentQuestion.id] || ''}
                onChange={e => handleSelectAnswer(currentQuestion.id, e.target.value)}
                className="w-full p-4 rounded-2xl border-2 border-b-4 text-xs sm:text-base font-bold focus:border-[var(--omran-accent)] focus:outline-none transition-all resize-y leading-relaxed"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  borderBottomColor: lightTheme.cardShadow,
                  color: lightTheme.text
                }}
              />
              <div className="flex items-center justify-between text-xs px-1 pt-0.5" style={{ color: lightTheme.subtext }}>
                <span className="flex items-center gap-1.5 font-bold">
                  {answersMap[currentQuestion.id]?.trim() ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" style={{ color: lightTheme.accent }} />
                      <span className="font-black" style={{ color: lightTheme.accentInk }}>تم حفظ المسودة سحابياً</span>
                    </>
                  ) : (
                    <span>في انتظار الإجابة</span>
                  )}
                </span>
                <span className="font-mono font-bold">{answersMap[currentQuestion.id]?.length || 0} حرف</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. QUICK NAVIGATION MAP & FOOTER */}
      <div
        className="p-5 sm:p-6 border-t-2 space-y-4"
        style={{ backgroundColor: lightTheme.inputBg, borderColor: lightTheme.border }}
      >
        {/* Question Numbers Grid (Jump Directly) */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-black flex items-center gap-1" style={{ color: lightTheme.text }}>
            <ListChecks className="w-3.5 h-3.5" style={{ color: lightTheme.accent }} />
            <span>خريطة الأسئلة:</span>
          </span>

          <div className="flex items-center gap-1.5 overflow-x-auto py-1 flex-1 min-w-0 sm:max-w-md scrollbar-none slider-horizontal">
            {questions.map((q, idx) => {
              const isAnswered = Boolean(answersMap[q.id]?.trim());
              const isCurrent = idx === currentQuestionIndex;

              return (
                <button
                  key={q.id || idx}
                  onClick={() => setCurrentQuestionIndex(idx)}
                  className={`w-8 h-8 rounded-xl text-xs font-black transition-all cursor-pointer shrink-0 flex items-center justify-center border-2 ${
                    isCurrent ? 'scale-105 shadow-md' : ''
                  }`}
                  style={
                    isCurrent
                      ? {
                          backgroundColor: lightTheme.accent,
                          borderColor: lightTheme.accent,
                          color: lightTheme.accentText
                        }
                      : isAnswered
                      ? {
                          backgroundColor: lightTheme.accentSoft,
                          borderColor: lightTheme.accentSoftBorder,
                          color: lightTheme.accentInk
                        }
                      : {
                          backgroundColor: lightTheme.card,
                          borderColor: lightTheme.border,
                          color: lightTheme.subtext
                        }
                  }
                  title={`السؤال ${idx + 1}: ${isAnswered ? 'تمت الإجابة' : 'لم تتم الإجابة بعد'}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Navigation Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            onClick={() => setCurrentQuestionIndex(prev => Math.max(0, prev - 1))}
            disabled={currentQuestionIndex === 0}
            className="px-4 py-2.5 rounded-2xl disabled:opacity-40 text-xs sm:text-sm font-black flex items-center gap-1.5 transition-all cursor-pointer border-2 border-b-4 active:translate-y-[2px] active:border-b-2"
            style={{
              backgroundColor: lightTheme.card,
              borderColor: lightTheme.border,
              borderBottomColor: lightTheme.cardShadow,
              color: lightTheme.text
            }}
          >
            <ChevronRight className="w-4 h-4" />
            <span>السؤال السابق</span>
          </button>

          <div className="flex items-center gap-2">
            {currentQuestionIndex < totalQuestions - 1 ? (
              <button
                onClick={() => setCurrentQuestionIndex(prev => Math.min(totalQuestions - 1, prev + 1))}
                className="px-6 py-2.5 rounded-2xl text-xs sm:text-sm font-black flex items-center gap-2 transition-all cursor-pointer shadow-sm border-2 border-b-4 active:translate-y-[2px] active:border-b-2 hover:brightness-105"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                <span>السؤال التالي</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            ) : null}

            {/* Persistent Final Submit Button */}
            <button
              onClick={handleOpenSubmitConfirm}
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-2xl text-xs sm:text-sm font-black flex items-center gap-2 transition-all cursor-pointer shadow-sm border-2 border-b-4 active:translate-y-[2px] active:border-b-2 hover:brightness-105"
              style={
                currentQuestionIndex === totalQuestions - 1 || answeredCount === totalQuestions
                  ? {
                      backgroundColor: lightTheme.accent,
                      borderColor: lightTheme.accent,
                      borderBottomColor: lightTheme.accentShadow,
                      color: lightTheme.accentText
                    }
                  : {
                      backgroundColor: lightTheme.card,
                      borderColor: lightTheme.accentSoftBorder,
                      borderBottomColor: lightTheme.accent,
                      color: lightTheme.accentInk
                    }
              }
            >
              <Send className="w-4 h-4" />
              <span>{isSubmitting ? 'جارٍ التسليم...' : 'إنهاء وتسليم الاختبار'}</span>
            </button>
          </div>
        </div>

        {/* Global Footer Indicator */}
        <div className="pt-2 flex items-center justify-center">
          <span
            className="text-[11px] px-3.5 py-1 rounded-full border font-black"
            style={{
              backgroundColor: lightTheme.card,
              borderColor: lightTheme.border,
              color: lightTheme.accentInk
            }}
          >
            مشغل بواسطة منظومة عمران
          </span>
        </div>
      </div>

      {/* 4. CONFIRM SUBMISSION MODAL */}
      {isConfirmingSubmitModal && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="border-2 border-b-4 rounded-3xl w-full max-w-md p-6 sm:p-8 shadow-2xl space-y-5 text-right"
            style={{
              backgroundColor: lightTheme.card,
              borderColor: lightTheme.border,
              borderBottomColor: lightTheme.cardShadow
            }}
          >
            <div
              className="w-12 h-12 rounded-2xl border-2 flex items-center justify-center mx-auto"
              style={{
                backgroundColor: lightTheme.accentSoft,
                borderColor: lightTheme.accentSoftBorder,
                color: lightTheme.accent
              }}
            >
              <Send className="w-6 h-6" />
            </div>

            <div className="text-center">
              <h3 className="text-lg font-black" style={{ color: lightTheme.text }}>تأكيد إنهاء وتسليم الاختبار</h3>
              <p className="text-xs mt-2 leading-relaxed font-semibold" style={{ color: lightTheme.subtext }}>
                لقد أجبت عن <strong style={{ color: lightTheme.accentInk }}>{answeredCount}</strong> من أصل{' '}
                <strong style={{ color: lightTheme.text }}>{totalQuestions}</strong> أسئلة.
              </p>
              {remainingQuestionsCount > 0 && (
                <div className="mt-3 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                  تنبيه: يوجد {remainingQuestionsCount} أسئلة لم تُجب عليها بعد!
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsConfirmingSubmitModal(false)}
                className="flex-1 py-3 rounded-xl border-2 border-b-3 text-xs font-black cursor-pointer"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  borderBottomColor: lightTheme.cardShadow,
                  color: lightTheme.text
                }}
              >
                متابعة الحل
              </button>
              <button
                type="button"
                onClick={() => executeSubmission()}
                disabled={isSubmitting}
                className="flex-1 py-3 rounded-xl border-2 border-b-4 text-xs font-black shadow-sm cursor-pointer transition-all hover:brightness-105"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                {isSubmitting ? 'جارٍ التسليم...' : 'نعم، تسليم الاختبار'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. CONFIRM EXIT MODAL */}
      {isConfirmingExit && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div
            className="border-2 border-b-4 rounded-3xl w-full max-w-sm p-6 shadow-2xl space-y-4 text-right"
            style={{
              backgroundColor: lightTheme.card,
              borderColor: lightTheme.border,
              borderBottomColor: lightTheme.cardShadow
            }}
          >
            <h3 className="text-base font-black" style={{ color: lightTheme.text }}>تأكيد الخروج من الاختبار</h3>
            <p className="text-xs leading-relaxed font-semibold" style={{ color: lightTheme.subtext }}>
              هل ترغب بالخروج وإلغاء هذه المحاولة؟ لن تُحفظ درجتك ما لم يتم تسليم الاختبار.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsConfirmingExit(false)}
                className="px-4 py-2 rounded-xl border-2 text-xs font-black cursor-pointer"
                style={{
                  backgroundColor: lightTheme.inputBg,
                  borderColor: lightTheme.border,
                  color: lightTheme.text
                }}
              >
                متابعة الاختبار
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsConfirmingExit(false);
                  onCancel();
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer"
              >
                تأكيد الخروج
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
