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

/**
 * Strip non-spoken Quranic pause/rub symbols while keeping pronunciation diacritics,
 * and unify Quranic sukoon (\u06E1, \u06DF, \u06E0) -> standard Arabic sukoon (\u0652).
 */
export function normalizeForHarakahCheck(input: string): string {
  return (input || "")
    .replace(/[\u06E1\u06DF\u06E0]/g, "\u0652")
    .replace(/[\u06D6-\u06DC\u06DD\u06DE\u06E2-\u06ED\u0610-\u061A\u0640\u200B-\u200F\uFEFF\u00A0]/g, "")
    .replace(/[\u0653\u0654\u0655\u065C]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[^\u0621-\u064A\u064B-\u0652\u0670\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Strip all diacritics and normalize hamza/alef variants for base-consonant comparison.
 * Also supports converting Uthmanic dagger alif (\u0670) optionally when building variants.
 */
export function normalizeBaseLetters(input: string): string {
  return normalizeForHarakahCheck(input)
    .replace(ARABIC_DIACRITICS_RE, "")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Phonetic-unified base normalization (treats hamza carriers ؤ/ئ/ء/أ/إ/آ/ٱ identically
 * and folds dagger-alif / Uthmanic وٰ -> ا) so Uthmanic script matches Imlaei STT output.
 */
export function normalizePhoneticArabic(input: string): string {
  return (input || "")
    .replace(/[\u06E1\u06DF\u06E0\u06D6-\u06DC\u06DD\u06DE\u06E2-\u06ED\u0610-\u061A\u0640\u200B-\u200F\uFEFF\u00A0]/g, "")
    .replace(/و\u0670/g, "ا")
    .replace(/\u0670/g, "ا")
    .replace(/[\u064B-\u065F]/g, "")
    .replace(/[أإآٱؤئء]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\u0621-\u064A\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Generate all valid consonantal spellings of an expected Uthmanic word
 * (raw stripped, dagger-alif -> alif, phonetic hamza normalization, etc.).
 */
export function getExpectedBaseVariants(uthmanicWord: string): string[] {
  const variants = new Set<string>();
  const rawBase = normalizeBaseLetters(uthmanicWord);
  if (rawBase) variants.add(rawBase);

  const phonetic = normalizePhoneticArabic(uthmanicWord);
  if (phonetic) variants.add(phonetic);

  // Also allow raw hamza-folded without dagger alif (e.g., الرحمن vs الرحمان)
  const rawHamzaFolded = rawBase.replace(/[أإآٱؤئء]/g, "ا");
  if (rawHamzaFolded) variants.add(rawHamzaFolded);

  // Uthmanic open-taa nouns (رحمت -> رحمه/رحمة, نعمت -> نعمه/نعمة, امرات -> امراه, سنت -> سنه)
  for (const v of Array.from(variants)) {
    if (v.endsWith("ت") && v.length >= 4) {
      variants.add(v.slice(0, -1) + "ه");
    }
    if (v.endsWith("ه") && v.length >= 4) {
      variants.add(v.slice(0, -1) + "ت");
    }
    // Uthmanic silent final alef after waw (ءامنواْ -> امنو)
    if (v.endsWith("وا") && v.length >= 4) {
      variants.add(v.slice(0, -1));
    }
    // Merged Uthmanic vocative "يا" without space (يأيها -> يا + ايها)
    if (v.startsWith("يا") && v.length >= 5) {
      variants.add("يا" + v.slice(2));
    }
    // Uthmanic يَٰٓـَٔادَمُ / يَٰٓأَيُّهَا -> يايها / يا ايها
    if (v.startsWith("ييا")) {
      variants.add(v.slice(1));
    }
    // Uthmanic أُوْلَٰٓئِكَ (اولئك -> اولايك / اوليك)
    if (v.includes("اولايك")) {
      variants.add(v.replace("اولايك", "اوليك"));
      variants.add(v.replace("اولايك", "اولائك"));
    }
  }

  return Array.from(variants);
}

export function getSpokenBaseVariants(spokenWord: string): string[] {
  const variants = new Set<string>();
  const raw = normalizeBaseLetters(spokenWord);
  if (raw) variants.add(raw);
  const phonetic = normalizePhoneticArabic(spokenWord);
  if (phonetic) variants.add(phonetic);
  const rawFolded = raw.replace(/[أإآٱؤئء]/g, "ا");
  if (rawFolded) variants.add(rawFolded);
  return Array.from(variants);
}

/** Remove optional Isti'adha and leading Basmalah unless Basmalah is expected in text */
export function stripLeadingIstiadhaAndBasmalah(transcript: string, expectedText: string): string {
  let clean = (transcript || "").trim();
  if (!clean) return "";

  const expectedBase = normalizeBaseLetters(expectedText);
  const expectedStartsWithBasmalah = expectedBase.startsWith("بسم الله الرحمن الرحيم") || expectedBase.startsWith("بسم الله الرحمان الرحيم");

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
    while (probe < baseTokens.length && probe < startIdx + 5 && ["الرحمن", "الرحمان", "الرحيم"].includes(baseTokens[probe])) {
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

function bestVariantSimilarity(expRaw: string, spRaw: string): { ratio: number; exact: boolean } {
  const expVars = getExpectedBaseVariants(expRaw);
  const spVars = getSpokenBaseVariants(spRaw);
  let best = 0;
  let exact = false;
  for (const ev of expVars) {
    for (const sv of spVars) {
      if (ev === sv) return { ratio: 1, exact: true };
      const r = similarityRatio(ev, sv);
      if (r > best) best = r;
    }
  }
  return { ratio: best, exact };
}

function hasExplicitDiacritics(word: string): boolean {
  return HARAKAH_CHARS.test(word);
}

/**
 * Extract normalized core vowel marks for comparison:
 * - Unifies shadda+vowel ordering (\u0651\u064E -> \u064E\u0651)
 * - Unifies Uthmanic sukoon (\u06E1) with standard sukoon (\u0652)
 * - Drops sukoon marks if one string omits implicit/non-printed sukoon cleanly when vowels match
 */
function extractHarakahSignature(word: string, includeSukoon = false): string {
  const norm = normalizeForHarakahCheck(word)
    // Canonicalize Shadda + Vowel order consistently
    .replace(/\u0651([\u064B-\u0650])/g, "$1\u0651");
  const pattern = includeSukoon ? /[\u064B-\u0652]/g : /[\u064B-\u0651]/g;
  return (norm.match(pattern) || []).join("");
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
    .filter((w) => w && !/^[\u06DD\u06DE\u06E9\d٠-٩()﴿﴾۞۩۝]+$/.test(w) && normalizePhoneticArabic(w).length > 0);

  const cleanedTranscript = stripLeadingIstiadhaAndBasmalah(params.transcript || "", params.expectedText || "");
  const spokenWords = cleanedTranscript
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w && normalizePhoneticArabic(w).length > 0);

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

  // Index AI tokens cautiously by normalized expected word queue (so 1 word shift NEVER breaks everything)
  const aiTokensByExpBase = new Map<string, Array<{ spoken?: string; status?: AkmalWordDiffToken["status"]; note?: string }>>();
  if (Array.isArray(params.aiSpokenTokens)) {
    for (const item of params.aiSpokenTokens) {
      if (!item?.expected || !item?.status) continue;
      const key = normalizePhoneticArabic(item.expected);
      if (!key) continue;
      const arr = aiTokensByExpBase.get(key) || [];
      arr.push(item);
      aiTokensByExpBase.set(key, arr);
    }
  }

  const tokens: AkmalWordDiffToken[] = [];
  let sIdx = 0;
  let correctCount = 0;
  let harakahErrorCount = 0;
  let wordErrorCount = 0;
  let lastMatchedExpectedIdx = -1;

  for (let eIdx = 0; eIdx < expectedWords.length; eIdx++) {
    const expRaw = expectedWords[eIdx];
    const expPhoneticKey = normalizePhoneticArabic(expRaw);
    const aiQueue = aiTokensByExpBase.get(expPhoneticKey);
    const aiMatch = aiQueue && aiQueue.length > 0 ? aiQueue.shift() : undefined;

    if (sIdx >= spokenWords.length) {
      if (aiMatch?.status === "correct" && aiMatch.spoken) {
        correctCount++;
        lastMatchedExpectedIdx = eIdx;
        tokens.push({
          text: expRaw,
          expected: expRaw,
          spoken: aiMatch.spoken,
          status: "correct",
          note: aiMatch.note,
        });
        continue;
      }
      tokens.push({
        text: expRaw,
        expected: expRaw,
        spoken: "",
        status: "missing",
        note: "لم يُقرأ بعد",
      });
      continue;
    }

    // Check 1-expected matching 2-spoken concatenated tokens (e.g., Uthmanic يَٰٓأَيُّهَا vs STT "يا أيها")
    if (sIdx + 1 < spokenWords.length) {
      const merged2 = `${spokenWords[sIdx]}${spokenWords[sIdx + 1]}`;
      const mergedCheck = bestVariantSimilarity(expRaw, merged2);
      if (mergedCheck.exact || mergedCheck.ratio >= 0.86) {
        correctCount++;
        lastMatchedExpectedIdx = eIdx;
        tokens.push({
          text: expRaw,
          expected: expRaw,
          spoken: `${spokenWords[sIdx]} ${spokenWords[sIdx + 1]}`,
          status: "correct",
        });
        sIdx += 2;
        continue;
      }
    }

    // Look ahead up to 3 words in spokenWords to resynchronize if student repeated/inserted a word
    let matchedOffset = -1;
    let bestMatchSim = 0;
    let bestIsExact = false;
    for (let look = 0; look <= 3 && sIdx + look < spokenWords.length; look++) {
      const sim = bestVariantSimilarity(expRaw, spokenWords[sIdx + look]);
      if (sim.exact || sim.ratio >= 0.74) {
        matchedOffset = look;
        bestMatchSim = sim.ratio;
        bestIsExact = sim.exact;
        break;
      }
    }

    if (matchedOffset >= 0) {
      const spRaw = spokenWords[sIdx + matchedOffset];

      let status: AkmalWordDiffToken["status"] = "correct";
      let note: string | undefined;

      if (!bestIsExact && bestMatchSim < 0.85) {
        status = "word_error";
        note = `نُطقت «${spRaw}» بدلاً من «${expRaw}»`;
        wordErrorCount++;
      } else if (hasExplicitDiacritics(spRaw)) {
        // Compare core vowels (without requiring explicit Uthmanic sukun on STT output)
        const expHar = extractHarakahSignature(expRaw, false);
        const spHar = extractHarakahSignature(spRaw, false);
        // Also strip final tanween/vowel differences on the very last word if reader paused (waqf)
        const expCore = eIdx === expectedWords.length - 1 ? expHar.slice(0, -1) : expHar;
        const spCore = eIdx === expectedWords.length - 1 ? spHar.slice(0, -1) : spHar;

        if (expCore && spCore && spCore.length >= Math.max(1, expCore.length - 1) && similarityRatio(expCore, spCore) < 0.72) {
          status = "harakah_error";
          note = `تنبيه ضبط الحركة في «${expRaw}» (نُطقت «${spRaw}»)`;
          harakahErrorCount++;
        } else if (aiMatch?.status === "harakah_error") {
          status = "harakah_error";
          note = aiMatch.note || `تنبيه ضبط الحركة في «${expRaw}»`;
          harakahErrorCount++;
        } else {
          correctCount++;
        }
      } else if (aiMatch?.status === "harakah_error") {
        status = "harakah_error";
        note = aiMatch.note || `تنبيه ضبط الحركة في «${expRaw}»`;
        harakahErrorCount++;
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
      const matchesNextExpected =
        eIdx + 1 < expectedWords.length &&
        bestVariantSimilarity(expectedWords[eIdx + 1], spokenWords[sIdx]).ratio >= 0.78;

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

  // Detect if student reached the end target using phonetic normalization
  const completionRatio = expectedWords.length > 0 ? Math.max(0, (lastMatchedExpectedIdx + 1) / expectedWords.length) : 0;
  const tailExpected = expectedWords.slice(-Math.min(3, expectedWords.length)).map(normalizePhoneticArabic).join(" ");
  const endCueBase = normalizePhoneticArabic(params.endCue || tailExpected);
  const spokenTail = spokenWords.slice(-Math.min(5, spokenWords.length)).map(normalizePhoneticArabic).join(" ");
  const endReachedByTail =
    endCueBase.length >= 3 &&
    (spokenTail.includes(endCueBase) ||
      endCueBase
        .split(/\s+/)
        .slice(-2)
        .every((w) => w.length >= 2 && spokenTail.includes(w)));
  const reachedEnd = completionRatio >= 0.85 || endReachedByTail;

  const recitedCount = Math.max(1, correctCount + harakahErrorCount + wordErrorCount);
  const wordAccuracyScore = Math.max(0, Math.min(100, Math.round(((correctCount + harakahErrorCount * 0.75) / expectedWords.length) * 100)));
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
