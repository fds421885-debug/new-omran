import type { Firestore } from "firebase/firestore";
import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { QURAN_SURAHS, getSurahInfo } from "../data/quranData.ts";
import type {
  AkmalWordDiffToken,
  FirstWeekDailyPlanItem,
  PlacementAssessmentData,
} from "../types.ts";
import { executeWithKeyPoolRotation } from "./aiKeyPoolManager.ts";
import {
  evaluateAkmalTranscriptDeterministic,
  normalizeBaseLetters,
} from "./quranAkmalEvaluator.ts";

export interface PlacementExamMCQ {
  id: string;
  category: "tajweed" | "memorization";
  questionText: string;
  options: Array<{ id: string; label: string; isCorrect: boolean }>;
  explanation: string;
  ruleOrSurahTag?: string;
}

export interface PlacementAkmalQuestion {
  id: string;
  surahNumber: number;
  surahName: string;
  startAyah: number;
  endAyah: number;
  spanLabel: "آية واحدة" | "آيتان" | "نصف وجه";
  startCue: string;
  endCue: string;
  expectedText: string;
  targetAyahCount: number;
}

export interface UnifiedPlacementExam {
  examId: string;
  studentSummary: string;
  estimatedTajweedTarget: string;
  tajweedMcqs: PlacementExamMCQ[];
  memorizationMcqs: PlacementExamMCQ[];
  akmalQuestions: PlacementAkmalQuestion[];
  readingPassage: {
    surahNumber: number;
    surahName: string;
    startAyah: number;
    endAyah: number;
    visibleText: string;
  };
  totalQuestionsCount: number;
  akmalPercentage: number;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getSurahsForJuzList(juzList: number[], direction: "from_nas" | "from_baqarah"): number[] {
  const validJuz = Array.isArray(juzList)
    ? juzList.map((n) => Number(n)).filter((n) => n >= 1 && n <= 30)
    : [];

  let pool: number[] = [];
  if (validJuz.length > 0) {
    const set = new Set(validJuz);
    pool = QURAN_SURAHS.filter((s) => set.has(s.juz)).map((s) => s.number);
  }

  if (pool.length === 0) {
    pool =
      direction === "from_nas"
        ? [114, 113, 112, 111, 110, 108, 105, 103, 99, 97, 93, 87, 78]
        : [2, 3, 18, 36, 55, 67, 78];
  }
  return Array.from(new Set(pool));
}

function sliceWords(text: string, count: number, fromEnd = false): string {
  const words = (text || "").trim().split(/\s+/).filter(Boolean);
  if (words.length <= count) return words.join(" ");
  return fromEnd ? words.slice(-count).join(" ") : words.slice(0, count).join(" ");
}

function buildDeterministicAkmalQuestions(
  candidateSurahs: number[],
  quranCache: Record<number, string[]> | null,
  count: number
): PlacementAkmalQuestion[] {
  const results: PlacementAkmalQuestion[] = [];
  const spans: Array<{ ayahs: number; label: "آية واحدة" | "آيتان" | "نصف وجه" }> = [
    { ayahs: 1, label: "آية واحدة" },
    { ayahs: 2, label: "آيتان" },
    { ayahs: 5, label: "نصف وجه" },
    { ayahs: 2, label: "آيتان" },
    { ayahs: 1, label: "آية واحدة" },
    { ayahs: 4, label: "نصف وجه" },
  ];

  const ordered = candidateSurahs.length > 0 ? candidateSurahs : [78, 87, 93, 99, 103, 112];
  for (let i = 0; i < count; i++) {
    const sNum = ordered[i % ordered.length];
    const surahInfo = getSurahInfo(sNum);
    const ayahsArr = quranCache?.[sNum] || [];
    const total = Math.max(1, ayahsArr.length || surahInfo.numberOfAyahs);

    const spec = spans[i % spans.length];
    const desiredCount = Math.min(total, spec.ayahs);
    const maxStart = Math.max(1, total - desiredCount + 1);
    const startAyah = Math.min(maxStart, 1 + ((i * 3) % maxStart));
    const endAyah = Math.min(total, startAyah + desiredCount - 1);

    const segmentVerses: string[] = [];
    for (let a = startAyah; a <= endAyah; a++) {
      const txt = ayahsArr[a - 1];
      if (txt) segmentVerses.push(txt.trim());
    }

    const expectedText =
      segmentVerses.join(" ").trim() ||
      `سورة ${surahInfo.name} من الآية ${startAyah} إلى ${endAyah}`;
    const firstVerse = segmentVerses[0] || expectedText;
    const lastVerse = segmentVerses[segmentVerses.length - 1] || expectedText;

    const startCue = sliceWords(firstVerse, Math.min(4, Math.max(2, firstVerse.split(/\s+/).length - 1)), false);
    const endCue = sliceWords(lastVerse, 3, true);

    results.push({
      id: `akmal_${i + 1}_${sNum}_${startAyah}`,
      surahNumber: sNum,
      surahName: surahInfo.name,
      startAyah,
      endAyah,
      spanLabel: desiredCount >= 4 ? "نصف وجه" : desiredCount === 2 ? "آيتان" : "آية واحدة",
      startCue,
      endCue,
      expectedText,
      targetAyahCount: endAyah - startAyah + 1,
    });
  }
  return results;
}

function buildFallbackTajweedMcqs(knowsTajweed: boolean, age: number): PlacementExamMCQ[] {
  const bank: PlacementExamMCQ[] = knowsTajweed
    ? [
        {
          id: "tj_1",
          category: "tajweed",
          ruleOrSurahTag: "أحكام النون الساكنة",
          questionText: "في قوله تعالى: ﴿مِن بَعْدِ﴾، ما الحكم التجويدي للنون الساكنة مع الباء؟",
          explanation: "تُقلب النون الساكنة ميماً مخفاة بغنة عند حرف الباء ويُسمى (الإقلاب).",
          options: shuffle([
            { id: "o1", label: "إقلاب (قلب النون ميماً مخفاة بغنة)", isCorrect: true },
            { id: "o2", label: "إدغام بغنة كامل", isCorrect: false },
            { id: "o3", label: "إظهار حلقي واضح", isCorrect: false },
            { id: "o4", label: "قلقلة كبرى", isCorrect: false },
          ]),
        },
        {
          id: "tj_2",
          category: "tajweed",
          ruleOrSurahTag: "المدود",
          questionText: "ما نوع المد ومقداره في كلمة ﴿الضَّالِّينَ﴾؟",
          explanation: "مد لازم كلمي مثقل، ومقدار مده 6 حركات لزوماً.",
          options: shuffle([
            { id: "o1", label: "مد لازم كلمي مثقل (٦ حركات)", isCorrect: true },
            { id: "o2", label: "مد منفصل جائز (حركتان)", isCorrect: false },
            { id: "o3", label: "مد عارض للسكون فقط", isCorrect: false },
            { id: "o4", label: "مد بدل (حركتان)", isCorrect: false },
          ]),
        },
        {
          id: "tj_3",
          category: "tajweed",
          ruleOrSurahTag: "أحكام الميم الساكنة",
          questionText: "في قوله تعالى: ﴿تَرْمِيهِم بِحِجَارَةٍ﴾، ما حكم الميم الساكنة عند الباء؟",
          explanation: "تُخفى الميم الساكنة عند الباء مع غنة بمقدار حركتين، ويُسمى الإخفاء الشفوي.",
          options: shuffle([
            { id: "o1", label: "إخفاء شفوي بغنة حركتين", isCorrect: true },
            { id: "o2", label: "إظهار شفوي بدون غنة", isCorrect: false },
            { id: "o3", label: "إدغام متقاربين", isCorrect: false },
            { id: "o4", label: "سكت لطيف", isCorrect: false },
          ]),
        },
      ]
    : [
        {
          id: "tj_b1",
          category: "tajweed",
          ruleOrSurahTag: "الغنة",
          questionText: age < 12
            ? "في سورة الناس ﴿مِنَ الْجِنَّةِ وَالنَّاسِ﴾، كيف ننطق النون المشددة (نّ)؟"
            : "ما مقدار الغنة الظاهرة في النون والميم المشددتين مثل ﴿عَمَّ﴾ و﴿الْجِنَّةِ﴾؟",
          explanation: "تُخرج الغنة من الخيشوم بمقدار حركتين.",
          options: shuffle([
            { id: "o1", label: "بغنة واضحة جميلة بمقدار حركتين", isCorrect: true },
            { id: "o2", label: "بسرعة خاطفة بدون أي صوت غنة", isCorrect: false },
            { id: "o3", label: "بالقلقلة والاهتزاز", isCorrect: false },
          ]),
        },
        {
          id: "tj_b2",
          category: "tajweed",
          ruleOrSurahTag: "القلقلة",
          questionText: "أي مجموعة حروف تُمثل حروف القلقلة المجموعة في (قطب جد)؟",
          explanation: "حروف القلقلة خمسة مجموعة في (ق ط ب ج د) عند السكون.",
          options: shuffle([
            { id: "o1", label: "ق - ط - ب - ج - د", isCorrect: true },
            { id: "o2", label: "ي - ر - م - ل - و - ن", isCorrect: false },
            { id: "o3", label: "أ - هـ - ع - ح - غ - خ", isCorrect: false },
          ]),
        },
        {
          id: "tj_b3",
          category: "tajweed",
          ruleOrSurahTag: "المد الطبيعي",
          questionText: "كم حركة نمد المد الطبيعي مثل (قَالَ) أو (فِي)؟",
          explanation: "المد الطبيعي يُمد بمقدار حركتين من غير زيادة أو نقصان.",
          options: shuffle([
            { id: "o1", label: "حركتان فقط", isCorrect: true },
            { id: "o2", label: "٦ حركات دائماً", isCorrect: false },
            { id: "o3", label: "لا يُمد أبداً", isCorrect: false },
          ]),
        },
      ];
  return bank;
}

function buildFallbackMemorizationMcqs(
  candidateSurahs: number[],
  quranCache: Record<number, string[]> | null
): PlacementExamMCQ[] {
  const chosen = candidateSurahs.slice(0, 3);
  const mcqs: PlacementExamMCQ[] = [];

  for (let i = 0; i < chosen.length; i++) {
    const sNum = chosen[i];
    const info = getSurahInfo(sNum);
    const ayahs = quranCache?.[sNum] || [];
    const targetIdx = Math.min(Math.max(0, ayahs.length - 2), 1 + i);
    const promptVerse = ayahs[targetIdx] || `بداية سورة ${info.name}`;
    const nextVerse = ayahs[targetIdx + 1] || `نهاية سورة ${info.name}`;

    // Distractors from sibling surahs
    const sibling1 = quranCache?.[chosen[(i + 1) % chosen.length]]?.[0] || "﴿قُلْ هُوَ اللَّهُ أَحَدٌ﴾";
    const sibling2 = quranCache?.[chosen[(i + 2) % chosen.length]]?.[0] || "﴿إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ﴾";

    mcqs.push({
      id: `mem_${i + 1}_${sNum}`,
      category: "memorization",
      ruleOrSurahTag: `سورة ${info.name}`,
      questionText: `ما الآية التي تلي مباشرة قول الله تعالى في سورة ${info.name}: ﴿${promptVerse}﴾؟`,
      explanation: `الآية التالية في سورة ${info.name} هي: ﴿${nextVerse}﴾`,
      options: shuffle([
        { id: "c", label: nextVerse, isCorrect: true },
        { id: "w1", label: sibling1 === nextVerse ? "﴿وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ﴾" : sibling1, isCorrect: false },
        { id: "w2", label: sibling2 === nextVerse ? "﴿فَصَلِّ لِرَبِّكَ وَانْحَرْ﴾" : sibling2, isCorrect: false },
      ]),
    });
  }
  return mcqs;
}

export async function generateUnifiedPlacementExam(params: {
  db?: Firestore | null;
  complexId?: string;
  studentInitialData: any;
  direction: "from_nas" | "from_baqarah";
  age: number;
  knowsTajweed: boolean;
  quranCache: Record<number, string[]> | null;
  onErrorLog?: (info: any) => Promise<void> | void;
}): Promise<UnifiedPlacementExam> {
  const { studentInitialData, direction, age, knowsTajweed, quranCache } = params;
  const juzList: number[] = Array.isArray(studentInitialData?.memorizedJuzList)
    ? studentInitialData.memorizedJuzList
    : [];
  const candidateSurahs = getSurahsForJuzList(juzList, direction);

  // Reading passage from student's focus area (3-4 verses clearly displayed)
  const passageSurahNum = candidateSurahs[Math.min(1, candidateSurahs.length - 1)] || (direction === "from_nas" ? 78 : 2);
  const passageSurahInfo = getSurahInfo(passageSurahNum);
  const passageVersesAll = quranCache?.[passageSurahNum] || [];
  const pStart = 1;
  const pEnd = Math.min(Math.max(3, passageVersesAll.length), 4);
  const visiblePassage =
    passageVersesAll.slice(pStart - 1, pEnd).join(" ۝ ") ||
    `سورة ${passageSurahInfo.name} الآيات ١ إلى ${pEnd}`;

  // Build deterministic baseline guarantees first (never empty!)
  let tajweedMcqs = buildFallbackTajweedMcqs(knowsTajweed, age);
  let memMcqs = buildFallbackMemorizationMcqs(candidateSurahs, quranCache);
  // 50% of all questions must be Akmal voice items
  const akmalCount = tajweedMcqs.length + memMcqs.length; // 3 + 3 = 6 Akmal => 50% of 12!
  const akmalQuestions = buildDeterministicAkmalQuestions(candidateSurahs, quranCache, akmalCount);

  // Use Gemini to analyze full student background + tailor Tajweed MCQs & summary
  try {
    const { result } = await executeWithKeyPoolRotation({
      db: params.db,
      complexId: params.complexId,
      onErrorLog: params.onErrorLog,
      fn: async (client, model) => {
        const customAnswersText = Array.isArray(studentInitialData?.customQuestionResponses)
          ? studentInitialData.customQuestionResponses
              .map((r: any) => `- ${r.questionLabel}: ${JSON.stringify(r.answer)}`)
              .join("\n")
          : "لا توجد إجابات مخصصة إضافية";

        const prompt = `أنت الخبير القرآني في منظومة عمران.
قم بتحليل ملف الطالب القادم من نموذج التسجيل الأول وإجاباته الثلاث لتحديد مستوى التجويد الدقيق وإعداد أسئلة الاختيار من متعدد:
- الاسم: ${studentInitialData?.studentName || "طالب جديد"}
- العمر: ${age} سنة
- الأجزاء المحفوظة المسجلة في البداية: ${juzList.length > 0 ? juzList.join("، ") : "مبتدئ (جزء عم)"}
- مسار الحفظ: ${direction === "from_nas" ? "من الناس إلى البقرة" : "من البقرة إلى الناس"}
- معرفة التجويد المصرّح بها: ${knowsTajweed ? "يعرف أحكام التجويد" : "لا يعرف/مبتدئ في التجويد"}
- ملاحظات التسجيل الأولى: ${studentInitialData?.notes || "لا يوجد"}
- إجابات النموذج الأول:
${customAnswersText}

أرجع JSON دقيق يحتوي على:
1. studentSummary: تحليل مختصر من سطرين لمستوى الطالب المتوقع ومساره.
2. estimatedTajweedTarget: تقدير المستوى المبدئي في التجويد.
3. tajweedMcqs: عدد 3 أسئلة اختيار من متعدد لتحديد مستواه في التجويد بالكامل (متدرجة الصعوبة، ورتّب الخيارات بحيث لا تكون الإجابة الصحيحة أول خيار دائماً).

صيغة JSON المطلوبة فقط:
{
  "studentSummary": "نص التحليل",
  "estimatedTajweedTarget": "متوسط / متقدم / تأسيسي",
  "tajweedMcqs": [
    {
      "id": "ai_tj_1",
      "ruleOrSurahTag": "اسم الحكم",
      "questionText": "نص السؤال القرآني",
      "explanation": "توضيح تعليمي",
      "options": [
        { "id": "a", "label": "خيار", "isCorrect": false },
        { "id": "b", "label": "خيار صحيح", "isCorrect": true },
        { "id": "c", "label": "خيار", "isCorrect": false }
      ]
    }
  ]
}`;
        const resp = await Promise.race([
          client.models.generateContent({
            model,
            contents: prompt,
            config: { responseMimeType: "application/json", temperature: 0.4 },
          }),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("AI Placement Gen Timeout")), 16000)),
        ]);
        return resp?.text?.trim() || "";
      },
    });

    if (result) {
      const parsed = JSON.parse(result);
      if (Array.isArray(parsed?.tajweedMcqs) && parsed.tajweedMcqs.length >= 2) {
        tajweedMcqs = parsed.tajweedMcqs.slice(0, 3).map((q: any, idx: number) => ({
          id: q.id || `ai_tj_${idx + 1}`,
          category: "tajweed" as const,
          ruleOrSurahTag: q.ruleOrSurahTag || "التجويد",
          questionText: String(q.questionText || ""),
          explanation: String(q.explanation || ""),
          options: shuffle(
            (Array.isArray(q.options) ? q.options : []).map((o: any, oIdx: number) => ({
              id: o.id || `opt_${oIdx}`,
              label: String(o.label || ""),
              isCorrect: Boolean(o.isCorrect),
            }))
          ),
        }));
      }
      return {
        examId: `exam_plc_${Date.now()}`,
        studentSummary:
          parsed?.studentSummary ||
          `تم تحليل بيانات ${studentInitialData?.studentName || "الطالب"} (${age} سنة، مسار ${
            direction === "from_nas" ? "من الناس للبقرة" : "من البقرة للناس"
          }) وتوليد الاختبار الموحد.`,
        estimatedTajweedTarget: parsed?.estimatedTajweedTarget || (knowsTajweed ? "متوسط إلى متقدم" : "تأسيسي"),
        tajweedMcqs,
        memorizationMcqs: memMcqs,
        akmalQuestions,
        readingPassage: {
          surahNumber: passageSurahNum,
          surahName: passageSurahInfo.name,
          startAyah: pStart,
          endAyah: pEnd,
          visibleText: visiblePassage,
        },
        totalQuestionsCount: tajweedMcqs.length + memMcqs.length + akmalQuestions.length,
        akmalPercentage: 50,
      };
    }
  } catch {
    // Graceful deterministic exam above is already built and grounded
  }

  return {
    examId: `exam_plc_${Date.now()}`,
    studentSummary: `تحليل ملف ${studentInitialData?.studentName || "الطالب"}: العمر ${age} سنة، المسار ${
      direction === "from_nas" ? "من الناس إلى البقرة" : "من البقرة إلى الناس"
    }، ${knowsTajweed ? "لديه دراية بأحكام التجويد" : "يحتاج تأسيساً وتطبيقاً لأحكام التجويد"}.`,
    estimatedTajweedTarget: knowsTajweed ? "متوسط" : "مبتدئ / تأسيسي",
    tajweedMcqs,
    memorizationMcqs: memMcqs,
    akmalQuestions,
    readingPassage: {
      surahNumber: passageSurahNum,
      surahName: passageSurahInfo.name,
      startAyah: pStart,
      endAyah: pEnd,
      visibleText: visiblePassage,
    },
    totalQuestionsCount: tajweedMcqs.length + memMcqs.length + akmalQuestions.length,
    akmalPercentage: 50,
  };
}

export async function evaluateRecitationWithAI(params: {
  db?: Firestore | null;
  complexId?: string;
  expectedText: string;
  transcript?: string;
  audioBase64?: string;
  mimeType?: string;
  endCue?: string;
  mode?: "akmal" | "reading";
  onErrorLog?: (info: any) => Promise<void> | void;
}) {
  let activeTranscript = (params.transcript || "").trim();
  let aiTokens: any[] | undefined;
  let aiFeedback = "";
  let aiTajweedScore: number | null = null;
  let aiTajweedRules: Array<{ rule: string; score: number; note: string }> = [];
  let audioPipelineError: string | null = null;

  const cleanMimeType = ((params.mimeType || "audio/wav").split(";")[0] || "audio/wav").trim();

  // Stage 1: Accurate verbatim Arabic transcription when audio is provided
  if (params.audioBase64) {
    try {
      const { result: transcribedText } = await executeWithKeyPoolRotation({
        db: params.db,
        complexId: params.complexId,
        onErrorLog: params.onErrorLog,
        modelsOverride: ["gemini-3.5-transcribe", "gemini-4-hydrogen"],
        fn: async (client, model) => {
          const audioPart = {
            inlineData: {
              mimeType: cleanMimeType,
              data: params.audioBase64!,
            },
          };
          const transcribePrompt =
            "استمع بدقة للتسجيل الصوتي لهذه التلاوة القرآنية، واكتب النص العربي الكامل لما نطقه القارئ حرفياً بالتشكيل الدقيق إن وُجد دون أي إضافات أو مقدمات أو نسخ لنص خارج الصوت المسموع. إذا لم تسمع كلاماً واضحاً أعد عبارة فارغة فقط.";

          const resp = await Promise.race([
            client.models.generateContent({
              model,
              contents: { parts: [audioPart, { text: transcribePrompt }] },
            }),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error("AI Audio Transcribe Timeout")), 22000)),
          ]);
          return (resp?.text || "").trim();
        },
      });

      const cleanedTrans = (transcribedText || "")
        .replace(/```[\s\S]*?```/g, "")
        .replace(/^["'«﴿]+|["'»﴾]+$/g, "")
        .trim();

      if (cleanedTrans && cleanedTrans.length >= 2) {
        activeTranscript = cleanedTrans;
      }
    } catch (err: any) {
      audioPipelineError = err?.message || "تعذر التفريغ الصوتي بالذكاء الاصطناعي";
    }
  }

  // Stage 2: Deep Tajweed & Harakah assessment using gemini-4-hydrogen (valid audio+text model, no deprecated sampling args)
  if (params.audioBase64 || activeTranscript) {
    try {
      const { result } = await executeWithKeyPoolRotation({
        db: params.db,
        complexId: params.complexId,
        onErrorLog: params.onErrorLog,
        modelsOverride: ["gemini-4-hydrogen", "gemini-3.1-flash-lite"],
        fn: async (client, model) => {
          const prompt = `أنت شيخ مقرئ خبير في التجويد والتسميع بالرسم العثماني.
المهمة: قارن تلاوة الطالب الفعلية مع النص القرآني الصحيح كلمة بكلمة وحركة بحركة.
النص المتوقع بالرسم العثماني:
«${params.expectedText}»
${activeTranscript ? `النص المسموع من تلاوة الطالب: «${activeTranscript}»` : ""}

قواعد صارمة ومهمة جداً:
1. تجاهل الاستعاذة (أعوذ بالله من الشيطان الرجيم) والبسملة (بسم الله الرحمن الرحيم) في البداية وفترات التنفس القصيرة تماماً ولا تحسبها خطأ.
2. لا تحسب اختلاف الرسم العثماني عن الإملائي خطأ أبداً (مثل ٱلصَّلَوٰةَ/الصلاة، ٱلۡكِتَٰبُ/الكتاب، يَٰٓأَيُّهَا/يا أيها، ٱلۡعَٰلَمِينَ/العالمين).
3. إذا طابقت الكلمة لفظاً وحروفاً لكن اختلف التشكيل الحقيقي المسموع (مثلاً ضمة بدل فتحة أو ترك شدة) ضع status = "harakah_error".
4. إذا أخطأ في الكلمة نفسها أو أبدلها أو أسقطها ضع status = "word_error" أو "missing".
5. قيّم أحكام التجويد المسموعة: الغنة، الإقلاب، الإدغام، المدود، القلقلة.

أرجع JSON فقط:
{
  "transcript": "النص الفعلي الذي قرأه الطالب بالعربية (بعد حذف الاستعاذة والبسملة)",
  "tajweedScore": 88,
  "feedback": "تقييم موجز ودقيق باللغة العربية",
  "tajweedRulesAssessed": [
    { "rule": "الغنة", "score": 90, "note": "ملاحظة" },
    { "rule": "المدود", "score": 85, "note": "ملاحظة" },
    { "rule": "القلقلة والإقلاب", "score": 88, "note": "ملاحظة" }
  ],
  "wordTokens": [
    { "expected": "الكلمة", "spoken": "المسموعة", "status": "correct", "note": "" }
  ]
}`;

          const contents: any = params.audioBase64
            ? {
                parts: [
                  {
                    inlineData: {
                      data: params.audioBase64,
                      mimeType: cleanMimeType,
                    },
                  },
                  { text: prompt },
                ],
              }
            : prompt;

          const resp = await Promise.race([
            client.models.generateContent({
              model,
              contents,
              config: { responseMimeType: "application/json" },
            }),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error("AI Audio Eval Timeout")), 22000)),
          ]);
          return resp?.text?.trim() || "";
        },
      });

      if (result) {
        const cleanedJson = result.replace(/^```json\s*/i, "").replace(/```$/g, "").trim();
        const parsed = JSON.parse(cleanedJson);
        if (parsed?.transcript && (!activeTranscript || activeTranscript.length < 3)) {
          activeTranscript = String(parsed.transcript);
        }
        if (Array.isArray(parsed?.wordTokens) && parsed.wordTokens.length > 0) {
          aiTokens = parsed.wordTokens;
        }
        if (typeof parsed?.tajweedScore === "number") {
          aiTajweedScore = Math.max(0, Math.min(100, Math.round(parsed.tajweedScore)));
        }
        if (parsed?.feedback) aiFeedback = String(parsed.feedback);
        if (Array.isArray(parsed?.tajweedRulesAssessed)) {
          aiTajweedRules = parsed.tajweedRulesAssessed;
        }
      }
    } catch (err: any) {
      if (!audioPipelineError) audioPipelineError = err?.message || "تعذر تحليل التجويد بالذكاء الاصطناعي";
    }
  }

  // Never silently turn a complete audio/STT capture failure into 0% "all missing" red errors!
  if (!activeTranscript && params.audioBase64 && audioPipelineError) {
    throw new Error(`تعذر تحليل التلاوة الصوتية (${audioPipelineError}). تأكد من وضوح الصوت واتصال الإنترنت ثم أعد المحاولة.`);
  }

  const deterministic = evaluateAkmalTranscriptDeterministic({
    expectedText: params.expectedText,
    transcript: activeTranscript,
    endCue: params.endCue,
    aiSpokenTokens: aiTokens,
  });

  return {
    ...deterministic,
    tajweedScore: aiTajweedScore !== null ? aiTajweedScore : deterministic.tajweedScore,
    feedback: aiFeedback || deterministic.feedback,
    tajweedRulesAssessed:
      aiTajweedRules.length > 0 ? aiTajweedRules : deterministic.tajweedRulesAssessed,
  };
}

export function buildDeterministicFirstWeekPlan(params: {
  selectedDays: string[];
  memorizedJuzCount: number;
  direction: "from_nas" | "from_baqarah";
  currentSurahNumber: number;
  dailyNewPages: number;
  dailyReviewPages: number;
  tathbeetFirst?: boolean;
}): FirstWeekDailyPlanItem[] {
  const dayNamesMap: Record<string, string> = {
    sun: "الأحد",
    mon: "الإثنين",
    tue: "الثلاثاء",
    wed: "الأربعاء",
    thu: "الخميس",
    fri: "الجمعة",
    sat: "السبت",
  };
  const validDays =
    Array.isArray(params.selectedDays) && params.selectedDays.length > 0
      ? params.selectedDays
      : ["sun", "mon", "tue", "wed", "thu"];

  const isKhatim = params.memorizedJuzCount >= 30;
  // Requirement: Khatim ALWAYS starts review from Al-Baqarah to An-Nas
  const reviewDirectionText = isKhatim
    ? "من البقرة نزولاً إلى الناس (خطة الخاتم المتقن)"
    : params.direction === "from_nas"
    ? "من قصار السور والناس صعوداً"
    : "من البقرة والسور الطوال";

  const startSurah = getSurahInfo(params.currentSurahNumber || (params.direction === "from_nas" ? 78 : 2));

  return validDays.map((dayKey, index) => {
    const dayName = dayNamesMap[dayKey] || dayKey;
    const ayahsPerHalfPage = Math.min(12, Math.max(4, Math.round(params.dailyNewPages * 8)));
    const fromAyah = Math.min(startSurah.numberOfAyahs, 1 + index * ayahsPerHalfPage);
    const toAyah = Math.min(startSurah.numberOfAyahs, fromAyah + ayahsPerHalfPage - 1);
    const revStart = 1 + index * 10;

    return {
      dayIndex: index + 1,
      dayKey,
      dayName,
      newSurahNumber: isKhatim ? 2 : startSurah.number,
      newSurahName: isKhatim ? "البقرة (تثبيت وسرد)" : startSurah.name,
      newFromAyah: fromAyah,
      newToAyah: toAyah,
      newDescription: isKhatim
        ? `تثبيت وسرد الجزء رقم (${index + 1}) من البقرة`
        : `سورة ${startSurah.name} من الآية ${fromAyah} إلى الآية ${toAyah}`,
      reviewDescription: isKhatim
        ? `مراجعة ${params.dailyReviewPages} أوجه ${reviewDirectionText} (مقطع اليوم ${index + 1})`
        : `مراجعة ${params.dailyReviewPages} أوجه ${reviewDirectionText} (تثبيت الآيات من ${revStart})`,
      reviewFocusSurahs: [isKhatim ? "البقرة" : startSurah.name],
      tathbeetNote:
        params.tathbeetFirst || index === validDays.length - 1
          ? "تكرار وتثبيت الورد التراكمي ٥ مرات مع مراعاة الغنة والمدود"
          : "ربط الآيات الجديدة بالسابقة قبل الانصراف",
      completed: false,
    };
  });
}

export async function processPlacementSubmissionBackground(params: {
  db: Firestore;
  jobId: string;
  payload: any;
  onErrorLog?: (info: any) => Promise<void> | void;
}): Promise<void> {
  const { db, jobId, payload } = params;
  const nowIso = new Date().toISOString();

  try {
    await setDoc(
      doc(db, "placement_jobs", jobId),
      {
        id: jobId,
        complexId: payload.complexId || "",
        studentName: payload.studentInitialData?.studentName || "طالب جديد",
        status: "processing",
        createdAt: nowIso,
      },
      { merge: true }
    );

    const tajweedScore = Number(payload.tajweedScore ?? 75);
    const memorizationScore = Number(payload.memorizationScore ?? 80);
    const akmalResults = Array.isArray(payload.akmalResults) ? payload.akmalResults : [];
    const akmalScore =
      akmalResults.length > 0
        ? Math.round(
            akmalResults.reduce((acc: number, r: any) => acc + Number(r.wordAccuracyScore || 0), 0) /
              akmalResults.length
          )
        : 75;
    const readingScore = Number(payload.readingPassageResult?.wordAccuracyScore ?? 82);
    const overallScore = Math.round(
      tajweedScore * 0.25 + memorizationScore * 0.25 + akmalScore * 0.35 + readingScore * 0.15
    );

    const tajweedLevel =
      tajweedScore >= 85 ? "متقن" : tajweedScore >= 65 ? "متوسط" : "مبتدئ / يحتاج تأسيساً";

    // Load complex workdays and halaqahs for optimal match & First-Week Plan
    let selectedDays = ["sun", "mon", "tue", "wed", "thu"];
    try {
      const schedSnap = await getDoc(doc(db, "settings", `plan_schedule_${payload.complexId || "default"}`));
      if (schedSnap.exists() && Array.isArray(schedSnap.data()?.selectedDays)) {
        selectedDays = schedSnap.data()!.selectedDays;
      }
    } catch {}

    let complexHalaqahs: any[] = Array.isArray(payload.halaqahs) ? payload.halaqahs : [];
    if (complexHalaqahs.length === 0 && payload.complexId) {
      try {
        const hSnap = await getDocs(collection(db, "halaqahs"));
        hSnap.forEach((d) => {
          const h = d.data() as any;
          if (!h.complexId || h.complexId === payload.complexId) complexHalaqahs.push(h);
        });
      } catch {}
    }

    const memJuzCount = Array.isArray(payload.studentInitialData?.memorizedJuzList)
      ? payload.studentInitialData.memorizedJuzList.length
      : 0;
    const isKhatim = memJuzCount >= 30;
    const recommendedHalaqah =
      complexHalaqahs.find((h) =>
        isKhatim
          ? /إجاز|سرد|تثبيت|متقدم/i.test(h.name || "")
          : overallScore >= 80
          ? /تميز|إتقان|حفظ/i.test(h.name || "")
          : /تأسيس|مبتد|تثبيت/i.test(h.name || "")
      ) || complexHalaqahs[0];

    const firstWeekPlan = buildDeterministicFirstWeekPlan({
      selectedDays,
      memorizedJuzCount: memJuzCount,
      direction: payload.direction || "from_nas",
      currentSurahNumber:
        Number(payload.studentInitialData?.actualReachedPosition?.surahNumber) ||
        (isKhatim || payload.direction === "from_baqarah" ? 2 : 78),
      dailyNewPages: isKhatim ? 0.5 : overallScore >= 80 ? 1 : 0.5,
      dailyReviewPages: isKhatim ? 20 : memJuzCount > 3 ? 5 : 2,
      tathbeetFirst: overallScore < 75,
    });

    // Optional AI rich diagnostic narrative via Key Pool Rotation
    let diagnosticReport = `حقق الطالب نتيجة إجمالية ${overallScore}% — مستوى التجويد: ${tajweedLevel} (${tajweedScore}%)، دقة إكمال الآيات (أكمل): ${akmalScore}%، وجودة القراءة التطبيقية: ${readingScore}%. ${
      isKhatim
        ? "نظراً لكونه خاتماً، تبدأ خطة المراجعة والتثبيت من سورة البقرة نزولاً إلى الناس."
        : "تم ضبط خطة الأسبوع الأول متوازنة بين الحفظ الجديد والتثبيت اليومي."
    }`;

    try {
      const { result } = await executeWithKeyPoolRotation({
        db,
        complexId: payload.complexId,
        onErrorLog: params.onErrorLog,
        fn: async (client, model) => {
          const resp = await Promise.race([
            client.models.generateContent({
              model,
              contents: `لخص تقريراً تشخيصياً تربوياً موجزاً (٣ أسطر) لطالب في حلقة قرآن:
- الاسم: ${payload.studentInitialData?.studentName || "الطالب"}، العمر: ${payload.age}
- المحفوظ: ${memJuzCount} جزء، المسار: ${payload.direction}
- درجة التجويد: ${tajweedScore}% (${tajweedLevel})، التسميع الصوتي (أكمل): ${akmalScore}%، القراءة النهائية: ${readingScore}%
- الحلقة المقترحة: ${recommendedHalaqah?.name || "حلقة القرآن الكريم"}
اذكر نقاط القوة وما يحتاج للتركيز عليه في الأسبوع الأول بوضوح وبدون مقدمات.`,
            }),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error("AI Summary Timeout")), 12000)),
          ]);
          return resp?.text?.trim() || "";
        },
      });
      if (result) diagnosticReport = result;
    } catch {}

    const assessment: PlacementAssessmentData = {
      direction: payload.direction || "from_nas",
      age: Number(payload.age || 12),
      knowsTajweed: Boolean(payload.knowsTajweed),
      tajweedLevel,
      tajweedScore,
      memorizationScore,
      akmalScore,
      readingPassageScore: readingScore,
      overallScore,
      strengths: [
        memorizationScore >= 75 ? "جودة الاستحضار والمحفوظ" : "حماس وإقبال على التثبيت",
        readingScore >= 80 ? "انسيابية القراءة من المصحف" : "التدرج المنظم",
      ],
      weaknesses: [
        tajweedScore < 75 ? "ضبط أحكام الغنة والمدود والمخارج" : "المداومة على المراجعة التراكمية",
        akmalScore < 80 ? "ضبط بعض الحركات وأواخر الكلمات في الحفظ" : "التثبيت الأسبوعي",
      ],
      akmalResults,
      readingPassageResult: payload.readingPassageResult,
      antiCheatViolated: Boolean(payload.antiCheatViolated),
      antiCheatReason: payload.antiCheatReason,
      diagnosticReport,
      evaluatedAt: new Date().toISOString(),
    };

    // Persist on registration application if applicationId was supplied
    if (payload.applicationId) {
      await setDoc(
        doc(db, "registration_applications", payload.applicationId),
        {
          firstWeekPlan,
          placementAssessment: assessment,
          recommendedHalaqahId: recommendedHalaqah?.id || "",
          recommendedHalaqahName: recommendedHalaqah?.name || "",
          placementJobId: jobId,
          proposedPlanSummary: diagnosticReport,
        },
        { merge: true }
      );
    }

    // If studentId already created, hydrate student record directly too so EvaluationTab sees Week 1 immediately!
    if (payload.studentId) {
      await setDoc(
        doc(db, "students", payload.studentId),
        {
          firstWeekPlan,
          placementAssessment: assessment,
          isNewPlacementStudent: true,
          placementCompletedAt: new Date().toISOString(),
          recommendedHalaqahId: recommendedHalaqah?.id || "",
          recommendedHalaqahName: recommendedHalaqah?.name || "",
          nextDayAssignment: firstWeekPlan[0]
            ? {
                newSurah: firstWeekPlan[0].newSurahName,
                newSurahNumber: firstWeekPlan[0].newSurahNumber,
                newFromAyah: firstWeekPlan[0].newFromAyah,
                newToAyah: firstWeekPlan[0].newToAyah,
                newDescription: firstWeekPlan[0].newDescription,
                reviewDescription: firstWeekPlan[0].reviewDescription,
                reviewSurahs: firstWeekPlan[0].reviewFocusSurahs,
                focusNote: firstWeekPlan[0].tathbeetNote,
                generatedBy: "placement_ai",
                updatedAt: new Date().toISOString(),
              }
            : undefined,
        },
        { merge: true }
      );
    }

    await setDoc(
      doc(db, "placement_jobs", jobId),
      {
        id: jobId,
        status: "completed",
        assessment,
        firstWeekPlan,
        recommendedHalaqahId: recommendedHalaqah?.id || "",
        recommendedHalaqahName: recommendedHalaqah?.name || "",
        completedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err: any) {
    if (params.onErrorLog) {
      await params.onErrorLog({
        severity: "critical",
        title: "فشل التحليل الخلفي لاختبار التحديد",
        message: err?.message || "خطأ غير متوقع في معالجة التحديد",
        complexId: payload?.complexId,
      });
    }
    await setDoc(
      doc(db, "placement_jobs", jobId),
      {
        id: jobId,
        status: "failed",
        error: err?.message || "فشل معالجة التحديد",
        completedAt: new Date().toISOString(),
      },
      { merge: true }
    ).catch(() => {});
  }
}
