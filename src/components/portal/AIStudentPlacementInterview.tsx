import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Sparkles,
  CheckCircle2,
  BookOpen,
  Award,
  Mic,
  Square,
  Volume2,
  ShieldAlert,
  Lock,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertTriangle,
  Check,
  X,
  Compass,
  Clock
} from 'lucide-react';
import {
  Student,
  Halaqah,
  QuranComplex,
  WaitingListStudent,
  PlacementAssessmentData,
  FirstWeekDailyPlanItem,
  AkmalWordDiffToken
} from '../../types';
import { getSurahInfo } from '../../data/quranData';
import { calculateRealisticKhatmTimeline } from '../../lib/aiPlanService';
import { resolveLightTheme } from '../../lib/themeUtils';
import { ApiConfig } from '../../lib/apiConfig';
import { OmranDataService } from '../../lib/firebase';
import type { UnifiedPlacementExam, PlacementAkmalQuestion } from '../../server/placementEngine';

interface AIStudentPlacementInterviewProps {
  studentInitialData: {
    studentName: string;
    age: number;
    phone: string;
    parentName: string;
    parentPhone: string;
    email?: string;
    memorizedJuzList: number[];
    notes?: string;
    preferredHalaqahId?: string;
    trackingCode: string;
    startingYear?: string;
    previousDirection?: 'baqarah_to_nas' | 'nas_to_baqarah' | 'from_baqarah' | 'from_nas';
    weakSurahs?: number[];
    healthOrEducationalNotes?: string;
    customQuestionResponses?: any[];
    password?: string;
  };
  complex: QuranComplex;
  halaqahs: Halaqah[];
  existingStudents: Student[];
  onPlacementSuccess: (student: Student) => void;
  onWaitingListAdded: (entry: WaitingListStudent) => void;
  onCancel: () => void;
}

type OnboardingStep = 'direction' | 'age' | 'tajweed' | 'analyzing';
type ExamPhase = 'onboarding' | 'exam' | 'submitting' | 'locked' | 'done';

interface AkmalEvalResponse {
  tokens: AkmalWordDiffToken[];
  cleanedTranscript: string;
  wordAccuracyScore: number;
  harakahAccuracyScore: number;
  tajweedScore: number;
  reachedEnd: boolean;
  feedback: string;
  tajweedRulesAssessed?: Array<{ rule: string; score: number; note: string }>;
}

function normalizeTailCheck(s: string): string {
  return (s || '')
    .replace(/[\u06E1\u06DF\u06E0\u06D6-\u06ED\u0610-\u061A\u0640\u200B-\u200F\uFEFF\u00A0]/g, '')
    .replace(/و\u0670/g, 'ا')
    .replace(/\u0670/g, 'ا')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/[أإآٱؤئء]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064A\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function encodeMono16kWavBlob(chunks: Float32Array[], sourceSampleRate: number): Blob {
  let totalLen = 0;
  for (const c of chunks) totalLen += c.length;
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  const targetRate = 16000;
  const ratio = sourceSampleRate > targetRate ? sourceSampleRate / targetRate : 1;
  const outLength = Math.max(1, Math.floor(merged.length / ratio));
  const buffer = new ArrayBuffer(44 + outLength * 2);
  const view = new DataView(buffer);

  const writeStr = (pos: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(pos + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + outLength * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true);  // PCM format
  view.setUint16(22, 1, true);  // Mono
  view.setUint32(24, ratio === 1 ? sourceSampleRate : targetRate, true);
  view.setUint32(28, (ratio === 1 ? sourceSampleRate : targetRate) * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, outLength * 2, true);

  let byteOffset = 44;
  for (let i = 0; i < outLength; i++) {
    const srcIdx = Math.min(merged.length - 1, Math.floor(i * ratio));
    const clamped = Math.max(-1, Math.min(1, merged[srcIdx]));
    view.setInt16(byteOffset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    byteOffset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export const AIStudentPlacementInterview: React.FC<AIStudentPlacementInterviewProps> = ({
  studentInitialData,
  complex,
  halaqahs,
  existingStudents,
  onPlacementSuccess,
  onWaitingListAdded,
  onCancel
}) => {
  const lightTheme = useMemo(() => resolveLightTheme(complex?.theme), [complex?.theme]);

  // Step-by-step flow state
  const [phase, setPhase] = useState<ExamPhase>('onboarding');
  const [onboardingStep, setOnboardingStep] = useState<OnboardingStep>('direction');
  const [direction, setDirection] = useState<'from_nas' | 'from_baqarah'>(
    studentInitialData.previousDirection === 'from_baqarah' ||
      studentInitialData.previousDirection === 'baqarah_to_nas'
      ? 'from_baqarah'
      : 'from_nas'
  );
  const [age, setAge] = useState<number>(Math.max(4, Number(studentInitialData.age) || 12));
  const [knowsTajweed, setKnowsTajweed] = useState<boolean>(false);

  // Unified Exam Data
  const [exam, setExam] = useState<UnifiedPlacementExam | null>(null);
  const [examStepIndex, setExamStepIndex] = useState<number>(0); // 0..(mcqs + akmal + 1 reading)
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, { selectedId: string; isCorrect: boolean }>>({});
  const [akmalResultsMap, setAkmalResultsMap] = useState<Record<string, AkmalEvalResponse>>({});
  const [readingResult, setReadingResult] = useState<AkmalEvalResponse | null>(null);

  // Live Tarteel-style Voice Recorder state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [isEvaluatingVoice, setIsEvaluatingVoice] = useState<boolean>(false);
  const [liveTranscript, setLiveTranscript] = useState<string>('');
  const [voiceStatusNote, setVoiceStatusNote] = useState<string>('');
  const [micLevel, setMicLevel] = useState<number>(0);

  // Background submission & Anti-Cheat state
  const [antiCheatReason, setAntiCheatReason] = useState<string>('');
  const [submittingMessage, setSubmittingMessage] = useState<string>('جاري تحليل تلاوتك وإعداد خطة الأسبوع الأول...');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const pcmChunksRef = useRef<Float32Array[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const audioSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const maxMicLevelRef = useRef<number>(0);
  const recognitionRef = useRef<any>(null);
  const committedTranscriptRef = useRef<string>('');
  const liveTranscriptRef = useRef<string>('');
  const isRecordingRef = useRef<boolean>(false);
  const activeVoiceTargetRef = useRef<{
    id: string;
    expectedText: string;
    endCue?: string;
    mode: 'akmal' | 'reading';
  } | null>(null);
  const micPermissionGuardUntilRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);

  const ageChoices = useMemo(() => {
    const baseAge = Math.max(5, Number(studentInitialData.age) || 12);
    const presets = [
      { label: 'من ٥ إلى ٨ سنوات (براعم)', value: Math.min(8, Math.max(5, baseAge)) },
      { label: 'من ٩ إلى ١٢ سنة (ناشئة)', value: baseAge >= 9 && baseAge <= 12 ? baseAge : 11 },
      { label: 'من ١٣ إلى ١٧ سنة (فتيان)', value: baseAge >= 13 && baseAge <= 17 ? baseAge : 15 },
      { label: '١٨ سنة فأكثر (شباب وكبار)', value: baseAge >= 18 ? baseAge : 20 }
    ];
    return presets;
  }, [studentInitialData.age]);

  // Strict Anti-Cheat Monitor during Exam Phase
  useEffect(() => {
    if (phase !== 'exam') return;

    const triggerLock = (reason: string) => {
      if (Date.now() < micPermissionGuardUntilRef.current) return;
      stopVoiceCaptureOnly();
      setAntiCheatReason(reason);
      setPhase('locked');
    };

    const handleVisibility = () => {
      if (document.hidden) {
        triggerLock('تم رصد الخروج من تبويب الاختبار أو فتح صفحة أخرى.');
      }
    };

    const handleBlur = () => {
      // Short delay so clicking internal browser controls doesn't clash when returning focus within 250ms,
      // but opening browser search/URL bar or another window triggers immediately
      setTimeout(() => {
        if (!document.hasFocus() && Date.now() >= micPermissionGuardUntilRef.current && phase === 'exam') {
          triggerLock('تم رصد مغادرة نافذة الاختبار أو الضغط في شريط البحث/العنوان.');
        }
      }, 250);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
    };
  }, [phase]);

  // Cleanup microphone streams on unmount
  useEffect(() => {
    return () => {
      stopVoiceCaptureOnly();
    };
  }, []);

  const cleanupAudioGraph = () => {
    setMicLevel(0);
    try {
      audioProcessorRef.current?.disconnect();
    } catch {}
    audioProcessorRef.current = null;
    try {
      audioSourceRef.current?.disconnect();
    } catch {}
    audioSourceRef.current = null;
    try {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    } catch {}
    audioCtxRef.current = null;
  };

  const stopVoiceCaptureOnly = () => {
    isRecordingRef.current = false;
    setIsRecording(false);
    try {
      recognitionRef.current?.stop();
    } catch {}
    recognitionRef.current = null;
    cleanupAudioGraph();
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {}
    try {
      streamRef.current?.getTracks().forEach(t => t.stop());
    } catch {}
    streamRef.current = null;
  };

  // Build unified linear question list from generated exam
  const examItems = useMemo(() => {
    if (!exam) return [];
    const items: Array<
      | { kind: 'mcq'; data: UnifiedPlacementExam['tajweedMcqs'][number] }
      | { kind: 'akmal'; data: PlacementAkmalQuestion }
      | { kind: 'reading'; data: UnifiedPlacementExam['readingPassage'] }
    > = [];

    const mcqs = [...(exam.tajweedMcqs || []), ...(exam.memorizationMcqs || [])];
    const akmals = [...(exam.akmalQuestions || [])];

    // Interleave smoothly: MCQs then Akmal (representing 50% of questions) then Final Visible Reading Passage
    mcqs.forEach(q => items.push({ kind: 'mcq', data: q }));
    akmals.forEach(q => items.push({ kind: 'akmal', data: q }));
    if (exam.readingPassage) {
      items.push({ kind: 'reading', data: exam.readingPassage });
    }
    return items;
  }, [exam]);

  const currentExamItem = examItems[examStepIndex] || null;

  const handleCompleteOnboardingAndGenerateExam = async (selectedKnowsTajweed: boolean) => {
    setKnowsTajweed(selectedKnowsTajweed);
    setOnboardingStep('analyzing');
    setErrorBanner(null);

    try {
      const res = await fetch(ApiConfig.getEndpoint('/api/placement/generate-exam'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          complexId: complex?.id,
          studentInitialData,
          direction,
          age,
          knowsTajweed: selectedKnowsTajweed
        })
      });
      const data = await res.json();
      if (!res.ok || !data?.exam) {
        throw new Error(data?.error || 'تعذر تجهيز اختبار تحديد المستوى');
      }
      setExam(data.exam);
      setExamStepIndex(0);
      setPhase('exam');
    } catch (err: any) {
      setErrorBanner(err?.message || 'حدث خطأ أثناء تحليل البيانات وتوليد الاختبار');
      setOnboardingStep('tajweed');
    }
  };

  const evaluateCapturedVoice = async (
    target: { id: string; expectedText: string; endCue?: string; mode: 'akmal' | 'reading' },
    audioBlob: Blob | null,
    transcriptText: string
  ) => {
    setIsEvaluatingVoice(true);
    setVoiceStatusNote('جاري فحص الكلمات والحركات وأحكام التجويد...');
    try {
      let audioBase64: string | undefined;
      let mimeType: string | undefined;

      if (audioBlob && audioBlob.size > 400) {
        mimeType = ((audioBlob.type || 'audio/wav').split(';')[0] || 'audio/wav').trim();
        audioBase64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const raw = String(reader.result || '');
            const b64 = raw.includes(',') ? raw.split(',')[1] : raw;
            resolve(b64);
          };
          reader.onerror = () => resolve('');
          reader.readAsDataURL(audioBlob);
        });
      }

      if (!audioBase64 && !transcriptText.trim()) {
        setVoiceStatusNote('لم يتم التقاط صوت أو نص واضح من الميكروفون — يرجى السماح بالمايك وإعادة التلاوة.');
        setIsEvaluatingVoice(false);
        return;
      }

      const res = await fetch(ApiConfig.getEndpoint('/api/placement/evaluate-recitation'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          complexId: complex?.id,
          expectedText: target.expectedText,
          transcript: transcriptText,
          audioBase64: audioBase64 || undefined,
          mimeType,
          endCue: target.endCue,
          mode: target.mode
        })
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || 'تعذر تقييم التلاوة');
      }

      const evalResult: AkmalEvalResponse = {
        tokens: data.tokens || [],
        cleanedTranscript: data.cleanedTranscript || transcriptText,
        wordAccuracyScore: Number(data.wordAccuracyScore || 0),
        harakahAccuracyScore: Number(data.harakahAccuracyScore || 0),
        tajweedScore: Number(data.tajweedScore || 0),
        reachedEnd: Boolean(data.reachedEnd),
        feedback: data.feedback || '',
        tajweedRulesAssessed: data.tajweedRulesAssessed || []
      };

      if (target.mode === 'akmal') {
        setAkmalResultsMap(prev => ({ ...prev, [target.id]: evalResult }));
      } else {
        setReadingResult(evalResult);
      }
      setVoiceStatusNote(
        evalResult.reachedEnd
          ? 'تم بلوغ الآية المطلوبة وإيقاف التسجيل تلقائياً ✓'
          : 'تم تحليل التلاوة ورصد الحركات والأحكام ✓'
      );
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تحليل الصوت، يمكنك المحاولة مجدداً');
    } finally {
      setIsEvaluatingVoice(false);
    }
  };

  const handleStopRecordingAndEvaluate = () => {
    const target = activeVoiceTargetRef.current;
    const finalTranscript = liveTranscriptRef.current;
    const capturedSampleRate = audioCtxRef.current?.sampleRate || 48000;
    const capturedPcm = [...pcmChunksRef.current];
    const peakMic = maxMicLevelRef.current;

    isRecordingRef.current = false;
    setIsRecording(false);

    try {
      recognitionRef.current?.stop();
    } catch {}
    recognitionRef.current = null;
    cleanupAudioGraph();

    const finalizeWithAudio = (recorderFallbackBlob: Blob | null) => {
      try {
        streamRef.current?.getTracks().forEach(t => t.stop());
      } catch {}
      streamRef.current = null;

      let chosenBlob: Blob | null = null;
      if (capturedPcm.length > 0 && peakMic >= 1) {
        chosenBlob = encodeMono16kWavBlob(capturedPcm, capturedSampleRate);
      } else if (recorderFallbackBlob && recorderFallbackBlob.size > 400) {
        chosenBlob = recorderFallbackBlob;
      } else if (capturedPcm.length > 0) {
        chosenBlob = encodeMono16kWavBlob(capturedPcm, capturedSampleRate);
      }
      pcmChunksRef.current = [];

      if (!target) return;
      if (peakMic < 1 && !finalTranscript.trim() && (!chosenBlob || chosenBlob.size < 1200)) {
        setVoiceStatusNote('لم نرصد صوتاً من الميكروفون — تأكد من رفع مستوى المايك أو عدم كتمه ثم أعد التلاوة.');
        return;
      }
      evaluateCapturedVoice(target, chosenBlob, finalTranscript);
    };

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = () => {
        const chunks = [...audioChunksRef.current];
        audioChunksRef.current = [];
        const cleanType = ((recorder.mimeType || 'audio/webm').split(';')[0] || 'audio/webm').trim();
        const fallbackBlob = chunks.length > 0 ? new Blob(chunks, { type: cleanType }) : null;
        finalizeWithAudio(fallbackBlob);
      };
      try {
        recorder.stop();
      } catch {
        finalizeWithAudio(null);
      }
    } else {
      finalizeWithAudio(null);
    }
  };

  const handleStartVoiceCapture = async (target: {
    id: string;
    expectedText: string;
    endCue?: string;
    mode: 'akmal' | 'reading';
  }) => {
    setErrorBanner(null);
    setLiveTranscript('');
    liveTranscriptRef.current = '';
    committedTranscriptRef.current = '';
    pcmChunksRef.current = [];
    maxMicLevelRef.current = 0;
    setMicLevel(0);
    setVoiceStatusNote('ابدأ التلاوة الآن... يمكنك الاستعاذة والبسملة والتنفس، وسيتوقف التسجيل عند بلوغ النهاية.');
    activeVoiceTargetRef.current = target;
    micPermissionGuardUntilRef.current = Date.now() + 6000;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      streamRef.current = stream;
      audioChunksRef.current = [];

      // Capture crisp PCM samples for universal 16kHz WAV encoding + live mic volume meter
      try {
        const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx: AudioContext = new AudioCtx();
          if (ctx.state === 'suspended') {
            await ctx.resume().catch(() => {});
          }
          const source = ctx.createMediaStreamSource(stream);
          const processor = ctx.createScriptProcessor(4096, 1, 1);
          processor.onaudioprocess = (ev) => {
            if (!isRecordingRef.current) return;
            const input = ev.inputBuffer.getChannelData(0);
            pcmChunksRef.current.push(new Float32Array(input));
            let sum = 0;
            for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
            const rms = Math.sqrt(sum / Math.max(1, input.length));
            const lvl = Math.min(100, Math.round(rms * 420));
            if (lvl > maxMicLevelRef.current) maxMicLevelRef.current = lvl;
            setMicLevel(lvl);
          };
          source.connect(processor);
          processor.connect(ctx.destination);
          audioCtxRef.current = ctx;
          audioSourceRef.current = source;
          audioProcessorRef.current = processor;
        }
      } catch {}

      try {
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        recorder.start(250);
      } catch {
        mediaRecorderRef.current = null;
      }

      isRecordingRef.current = true;
      setIsRecording(true);
    } catch (err: any) {
      isRecordingRef.current = false;
      setIsRecording(false);
      const errName = String(err?.name || '');
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        setErrorBanner('تم رفض إذن الميكروفون من المتصفح — يرجى السماح باستخدام الميكروفون ثم الضغط مرة أخرى.');
      } else {
        setErrorBanner('تعذر الوصول إلى الميكروفون في هذا الجهاز — تأكد من توصيل الميكروفون وتفعيله.');
      }
      return;
    }

    // Start auto-restarting Web Speech API Arabic listener for live caption + auto-stop at endCue
    const launchSpeechRecognition = () => {
      if (!isRecordingRef.current) return;
      try {
        const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (!SpeechRec) return;
        const rec = new SpeechRec();
        rec.lang = 'ar-SA';
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 2;

        rec.onresult = (event: any) => {
          let newlyFinal = '';
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const txt = event.results[i]?.[0]?.transcript || '';
            if (event.results[i].isFinal) {
              newlyFinal += ' ' + txt;
            } else {
              interim += ' ' + txt;
            }
          }
          if (newlyFinal.trim()) {
            committedTranscriptRef.current = `${committedTranscriptRef.current} ${newlyFinal}`.trim();
          }
          const clean = `${committedTranscriptRef.current} ${interim}`.trim();
          liveTranscriptRef.current = clean;
          setLiveTranscript(clean);

          // Auto-stop right when reaching target ending ayah cue (like Tarteel)
          if (target.endCue && isRecordingRef.current) {
            const normSpoken = normalizeTailCheck(clean);
            const normEnd = normalizeTailCheck(target.endCue);
            const endWords = normEnd.split(/\s+/).filter(w => w.length >= 2);
            const lastWords = endWords.slice(-2);
            if (
              (normEnd.length >= 4 && normSpoken.includes(normEnd)) ||
              (lastWords.length >= 2 && lastWords.every(w => normSpoken.includes(w)) && normSpoken.split(/\s+/).length >= 4)
            ) {
              setVoiceStatusNote('أحسنت! وصلت لنهاية المقطع المطلوب، تم الإيقاف التلقائي...');
              setTimeout(() => {
                if (isRecordingRef.current) handleStopRecordingAndEvaluate();
              }, 400);
            }
          }
        };

        rec.onend = () => {
          // If student paused briefly for a breath, auto-restart SpeechRecognition while recording stays active!
          if (isRecordingRef.current) {
            setTimeout(() => {
              if (isRecordingRef.current) launchSpeechRecognition();
            }, 180);
          }
        };

        rec.onerror = (ev: any) => {
          // Keep audio WAV recording running smoothly even if browser speech recognition isn't active in iframe
          if (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed') {
            recognitionRef.current = null;
          }
        };

        rec.start();
        recognitionRef.current = rec;
      } catch {}
    };

    launchSpeechRecognition();
  };

  const handleFinishAndSubmitExam = async () => {
    stopVoiceCaptureOnly();
    setPhase('submitting');
    setSubmittingMessage('لا تغادر الصفحة — جاري تصحيح التلاوة والأحكام وإعداد خطة الأسبوع الأول...');
    setErrorBanner(null);

    try {
      const tajweedMcqs = exam?.tajweedMcqs || [];
      const memMcqs = exam?.memorizationMcqs || [];

      const tajweedCorrect = tajweedMcqs.filter(q => mcqAnswers[q.id]?.isCorrect).length;
      const memCorrect = memMcqs.filter(q => mcqAnswers[q.id]?.isCorrect).length;
      const tajweedScore = tajweedMcqs.length > 0 ? Math.round((tajweedCorrect / tajweedMcqs.length) * 100) : 75;
      const memorizationScore = memMcqs.length > 0 ? Math.round((memCorrect / memMcqs.length) * 100) : 80;

      const akmalResultsPayload = (exam?.akmalQuestions || []).map(q => {
        const res = akmalResultsMap[q.id];
        return {
          questionId: q.id,
          surahNumber: q.surahNumber,
          surahName: q.surahName,
          startAyah: q.startAyah,
          endAyah: q.endAyah,
          startCue: q.startCue,
          endCue: q.endCue,
          transcript: res?.cleanedTranscript || '',
          wordAccuracyScore: res?.wordAccuracyScore ?? 70,
          tajweedScore: res?.tajweedScore ?? 75,
          reachedEnd: res?.reachedEnd ?? false,
          feedback: res?.feedback || 'تم التقييم',
          tokens: res?.tokens || []
        };
      });

      const readingPayload = exam?.readingPassage
        ? {
            surahName: exam.readingPassage.surahName,
            ayahRange: `${exam.readingPassage.startAyah} - ${exam.readingPassage.endAyah}`,
            transcript: readingResult?.cleanedTranscript || '',
            wordAccuracyScore: readingResult?.wordAccuracyScore ?? 80,
            tajweedScore: readingResult?.tajweedScore ?? 80,
            feedback: readingResult?.feedback || 'قراءة واضحة ومنضبطة',
            tokens: readingResult?.tokens || []
          }
        : undefined;

      const submitRes = await fetch(ApiConfig.getEndpoint('/api/placement/submit-and-analyze'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          complexId: complex?.id,
          studentInitialData,
          direction,
          age,
          knowsTajweed,
          tajweedScore,
          memorizationScore,
          akmalResults: akmalResultsPayload,
          readingPassageResult: readingPayload,
          halaqahs
        })
      });
      const submitData = await submitRes.json();
      const jobId = submitData?.jobId;

      // Poll resilient background job cleanly (max ~15 seconds)
      let finishedJob: any = null;
      if (jobId) {
        for (let attempt = 0; attempt < 20; attempt++) {
          await new Promise(r => setTimeout(r, 750));
          try {
            const jobRes = await fetch(ApiConfig.getEndpoint(`/api/placement/job/${jobId}`));
            const jData = await jobRes.json();
            if (jData?.job?.status === 'completed') {
              finishedJob = jData.job;
              break;
            }
            if (jData?.job?.status === 'failed') break;
          } catch {}
        }
      }

      const assessment: PlacementAssessmentData | undefined = finishedJob?.assessment;
      const firstWeekPlan: FirstWeekDailyPlanItem[] | undefined = finishedJob?.firstWeekPlan;
      const recHalaqahId = finishedJob?.recommendedHalaqahId || studentInitialData.preferredHalaqahId || halaqahs[0]?.id || '';
      const matchedHalaqah = halaqahs.find(h => h.id === recHalaqahId) || halaqahs[0];

      const memJuzCount = studentInitialData.memorizedJuzList?.length || 1;
      const isKhatim = memJuzCount >= 30;
      const startSurah = isKhatim || direction === 'from_baqarah' ? 2 : 78;
      const startSurahInfo = getSurahInfo(startSurah);

      // Capacity check for Waiting List vs Direct Placement
      const enrolledInTarget = matchedHalaqah
        ? existingStudents.filter(s => s.halaqahId === matchedHalaqah.id).length
        : 0;
      const maxCap = Number(matchedHalaqah?.capacity) || 0;

      if (matchedHalaqah && maxCap > 0 && enrolledInTarget >= maxCap) {
        const waitEntry: WaitingListStudent = {
          id: `wait_${Date.now()}_${Math.floor(Math.random() * 9000 + 1000)}`,
          applicationTrackingCode: studentInitialData.trackingCode,
          studentName: studentInitialData.studentName,
          age,
          phone: studentInitialData.phone,
          parentName: studentInitialData.parentName,
          parentPhone: studentInitialData.parentPhone,
          memorizedJuz: memJuzCount,
          consolidatedJuz: Math.max(1, Math.round(memJuzCount * 0.7)),
          tajweedLevel: assessment?.tajweedLevel || 'متوسط',
          hasIjazah: false,
          queueNumber: (complex.waitingList?.length || 0) + 1,
          complexId: complex.id,
          complexName: complex.name,
          targetHalaqahId: matchedHalaqah.id,
          targetHalaqahName: matchedHalaqah.name,
          notes: assessment?.diagnosticReport || 'بانتظار شاغر في الحلقة المناسبة',
          status: 'waiting',
          addedAt: new Date().toISOString()
        };
        setPhase('done');
        onWaitingListAdded(waitEntry);
        return;
      }

      const timeline = calculateRealisticKhatmTimeline({
        memorizedJuz: memJuzCount,
        consolidatedJuz: Math.max(0, memJuzCount - 1),
        dailyNewPages: isKhatim ? 0.5 : 1,
        dailyReviewPages: isKhatim ? 20 : 5,
        weeklyDaysCount: complex?.planScheduleConfig?.selectedDays?.length || 5,
        dailyHoursCount: 2
      });

      const day1 = firstWeekPlan?.[0];
      const newStudent: Student = {
        id: `stu_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: studentInitialData.studentName,
        password: studentInitialData.password || '123',
        phone: studentInitialData.phone,
        age,
        parentName: studentInitialData.parentName,
        parentPhones: [studentInitialData.parentPhone],
        parentPhone: studentInitialData.parentPhone,
        email: studentInitialData.email,
        currentSurah: day1?.newSurahNumber || startSurah,
        currentSurahName: day1?.newSurahName || startSurahInfo.name,
        currentAyah: day1?.newFromAyah || 1,
        dailyNewTarget: isKhatim ? 'نصف وجه' : 'وجه واحد',
        dailyReviewTarget: isKhatim ? '٢٠ وجهاً' : '٥ أوجه',
        dailyNewPages: isKhatim ? 0.5 : 1,
        dailyReviewPages: isKhatim ? 20 : 5,
        level: (assessment?.overallScore || 75) >= 85 ? 'قوي' : (assessment?.overallScore || 75) >= 65 ? 'متوسط' : 'ضعيف',
        memorizedJuzList: studentInitialData.memorizedJuzList || [],
        reviewStartDirection: isKhatim ? 'from_baqarah' : direction,
        complexId: complex.id,
        complexName: complex.name,
        halaqahId: matchedHalaqah?.id || '',
        halaqahName: matchedHalaqah?.name || '',
        recommendedHalaqahId: matchedHalaqah?.id || '',
        recommendedHalaqahName: matchedHalaqah?.name || '',
        firstWeekPlan,
        placementAssessment: assessment,
        isNewPlacementStudent: true,
        placementCompletedAt: new Date().toISOString(),
        nextDayAssignment: day1
          ? {
              newSurah: day1.newSurahName,
              newSurahNumber: day1.newSurahNumber,
              newFromAyah: day1.newFromAyah,
              newToAyah: day1.newToAyah,
              newDescription: day1.newDescription,
              reviewDescription: day1.reviewDescription,
              reviewSurahs: day1.reviewFocusSurahs,
              focusNote: day1.tathbeetNote,
              generatedBy: 'placement_ai',
              updatedAt: new Date().toISOString()
            }
          : undefined,
        memorizationPlan: {
          memorizedJuzCount: memJuzCount,
          consolidatedJuzCount: Math.max(0, memJuzCount - 1),
          targetJuz: 30,
          reviewStartDirection: isKhatim ? 'from_baqarah' : direction,
          dailyNewPages: isKhatim ? 0.5 : 1,
          dailyReviewPages: isKhatim ? 20 : 5,
          weeklyDaysCount: complex?.planScheduleConfig?.selectedDays?.length || 5,
          dailyHoursCount: 2,
          targetCompletionDate: timeline.targetCompletionDate,
          estimatedDaysRemaining: timeline.estimatedDaysRemaining,
          progressPercentage: timeline.progressPercentage,
          status: 'on_track',
          tathbeetStopsCount: timeline.tathbeetStopsCount,
          aiNotes: assessment?.diagnosticReport || '',
          lastUpdated: new Date().toISOString()
        },
        points: 0,
        totalPoints: 0,
        createdAt: new Date().toISOString()
      };

      setPhase('done');
      onPlacementSuccess(newStudent);
    } catch (err: any) {
      setErrorBanner(err?.message || 'حدث خطأ أثناء إرسال الاختبار');
      setPhase('exam');
    }
  };

  // Render tokenized Akmal / Reading word feedback:
  // Yellow for harakah errors, Red for word errors or missed words
  const renderEvaluatedTokens = (tokens: AkmalWordDiffToken[]) => {
    if (!tokens || tokens.length === 0) return null;
    return (
      <div className="flex flex-wrap gap-1.5 leading-loose p-3.5 rounded-2xl border text-base sm:text-lg font-quran" style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}>
        {tokens.map((tok, i) => {
          const isHarakahErr = tok.status === 'harakah_error';
          const isWordErr = tok.status === 'word_error' || tok.status === 'missing';
          return (
            <span
              key={i}
              title={tok.note || (isHarakahErr ? 'خطأ في الحركة' : isWordErr ? 'خطأ أو نقص في الكلمة' : 'صحيحة')}
              className="px-2 py-0.5 rounded-lg border transition-all"
              style={
                isHarakahErr
                  ? { backgroundColor: '#FEF08A', borderColor: '#EAB308', color: '#713F12', fontWeight: 700 }
                  : isWordErr
                  ? { backgroundColor: '#FECACA', borderColor: '#EF4444', color: '#7F1D1D', fontWeight: 800 }
                  : { backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }
              }
            >
              {tok.text}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[10020] bg-black/70 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto select-none"
      dir="rtl"
    >
      <div
        className="w-full max-w-3xl rounded-3xl border-2 border-b-4 shadow-2xl overflow-hidden flex flex-col max-h-[94vh]"
        style={{
          backgroundColor: lightTheme.card,
          borderColor: lightTheme.border,
          borderBottomColor: lightTheme.cardShadow,
          color: lightTheme.text
        }}
      >
        {/* Header Bar — Strict Theme Alignment */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3 shrink-0"
          style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-2xl border-2 border-b-4 flex items-center justify-center shrink-0"
              style={{
                backgroundColor: lightTheme.accent,
                borderColor: lightTheme.accent,
                borderBottomColor: lightTheme.accentShadow,
                color: lightTheme.accentText
              }}
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black font-heading" style={{ color: lightTheme.text }}>
                اختبار تحديد المستوى الذكي — {complex?.name || 'المجمع القرآني'}
              </h2>
              <p className="text-[11px] font-bold" style={{ color: lightTheme.subtext }}>
                الطالب: {studentInitialData.studentName} • مسار التقييم والمقابلة التفاعلية
              </p>
            </div>
          </div>

          {phase === 'onboarding' && (
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 rounded-xl border text-xs font-black cursor-pointer"
              style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.subtext }}
            >
              إلغاء
            </button>
          )}
          {phase === 'exam' && (
            <div
              className="px-3 py-1.5 rounded-xl border text-[11px] font-black flex items-center gap-1.5"
              style={{ backgroundColor: '#FEF2F2', borderColor: '#FCA5A5', color: '#B91C1C' }}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>وضع الاختبار الآمن (ممنوع الخروج)</span>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-5 sm:p-7 overflow-y-auto flex-1 space-y-5">
          {errorBanner && (
            <div className="p-3.5 rounded-2xl border-2 flex items-center gap-2.5 text-xs font-bold bg-red-50 border-red-300 text-red-800">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{errorBanner}</span>
            </div>
          )}

          {/* PHASE 1: ONE-BY-ONE MCQ ONBOARDING */}
          {phase === 'onboarding' && (
            <div className="space-y-6 py-2">
              {/* Step Indicator */}
              <div className="flex items-center justify-center gap-2">
                {(['direction', 'age', 'tajweed'] as OnboardingStep[]).map((st, idx) => {
                  const active = onboardingStep === st;
                  const done =
                    (onboardingStep === 'age' && idx === 0) ||
                    (onboardingStep === 'tajweed' && idx < 2) ||
                    onboardingStep === 'analyzing';
                  return (
                    <div
                      key={st}
                      className="h-2.5 rounded-full transition-all duration-300"
                      style={{
                        width: active ? 44 : 18,
                        backgroundColor: active || done ? lightTheme.accent : lightTheme.border
                      }}
                    />
                  );
                })}
              </div>

              {onboardingStep === 'direction' && (
                <div className="space-y-5 max-w-xl mx-auto text-center">
                  <div
                    className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center border-2"
                    style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accentSoftBorder, color: lightTheme.accent }}
                  >
                    <Compass className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-xs font-black" style={{ color: lightTheme.accentInk }}>السؤال الأول من ٣</span>
                    <h3 className="text-xl sm:text-2xl font-black font-heading">هل بدأت تحفظ من الأسفل (من الناس للبقرة) أم من الأعلى (من البقرة للناس)؟</h3>
                    <p className="text-xs font-bold" style={{ color: lightTheme.subtext }}>
                      سيقوم الذكاء الاصطناعي ببناء الاختبار وخطة المراجعة بناءً على مسار حفظك.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDirection('from_nas');
                        setOnboardingStep('age');
                      }}
                      className="p-5 rounded-2xl border-2 border-b-4 text-right space-y-1.5 cursor-pointer transition-all hover:scale-[1.01] active:translate-y-[2px]"
                      style={{
                        backgroundColor: direction === 'from_nas' ? lightTheme.accentSoft : lightTheme.secondary,
                        borderColor: direction === 'from_nas' ? lightTheme.accent : lightTheme.border,
                        borderBottomColor: direction === 'from_nas' ? lightTheme.accentShadow : lightTheme.cardShadow
                      }}
                    >
                      <div className="font-black text-base" style={{ color: lightTheme.text }}>من الناس إلى البقرة</div>
                      <div className="text-xs font-bold" style={{ color: lightTheme.subtext }}>البدء من جزء عمّ وقصار السور صعوداً</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDirection('from_baqarah');
                        setOnboardingStep('age');
                      }}
                      className="p-5 rounded-2xl border-2 border-b-4 text-right space-y-1.5 cursor-pointer transition-all hover:scale-[1.01] active:translate-y-[2px]"
                      style={{
                        backgroundColor: direction === 'from_baqarah' ? lightTheme.accentSoft : lightTheme.secondary,
                        borderColor: direction === 'from_baqarah' ? lightTheme.accent : lightTheme.border,
                        borderBottomColor: direction === 'from_baqarah' ? lightTheme.accentShadow : lightTheme.cardShadow
                      }}
                    >
                      <div className="font-black text-base" style={{ color: lightTheme.text }}>من البقرة إلى الناس</div>
                      <div className="text-xs font-bold" style={{ color: lightTheme.subtext }}>البدء من أول المصحف والسور الطوال نزولاً</div>
                    </button>
                  </div>
                </div>
              )}

              {onboardingStep === 'age' && (
                <div className="space-y-5 max-w-xl mx-auto text-center">
                  <div className="space-y-1.5">
                    <span className="text-xs font-black" style={{ color: lightTheme.accentInk }}>السؤال الثاني من ٣</span>
                    <h3 className="text-xl sm:text-2xl font-black font-heading">كم عمرك؟</h3>
                    <p className="text-xs font-bold" style={{ color: lightTheme.subtext }}>
                      اختر الفئة العمرية المناسبة لتحديد مستوى وأسلوب الأسئلة:
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    {ageChoices.map(choice => (
                      <button
                        key={choice.label}
                        type="button"
                        onClick={() => {
                          setAge(choice.value);
                          setOnboardingStep('tajweed');
                        }}
                        className="p-4 rounded-2xl border-2 border-b-4 text-right cursor-pointer transition-all hover:scale-[1.01] active:translate-y-[2px]"
                        style={{
                          backgroundColor: lightTheme.secondary,
                          borderColor: lightTheme.border,
                          borderBottomColor: lightTheme.cardShadow
                        }}
                      >
                        <div className="font-black text-sm" style={{ color: lightTheme.text }}>{choice.label}</div>
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setOnboardingStep('direction')}
                    className="text-xs font-bold underline cursor-pointer"
                    style={{ color: lightTheme.subtext }}
                  >
                    الرجوع للسؤال السابق
                  </button>
                </div>
              )}

              {onboardingStep === 'tajweed' && (
                <div className="space-y-5 max-w-xl mx-auto text-center">
                  <div className="space-y-1.5">
                    <span className="text-xs font-black" style={{ color: lightTheme.accentInk }}>السؤال الثالث من ٣</span>
                    <h3 className="text-xl sm:text-2xl font-black font-heading">هل تعرف أحكام التجويد؟</h3>
                    <p className="text-xs font-bold" style={{ color: lightTheme.subtext }}>
                      سيقوم الذكاء الاصطناعي الآن بتحليل جميع بياناتك وبناء الاختبار كاملاً دفعة واحدة.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => handleCompleteOnboardingAndGenerateExam(true)}
                      className="p-5 rounded-2xl border-2 border-b-4 text-right space-y-1 cursor-pointer transition-all hover:scale-[1.01]"
                      style={{
                        backgroundColor: lightTheme.secondary,
                        borderColor: lightTheme.accent,
                        borderBottomColor: lightTheme.accentShadow
                      }}
                    >
                      <div className="font-black text-base" style={{ color: lightTheme.text }}>نعم، أعرف أحكام التجويد</div>
                      <div className="text-xs font-bold" style={{ color: lightTheme.subtext }}>اختبار متدرج لمعايرة مستواك الدقيق في التجويد</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCompleteOnboardingAndGenerateExam(false)}
                      className="p-5 rounded-2xl border-2 border-b-4 text-right space-y-1 cursor-pointer transition-all hover:scale-[1.01]"
                      style={{
                        backgroundColor: lightTheme.secondary,
                        borderColor: lightTheme.border,
                        borderBottomColor: lightTheme.cardShadow
                      }}
                    >
                      <div className="font-black text-base" style={{ color: lightTheme.text }}>لا / ما زلت في البداية</div>
                      <div className="text-xs font-bold" style={{ color: lightTheme.subtext }}>أسئلة تطبيقية ميسرة لقياس القراءة والنطق</div>
                    </button>
                  </div>
                </div>
              )}

              {onboardingStep === 'analyzing' && (
                <div className="py-12 text-center space-y-4">
                  <Loader2 className="w-12 h-12 animate-spin mx-auto" style={{ color: lightTheme.accent }} />
                  <h3 className="text-lg font-black">يقوم الذكاء الاصطناعي الآن بتحليل ملفك وإعداد اختبارك الموحد...</h3>
                  <p className="text-xs font-bold max-w-md mx-auto" style={{ color: lightTheme.subtext }}>
                    مراجعة الأجزاء المحفوظة، مسار الحفظ، التجويد، وتجهيز أسئلة «أكمل» الصوتية بنظام ترتيل الذكي.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* PHASE 2: ANTI-CHEAT LOCK SCREEN */}
          {phase === 'locked' && (
            <div className="py-10 text-center space-y-5 max-w-md mx-auto">
              <div className="w-16 h-16 rounded-3xl mx-auto flex items-center justify-center bg-red-100 border-2 border-red-400 text-red-600">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-black text-red-700">تم إغلاق الاختبار تلقائياً!</h3>
                <p className="text-xs font-bold leading-relaxed" style={{ color: lightTheme.subtext }}>
                  {antiCheatReason || 'تم رصد مغادرة صفحة الاختبار أو الانتقال لنافذة أخرى، وبموجب نظام الأمان يُغلق الاختبار فوراً لضمان نزاهة التقييم.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onCancel}
                className="px-6 py-3 rounded-2xl border-2 border-b-4 font-black text-xs cursor-pointer"
                style={{
                  backgroundColor: lightTheme.accent,
                  borderColor: lightTheme.accent,
                  borderBottomColor: lightTheme.accentShadow,
                  color: lightTheme.accentText
                }}
              >
                العودة لبوابة المجمع
              </button>
            </div>
          )}

          {/* PHASE 3: UNIFIED EXAM (MCQs + 50% AKMAL LIVE VOICE + FINAL VISIBLE READING PASSAGE) */}
          {phase === 'exam' && exam && currentExamItem && (
            <div className="space-y-5">
              {/* Top Progress & Anti-Cheat Reminder */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-black">
                  <span style={{ color: lightTheme.accentInk }}>
                    السؤال {examStepIndex + 1} من {examItems.length}
                  </span>
                  <span style={{ color: lightTheme.subtext }}>
                    {currentExamItem.kind === 'mcq'
                      ? currentExamItem.data.category === 'tajweed'
                        ? 'معايرة مستوى التجويد'
                        : 'اختبار الحفظ والاستحضار'
                      : currentExamItem.kind === 'akmal'
                      ? `أكمل صوتياً (${currentExamItem.data.spanLabel}) — ٥٠٪ من الاختبار`
                      : 'مقطع القراءة التطبيقي النهائي'}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full overflow-hidden border" style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}>
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${Math.round(((examStepIndex + 1) / examItems.length) * 100)}%`,
                      backgroundColor: lightTheme.accent
                    }}
                  />
                </div>
              </div>

              {/* A. MCQ QUESTION */}
              {currentExamItem.kind === 'mcq' && (
                <div
                  className="p-5 sm:p-6 rounded-2xl border-2 space-y-4"
                  style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border }}
                >
                  {currentExamItem.data.ruleOrSurahTag && (
                    <span
                      className="inline-block text-[11px] font-black px-3 py-1 rounded-full border"
                      style={{
                        backgroundColor: lightTheme.accentSoft,
                        borderColor: lightTheme.accentSoftBorder,
                        color: lightTheme.accentInk
                      }}
                    >
                      {currentExamItem.data.ruleOrSurahTag}
                    </span>
                  )}
                  <h3 className="text-base sm:text-lg font-black leading-relaxed">
                    {currentExamItem.data.questionText}
                  </h3>
                  <div className="space-y-2.5">
                    {currentExamItem.data.options.map(opt => {
                      const chosen = mcqAnswers[currentExamItem.data.id]?.selectedId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setMcqAnswers(prev => ({
                              ...prev,
                              [currentExamItem.data.id]: { selectedId: opt.id, isCorrect: opt.isCorrect }
                            }))
                          }
                          className="w-full p-3.5 rounded-xl border-2 text-right font-bold text-xs sm:text-sm flex items-center justify-between gap-2 cursor-pointer transition-all"
                          style={
                            chosen
                              ? {
                                  backgroundColor: lightTheme.accentSoft,
                                  borderColor: lightTheme.accent,
                                  color: lightTheme.accentInk
                                }
                              : {
                                  backgroundColor: lightTheme.card,
                                  borderColor: lightTheme.border,
                                  color: lightTheme.text
                                }
                          }
                        >
                          <span className="font-quran text-base">{opt.label}</span>
                          {chosen && <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: lightTheme.accent }} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* B. TARTEEL-STYLE AKMAL LIVE VOICE QUESTION (50% OF TEST) */}
              {currentExamItem.kind === 'akmal' && (() => {
                const q = currentExamItem.data;
                const evalData = akmalResultsMap[q.id];
                return (
                  <div
                    className="p-5 sm:p-6 rounded-2xl border-2 space-y-5"
                    style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.accentSoftBorder }}
                  >
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span
                        className="text-xs font-black px-3 py-1 rounded-full border"
                        style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accentSoftBorder, color: lightTheme.accentInk }}
                      >
                        أكمل التلاوة غيباً • سورة {q.surahName} ({q.spanLabel})
                      </span>
                      <span className="text-[11px] font-bold" style={{ color: lightTheme.subtext }}>
                        من آية {q.startAyah} إلى آية {q.endAyah} (يتوقف التسجيل تلقائياً عند نهاية المقطع)
                      </span>
                    </div>

                    {/* Cue Card: ONLY startCue and endCue shown, middle verses HIDDEN */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="p-4 rounded-xl border" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                        <span className="text-[11px] font-black block mb-1" style={{ color: lightTheme.accentInk }}>
                          ابدأ التسميع من قول الله تعالى:
                        </span>
                        <div className="text-lg font-quran font-bold leading-relaxed" style={{ color: lightTheme.text }}>
                          ﴿{q.startCue} ...﴾
                        </div>
                      </div>
                      <div className="p-4 rounded-xl border" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                        <span className="text-[11px] font-black block mb-1" style={{ color: lightTheme.subtext }}>
                          توقف عند الوصول إلى ختام المقطع:
                        </span>
                        <div className="text-lg font-quran font-bold leading-relaxed" style={{ color: lightTheme.accentInk }}>
                          ﴿... {q.endCue}﴾
                        </div>
                      </div>
                    </div>

                    {/* Mic Control */}
                    <div className="flex flex-col items-center justify-center gap-3 py-2">
                      {!isRecording ? (
                        <button
                          type="button"
                          disabled={isEvaluatingVoice}
                          onClick={() =>
                            handleStartVoiceCapture({
                              id: q.id,
                              expectedText: q.expectedText,
                              endCue: q.endCue,
                              mode: 'akmal'
                            })
                          }
                          className="w-20 h-20 rounded-full border-4 flex items-center justify-center shadow-lg cursor-pointer transition-transform hover:scale-105 disabled:opacity-50"
                          style={{
                            backgroundColor: lightTheme.accent,
                            borderColor: lightTheme.accentSoftBorder,
                            color: lightTheme.accentText
                          }}
                          title="اضغط لبدء التلاوة"
                        >
                          {isEvaluatingVoice ? <Loader2 className="w-8 h-8 animate-spin" /> : <Mic className="w-8 h-8" />}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleStopRecordingAndEvaluate}
                          className="w-20 h-20 rounded-full border-4 flex items-center justify-center shadow-lg cursor-pointer animate-pulse bg-red-600 border-red-300 text-white"
                          title="إيقاف وتصحيح التلاوة"
                        >
                          <Square className="w-7 h-7 fill-current" />
                        </button>
                      )}
                      <span className="text-xs font-black text-center" style={{ color: isRecording ? '#DC2626' : lightTheme.subtext }}>
                        {isRecording
                          ? 'جاري الاستماع لتلاوتك بدقة ترتيل... (اضغط إيقاف عند الانتهاء)'
                          : isEvaluatingVoice
                          ? 'جاري تحليل الصوت والتلاوة بالذكاء الاصطناعي...'
                          : evalData
                          ? 'اضغط الميكروفون إذا أردت إعادة التسميع'
                          : 'اضغط الميكروفون ثم اقرأ الآيات غيباً حتى نهاية المقطع'}
                      </span>

                      {isRecording && (
                        <div className="w-full max-w-xs space-y-1">
                          <div className="w-full h-2.5 rounded-full overflow-hidden border" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                            <div
                              className="h-full transition-all duration-100 rounded-full"
                              style={{
                                width: `${Math.max(8, micLevel)}%`,
                                backgroundColor: micLevel > 15 ? '#10B981' : lightTheme.accent
                              }}
                            />
                          </div>
                          <div className="text-[10px] font-bold text-center" style={{ color: lightTheme.subtext }}>
                            {micLevel > 5 ? 'يتم التقاط صوتك بوضوح ✓' : 'تحدث بصوت واضح بالقرب من الميكروفون...'}
                          </div>
                        </div>
                      )}
                    </div>

                    {liveTranscript && isRecording && (
                      <div className="p-3 rounded-xl border text-xs font-bold text-center" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                        {liveTranscript}
                      </div>
                    )}
                    {voiceStatusNote && (
                      <p className="text-center text-xs font-bold" style={{ color: lightTheme.accentInk }}>
                        {voiceStatusNote}
                      </p>
                    )}

                    {/* Graded Token Highlight Result (Yellow = Harakah, Red = Word) */}
                    {evalData && (
                      <div className="space-y-3 pt-2 border-t" style={{ borderColor: lightTheme.border }}>
                        <div className="flex items-center justify-between flex-wrap gap-2 text-xs font-black">
                          <span>نتيجة التسميع (الحفظ: {evalData.wordAccuracyScore}% • التجويد والحركات: {evalData.tajweedScore}%)</span>
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="px-2 py-0.5 rounded border bg-yellow-200 border-yellow-500 text-yellow-950">أصفر = خطأ حركة</span>
                            <span className="px-2 py-0.5 rounded border bg-red-200 border-red-500 text-red-900">أحمر = خطأ كلمة</span>
                          </div>
                        </div>
                        {evalData.cleanedTranscript && (
                          <div className="p-2.5 rounded-xl border text-xs font-bold" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.subtext }}>
                            <span style={{ color: lightTheme.accentInk }}>ما سمعه المصحح منك: </span>
                            <span>«{evalData.cleanedTranscript}»</span>
                          </div>
                        )}
                        {renderEvaluatedTokens(evalData.tokens)}
                        <p className="text-xs font-bold" style={{ color: lightTheme.subtext }}>
                          {evalData.feedback}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* C. FINAL VISIBLE READING PASSAGE */}
              {currentExamItem.kind === 'reading' && (() => {
                const passage = currentExamItem.data;
                return (
                  <div
                    className="p-5 sm:p-6 rounded-2xl border-2 space-y-5"
                    style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.accent }}
                  >
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span
                        className="text-xs font-black px-3 py-1 rounded-full border"
                        style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accentSoftBorder, color: lightTheme.accentInk }}
                      >
                        المرحلة الختامية: قراءة المقطع الظاهر وتقييم التجويد
                      </span>
                      <span className="text-xs font-bold" style={{ color: lightTheme.subtext }}>
                        سورة {passage.surahName} (الآيات {passage.startAyah} - {passage.endAyah})
                      </span>
                    </div>

                    <div
                      className="p-5 rounded-2xl border text-xl sm:text-2xl font-quran leading-loose text-center"
                      style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.text }}
                    >
                      ﴿{passage.visibleText}﴾
                    </div>

                    <div className="flex flex-col items-center gap-3">
                      {!isRecording ? (
                        <button
                          type="button"
                          disabled={isEvaluatingVoice}
                          onClick={() =>
                            handleStartVoiceCapture({
                              id: 'final_reading',
                              expectedText: passage.visibleText.replace(/۝/g, ' '),
                              mode: 'reading'
                            })
                          }
                          className="px-6 py-3 rounded-2xl border-2 border-b-4 font-black text-xs flex items-center gap-2 cursor-pointer"
                          style={{
                            backgroundColor: lightTheme.accent,
                            borderColor: lightTheme.accent,
                            borderBottomColor: lightTheme.accentShadow,
                            color: lightTheme.accentText
                          }}
                        >
                          {isEvaluatingVoice ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
                          <span>{readingResult ? 'إعادة قراءة المقطع' : 'اضغط وابدأ قراءة المقطع الظاهر'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleStopRecordingAndEvaluate}
                          className="px-6 py-3 rounded-2xl border-2 border-b-4 font-black text-xs flex items-center gap-2 cursor-pointer bg-red-600 border-red-700 text-white animate-pulse"
                        >
                          <Square className="w-4 h-4 fill-current" />
                          <span>إيقاف وتحليل القراءة والأحكام</span>
                        </button>
                      )}

                      {isRecording && (
                        <div className="w-full max-w-xs space-y-1">
                          <div className="w-full h-2.5 rounded-full overflow-hidden border" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                            <div
                              className="h-full transition-all duration-100 rounded-full"
                              style={{
                                width: `${Math.max(8, micLevel)}%`,
                                backgroundColor: micLevel > 15 ? '#10B981' : lightTheme.accent
                              }}
                            />
                          </div>
                          <div className="text-[10px] font-bold text-center" style={{ color: lightTheme.subtext }}>
                            {micLevel > 5 ? 'يتم التقاط صوتك بوضوح ✓' : 'تحدث بصوت واضح بالقرب من الميكروفون...'}
                          </div>
                        </div>
                      )}
                    </div>

                    {liveTranscript && isRecording && (
                      <div className="p-3 rounded-xl border text-xs font-bold text-center" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                        {liveTranscript}
                      </div>
                    )}
                    {voiceStatusNote && (
                      <p className="text-center text-xs font-bold" style={{ color: lightTheme.accentInk }}>
                        {voiceStatusNote}
                      </p>
                    )}

                    {readingResult && (
                      <div className="space-y-3 pt-2 border-t" style={{ borderColor: lightTheme.border }}>
                        <div className="text-xs font-black">
                          جودة القراءة: {readingResult.wordAccuracyScore}% • تطبيق التجويد: {readingResult.tajweedScore}%
                        </div>
                        {readingResult.cleanedTranscript && (
                          <div className="p-2.5 rounded-xl border text-xs font-bold" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border, color: lightTheme.subtext }}>
                            <span style={{ color: lightTheme.accentInk }}>ما سمعه المصحح منك: </span>
                            <span>«{readingResult.cleanedTranscript}»</span>
                          </div>
                        )}
                        {renderEvaluatedTokens(readingResult.tokens)}
                        {readingResult.tajweedRulesAssessed && readingResult.tajweedRulesAssessed.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            {readingResult.tajweedRulesAssessed.map((r, i) => (
                              <div key={i} className="p-2.5 rounded-xl border text-xs" style={{ backgroundColor: lightTheme.card, borderColor: lightTheme.border }}>
                                <div className="font-black" style={{ color: lightTheme.accentInk }}>{r.rule}: {r.score}%</div>
                                <div className="text-[11px]" style={{ color: lightTheme.subtext }}>{r.note}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Exam Footer Nav */}
              <div className="flex items-center justify-between gap-3 pt-2 border-t" style={{ borderColor: lightTheme.border }}>
                <button
                  type="button"
                  disabled={examStepIndex === 0 || isRecording || isEvaluatingVoice}
                  onClick={() => {
                    setVoiceStatusNote('');
                    setLiveTranscript('');
                    setExamStepIndex(i => Math.max(0, i - 1));
                  }}
                  className="px-4 py-2.5 rounded-2xl border text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  style={{ backgroundColor: lightTheme.secondary, borderColor: lightTheme.border, color: lightTheme.text }}
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>السابق</span>
                </button>

                {examStepIndex < examItems.length - 1 ? (
                  <button
                    type="button"
                    disabled={isRecording || isEvaluatingVoice}
                    onClick={() => {
                      setVoiceStatusNote('');
                      setLiveTranscript('');
                      setExamStepIndex(i => Math.min(examItems.length - 1, i + 1));
                    }}
                    className="px-6 py-2.5 rounded-2xl border-2 border-b-4 text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: lightTheme.accent,
                      borderColor: lightTheme.accent,
                      borderBottomColor: lightTheme.accentShadow,
                      color: lightTheme.accentText
                    }}
                  >
                    <span>التالي</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isRecording || isEvaluatingVoice}
                    onClick={handleFinishAndSubmitExam}
                    className="px-7 py-3 rounded-2xl border-2 border-b-4 text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: '#10B981',
                      borderColor: '#059669',
                      borderBottomColor: '#047857',
                      color: '#FFFFFF'
                    }}
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                    <span>تم وإنهاء الاختبار</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* PHASE 4: BACKGROUND ANALYZING SCREEN ("لا تغادر الصفحة") */}
          {phase === 'submitting' && (
            <div className="py-12 text-center space-y-5 max-w-md mx-auto">
              <Loader2 className="w-12 h-12 animate-spin mx-auto" style={{ color: lightTheme.accent }} />
              <div className="space-y-2">
                <h3 className="text-xl font-black" style={{ color: lightTheme.text }}>
                  الرجاء عدم مغادرة الصفحة
                </h3>
                <p className="text-xs font-bold leading-relaxed" style={{ color: lightTheme.subtext }}>
                  {submittingMessage}
                </p>
              </div>
              <div className="p-3 rounded-2xl border text-[11px] font-bold" style={{ backgroundColor: lightTheme.accentSoft, borderColor: lightTheme.accentSoftBorder, color: lightTheme.accentInk }}>
                تعمل العملية بأمان على خادم المنصة ولن تضيع نتائجك أو خطتك الأسبوعية حتى لو انقطع الاتصال.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
