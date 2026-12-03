import type { AkmalWordDiffToken } from "../types.ts";

export interface AkmalEvaluationResult {
  tokens: AkmalWordDiffToken[];
  cleanedTranscript: string;
  wordAccuracyScore: number;
  harakahAccuracyScore: number;
  tajweedScore: number;
  reachedEnd: boolean;
  completionRatio: number;
  feedback: string;
  tajweedRulesAssessed: Array<{ rule: string; score: number; note: string }>;
}

const ARABIC_DIACRITICS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const HARAKAH_CHARS = /[\u064B-\u0655\u0670]/g;

/** Strip non-spoken Quranic pause marks while keeping pronunciation diacritics */
export function normalizeForHarakahCheck(input: string): string {
  return (input || "")
    .replace(/[\u06D6-\u06ED\u0610-\u061A\u0640\u06DD\u06DE\u06E9\u200B-\u200F\uFEFF]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[^\u0621-\u064A\u064B-\u0655\u0670\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Strip all diacritics and normalize hamza/alef variants for base-consonant comparison */
export function normalizeBaseLetters(input: string): string {
  return normalizeForHarakahCheck(input)
    .replace(ARABIC_DIACRITICS_RE, "")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
}

/** Remove optional Isti'adha and leading Basmalah unless Basmalah is expected in text */
export function stripLeadingIstiadhaAndBasmalah(transcript: string, expectedText: string): string {
  let clean = (transcript || "").trim();
  if (!clean) return "";

  const expectedBase = normalizeBaseLetters(expectedText);
  const expectedStartsWithBasmalah = expectedBase.startsWith("بسم الله الرحمن الرحيم");

  const tokens = clean.split(/\s+/).filter(Boolean);
  const baseTokens = tokens.map((t) => normalizeBaseLetters(t));

  let startIdx = 0;

  // Strip Isti'adha: أعوذ بالله من الشيطان الرجيم
  if (
    startIdx < baseTokens.length &&
    (baseTokens[startIdx] === "اعوذ" || baseTokens[startIdx] === "اعود")
  ) {
    let probe = startIdx;
    const istiadhaWords = ["اعوذ", "اعود", "بالله", "من", "الشيطان", "شيطان", "الرجيم", "رجيم"];
    while (probe < baseTokens.length && probe < startIdx + 6 && istiadhaWords.includes(baseTokens[probe])) {
      probe++;
    }
    if (probe > startIdx + 1) {
      startIdx = probe;
    }
  }

  // Strip Basmalah: بسم الله الرحمن الرحيم (only if not part of expected text like Fatiha 1)
  if (
    !expectedStartsWithBasmalah &&
    startIdx + 2 < baseTokens.length &&
    baseTokens[startIdx] === "بسم" &&
    (baseTokens[startIdx + 1] === "الله" || baseTokens[startIdx + 1] === "لله")
  ) {
    let probe = startIdx + 2;
    while (probe < baseTokens.length && probe < startIdx + 5 && ["الرحمن", "الرحيم"].includes(baseTokens[probe])) {
      probe++;
    }
    startIdx = probe;
  }

  return tokens.slice(startIdx).join(" ").trim();
}

function similarityRatio(a: string, b: string): number {
  if (a === b) return 1;
  if (!a || !b) return 0;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;

  // Simple Levenshtein distance for short Arabic word matching
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return 1 - dp[a.length][b.length] / maxLen;
}

function hasExplicitDiacritics(word: string): boolean {
  return HARAKAH_CHARS.test(word);
}

function extractHarakahSignature(word: string): string {
  const norm = normalizeForHarakahCheck(word);
  // Keep only core vowels (fatha, damma, kasra, shadda, sukun, tanween)
  return (norm.match(/[\u064B-\u0652\u0670]/g) || []).join("");
}

/**
 * Compare student's recitation transcript word-by-word against Uthmanic expected text.
 * - Base letters match & harakah match (or STT didn't output diacritics) -> 'correct'
 * - Base letters match & explicit harakah differs -> 'harakah_error' (YELLOW)
 * - Word differs or wrong -> 'word_error' (RED)
 * - Expected word skipped/not yet recited -> 'missing'
 */
export function evaluateAkmalTranscriptDeterministic(params: {
  expectedText: string;
  transcript: string;
  endCue?: string;
  aiSpokenTokens?: Array<{ expected?: string; spoken?: string; status?: AkmalWordDiffToken["status"]; note?: string }>;
}): AkmalEvaluationResult {
  const expectedWords = (params.expectedText || "")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w && !/^[\u06DD\d٠-٩()﴿﴾]+$/.test(w));

  const cleanedTranscript = stripLeadingIstiadhaAndBasmalah(params.transcript || "", params.expectedText || "");
  const spokenWords = cleanedTranscript
    .split(/\s+/)
    .map((w) => w.trim())
    .filter(Boolean);

  if (expectedWords.length === 0) {
    return {
      tokens: [],
      cleanedTranscript,
      wordAccuracyScore: 0,
      harakahAccuracyScore: 0,
      tajweedScore: 0,
      reachedEnd: false,
      completionRatio: 0,
      feedback: "لا يوجد نص متوقع للمقارنة.",
      tajweedRulesAssessed: [],
    };
  }

  const aiOverrideMap = new Map<number, { spoken?: string; status?: AkmalWordDiffToken["status"]; note?: string }>();
  if (Array.isArray(params.aiSpokenTokens)) {
    params.aiSpokenTokens.forEach((item, i) => {
      if (item && item.status) {
        aiOverrideMap.set(i, item);
      }
    });
  }

  const tokens: AkmalWordDiffToken[] = [];
  let sIdx = 0;
  let correctCount = 0;
  let harakahErrorCount = 0;
  let wordErrorCount = 0;
  let lastMatchedExpectedIdx = -1;

  for (let eIdx = 0; eIdx < expectedWords.length; eIdx++) {
    const expRaw = expectedWords[eIdx];
    const expBase = normalizeBaseLetters(expRaw);
    const aiOverride = aiOverrideMap.get(eIdx);

    if (aiOverride && aiOverride.status) {
      if (aiOverride.status === "correct") correctCount++;
      else if (aiOverride.status === "harakah_error") harakahErrorCount++;
      else wordErrorCount++;
      if (aiOverride.status !== "missing") lastMatchedExpectedIdx = eIdx;
      tokens.push({
        text: expRaw,
        expected: expRaw,
        spoken: aiOverride.spoken || spokenWords[sIdx] || "",
        status: aiOverride.status,
        note: aiOverride.note,
      });
      if (sIdx < spokenWords.length && aiOverride.status !== "missing") sIdx++;
      continue;
    }

    if (sIdx >= spokenWords.length) {
      tokens.push({
        text: expRaw,
        expected: expRaw,
        spoken: "",
        status: "missing",
        note: "لم يُقرأ بعد",
      });
      continue;
    }

    // Look ahead slightly (up to 2 words) in spokenWords to resynchronize if student repeated/inserted a word
    let matchedOffset = -1;
    for (let look = 0; look <= 2 && sIdx + look < spokenWords.length; look++) {
      const candBase = normalizeBaseLetters(spokenWords[sIdx + look]);
      if (candBase === expBase || similarityRatio(candBase, expBase) >= 0.78) {
        matchedOffset = look;
        break;
      }
    }

    if (matchedOffset >= 0) {
      const spRaw = spokenWords[sIdx + matchedOffset];
      const spBase = normalizeBaseLetters(spRaw);
      const exactLetters = spBase === expBase;

      let status: AkmalWordDiffToken["status"] = "correct";
      let note: string | undefined;

      if (!exactLetters && similarityRatio(spBase, expBase) < 0.85) {
        status = "word_error";
        note = `نُطقت «${spRaw}» بدلاً من «${expRaw}»`;
        wordErrorCount++;
      } else if (hasExplicitDiacritics(spRaw)) {
        const expHar = extractHarakahSignature(expRaw);
        const spHar = extractHarakahSignature(spRaw);
        if (expHar && spHar && similarityRatio(expHar, spHar) < 0.72) {
          status = "harakah_error";
          note = `تنبيه ضبط الحركة في «${expRaw}» (نُطقت «${spRaw}»)`;
          harakahErrorCount++;
        } else {
          correctCount++;
        }
      } else {
        correctCount++;
      }

      lastMatchedExpectedIdx = eIdx;
      sIdx = sIdx + matchedOffset + 1;
      tokens.push({
        text: expRaw,
        expected: expRaw,
        spoken: spRaw,
        status,
        note,
      });
    } else {
      // Check if upcoming expected word matches current spokenWord (student skipped a word)
      const curSpBase = normalizeBaseLetters(spokenWords[sIdx]);
      const matchesNextExpected =
        eIdx + 1 < expectedWords.length &&
        similarityRatio(curSpBase, normalizeBaseLetters(expectedWords[eIdx + 1])) >= 0.8;

      if (matchesNextExpected) {
        wordErrorCount++;
        tokens.push({
          text: expRaw,
          expected: expRaw,
          spoken: "",
          status: "missing",
          note: `كلمة ساقطة: «${expRaw}»`,
        });
      } else {
        const spRaw = spokenWords[sIdx];
        sIdx++;
        wordErrorCount++;
        lastMatchedExpectedIdx = eIdx;
        tokens.push({
          text: expRaw,
          expected: expRaw,
          spoken: spRaw,
          status: "word_error",
          note: `خطأ لفظي: نُطقت «${spRaw}» بدلاً من «${expRaw}»`,
        });
      }
    }
  }

  // Detect if student reached the end target
  const completionRatio = expectedWords.length > 0 ? Math.max(0, (lastMatchedExpectedIdx + 1) / expectedWords.length) : 0;
  const tailExpected = expectedWords.slice(-Math.min(3, expectedWords.length)).map(normalizeBaseLetters).join(" ");
  const endCueBase = normalizeBaseLetters(params.endCue || tailExpected);
  const spokenTail = spokenWords.slice(-Math.min(5, spokenWords.length)).map(normalizeBaseLetters).join(" ");
  const endReachedByTail =
    endCueBase.length >= 3 &&
    (spokenTail.includes(endCueBase) ||
      endCueBase
        .split(/\s+/)
        .slice(-2)
        .every((w) => w.length >= 2 && spokenTail.includes(w)));
  const reachedEnd = completionRatio >= 0.85 || endReachedByTail;

  const recitedCount = Math.max(1, correctCount + harakahErrorCount + wordErrorCount);
  const wordAccuracyScore = Math.max(0, Math.min(100, Math.round(((correctCount + harakahErrorCount * 0.7) / expectedWords.length) * 100)));
  const harakahAccuracyScore = Math.max(
    0,
    Math.min(100, Math.round(((recitedCount - harakahErrorCount) / recitedCount) * 100))
  );
  const tajweedScore = Math.max(40, Math.min(100, Math.round(wordAccuracyScore * 0.55 + harakahAccuracyScore * 0.45)));

  const feedback =
    wordAccuracyScore >= 90 && harakahErrorCount === 0
      ? "تلاوة متقنة ومضبوطة الألفاظ والحركات ما شاء الله."
      : harakahErrorCount > 0 && wordErrorCount === 0
      ? `الحفظ متماسك، مع وجود (${harakahErrorCount}) ملاحظة في ضبط الحركات مميزة باللون الأصفر.`
      : `تحتاج الآيات لمزيد تثبيت (${wordErrorCount} خطأ لفظي بالأحمر، ${harakahErrorCount} خطأ حركة بالأصفر).`;

  return {
    tokens,
    cleanedTranscript,
    wordAccuracyScore,
    harakahAccuracyScore,
    tajweedScore,
    reachedEnd,
    completionRatio: Math.round(completionRatio * 100) / 100,
    feedback,
    tajweedRulesAssessed: [
      { rule: "ضبط الحركات والمخارج", score: harakahAccuracyScore, note: harakahErrorCount > 0 ? "انتبه لإتمام الفتحات والكسرات والشدات" : "ممتاز ومنضبط" },
      { rule: "استرسال الحفظ واتصاله", score: wordAccuracyScore, note: wordErrorCount > 0 ? "راجع مواضع التردد باللون الأحمر" : "ثابت ومسترسل" },
    ],
  };
}
