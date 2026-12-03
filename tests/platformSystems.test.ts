/**
 * Verification tests for:
 * 1) Server Gemini Key Pool Rotation & Failover (aiKeyPoolManager.ts)
 * 2) Quran Akmal Isti'adha/Basmalah stripping, Harakah vs Word Error classification, and end-cue auto-stop (quranAkmalEvaluator.ts)
 * 3) Automated Scheduler Windows: Friday 1 PM Riyadh, Holiday -6h pre-return, and Quranic Day +3h post-event (schedulerEngine.ts)
 */

import {
  syncPoolStateFromBody,
  resolveOrderedKeyCandidates,
  markCandidateAndPromoteNext,
  isQuotaOrKeyError,
  getPoolStateSnapshot,
} from '../src/server/aiKeyPoolManager.ts';
import {
  evaluateAkmalTranscriptDeterministic,
  stripLeadingIstiadhaAndBasmalah,
} from '../src/server/quranAkmalEvaluator.ts';
import {
  getRiyadhNow,
  shouldRunFridayWindow,
  shouldRunHolidayPreReturnWindow,
  shouldRunQuranicDayPostWindow,
} from '../src/server/schedulerEngine.ts';

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, details?: string) {
  if (condition) {
    passed++;
    console.log(`  ✅ [PASS] ${name}`);
  } else {
    failed++;
    console.error(`  ❌ [FAIL] ${name}${details ? ` — ${details}` : ''}`);
  }
}

async function run() {
  console.log('🚀 Running Omran Platform Systems Verification Suite...\n');

  // =========================================================================
  // 1. Key Pool Rotation & 429 Failover Tests
  // =========================================================================
  syncPoolStateFromBody({
    masterApiKey: 'AIzaSy_MASTER_SINGLE',
    masterModel: 'gemini-3.8-flash',
    isMasterEnabled: true,
    autoRotateOnQuota: true,
    activeMasterPoolKeyId: 'm-1',
    masterKeyPool: [
      { id: 'm-1', apiKey: 'AIzaSy_MASTER_POOL_1', label: 'بنك المنصة 1', status: 'active' },
      { id: 'm-2', apiKey: 'AIzaSy_MASTER_POOL_2', label: 'بنك المنصة 2', status: 'active' },
    ],
    activeComplexPoolKeyIds: { 'comp-test': 'c-1' },
    complexKeyPools: {
      'comp-test': [
        { id: 'c-1', apiKey: 'AIzaSy_COMPLEX_1', label: 'مفتاح المجمع 1', status: 'active', complexId: 'comp-test' },
        { id: 'c-2', apiKey: 'AIzaSy_COMPLEX_2', label: 'مفتاح المجمع 2', status: 'active', complexId: 'comp-test' },
      ],
    },
  });

  const orderedBefore = resolveOrderedKeyCandidates({ complexId: 'comp-test' });
  assert(
    orderedBefore[0]?.apiKey === 'AIzaSy_COMPLEX_1' &&
      orderedBefore[1]?.apiKey === 'AIzaSy_COMPLEX_2' &&
      orderedBefore.some((c) => c.apiKey === 'AIzaSy_MASTER_POOL_1'),
    'Pool Ordering: Complex active key comes first, followed by complex backup & master pool',
    `Got: ${orderedBefore.map((c) => c.apiKey).join(' -> ')}`
  );

  const strictCandidates = resolveOrderedKeyCandidates({
    complexId: 'comp-test',
    clientKey: 'AIzaSy_ISOLATED_ONLY',
    strictKeyOnly: true,
  });
  assert(
    strictCandidates.length === 1 && strictCandidates[0].apiKey === 'AIzaSy_ISOLATED_ONLY',
    'Strict Isolation: strictKeyOnly returns only the isolated key with zero fallback',
    `Got length=${strictCandidates.length}`
  );

  const quotaErrCheck = isQuotaOrKeyError({ status: 429, message: 'RESOURCE_EXHAUSTED: Quota exceeded' });
  const invalidErrCheck = isQuotaOrKeyError({ status: 401, message: 'API_KEY_INVALID' });
  assert(
    quotaErrCheck.isExhausted && !quotaErrCheck.isInvalidKey && invalidErrCheck.isInvalidKey,
    'Error Classification: 429 RESOURCE_EXHAUSTED -> isExhausted, 401 API_KEY_INVALID -> isInvalidKey'
  );

  const promoted = await markCandidateAndPromoteNext(
    null,
    orderedBefore[0],
    'exhausted',
    '429 RESOURCE_EXHAUSTED'
  );
  const snapshotAfter = getPoolStateSnapshot();
  const orderedAfter = resolveOrderedKeyCandidates({ complexId: 'comp-test' });
  assert(
    promoted?.apiKey === 'AIzaSy_COMPLEX_2' &&
      snapshotAfter.activeComplexPoolKeyIds['comp-test'] === 'c-2' &&
      orderedAfter[0]?.apiKey === 'AIzaSy_COMPLEX_2' &&
      !orderedAfter.some((c) => c.apiKey === 'AIzaSy_COMPLEX_1'),
    'Auto-Rotation: Exhausting key #1 marks it cooled down and promotes key #2 seamlessly',
    `Promoted=${promoted?.apiKey}, FirstAfter=${orderedAfter[0]?.apiKey}`
  );

  // =========================================================================
  // 2. Quran Akmal Evaluator Tests (Isti'adha/Basmalah, Harakah Yellow, Word Red, Auto-stop)
  // =========================================================================
  const stripped = stripLeadingIstiadhaAndBasmalah(
    'أعوذ بالله من الشيطان الرجيم بسم الله الرحمن الرحيم تبارك الذي بيده الملك',
    'تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ'
  );
  assert(
    stripped === 'تبارك الذي بيده الملك',
    'Akmal Stripping: Removes leading Isti\'adha and Basmalah without penalizing student',
    `Got: "${stripped}"`
  );

  const preservedBasmalah = stripLeadingIstiadhaAndBasmalah(
    'أعوذ بالله من الشيطان الرجيم بسم الله الرحمن الرحيم الحمد لله رب العالمين',
    'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ'
  );
  assert(
    preservedBasmalah.startsWith('بسم الله الرحمن الرحيم'),
    'Akmal Basmalah Preservation: Keeps Basmalah when expected passage includes Basmalah',
    `Got: "${preservedBasmalah}"`
  );

  const akmalEval = evaluateAkmalTranscriptDeterministic({
    expectedText: 'قُلْ هُوَ اللَّهُ أَحَدٌ اللَّهُ الصَّمَدُ',
    transcript: 'أعوذ بالله من الشيطان الرجيم قُلْ هُوَ اللَّهُ أَحَدِ اللَّهُ الصَّنَدُ',
    endCue: 'اللَّهُ الصَّمَدُ',
  });
  const ahadToken = akmalEval.tokens.find((t) => t.expected?.includes('أَحَدٌ'));
  const samadToken = akmalEval.tokens.find((t) => t.expected?.includes('الصَّمَدُ'));
  const qulToken = akmalEval.tokens.find((t) => t.expected?.includes('قُلْ'));
  assert(
    qulToken?.status === 'correct' &&
      ahadToken?.status === 'harakah_error' &&
      samadToken?.status === 'word_error' &&
      akmalEval.reachedEnd === true,
    'Akmal Diffs & Auto-Stop: Yellow harakah_error on أَحَدِ, Red word_error on الصَّنَدُ, and reachedEnd=true',
    JSON.stringify({ qul: qulToken?.status, ahad: ahadToken?.status, samad: samadToken?.status, reachedEnd: akmalEval.reachedEnd })
  );

  // Real Uthmanic script from quran-verses.json vs standard Imlaei speech recognition output
  const uthmanicEval = evaluateAkmalTranscriptDeterministic({
    expectedText:
      '۞ ذَٰلِكَ ٱلۡكِتَٰبُ لَا رَيۡبَۛ فِيهِۛ هُدٗى لِّلۡمُتَّقِينَ ٱلَّذِينَ يُؤۡمِنُونَ بِٱلۡغَيۡبِ وَيُقِيمُونَ ٱلصَّلَوٰةَ يَٰٓأَيُّهَا ٱلنَّاسُ',
    transcript:
      'أعوذ بالله من الشيطان الرجيم بسم الله الرحمن الرحيم ذالك الكتاب لا ريب فيه هدى للمتقين الذين يؤمنون بالغيب ويقيمون الصلاة يا أيها الناس',
    endCue: 'يَٰٓأَيُّهَا ٱلنَّاسُ',
  });
  assert(
    uthmanicEval.wordAccuracyScore === 100 &&
      uthmanicEval.tokens.every((t) => t.status === 'correct') &&
      uthmanicEval.reachedEnd === true,
    'Akmal Uthmanic->Imlaei Matching: Exact recitation passes 100% across الكتٰب/الكتاب, الصلوٰة/الصلاة, يـٰأيها/يا أيها, and ۞ symbol',
    `Score=${uthmanicEval.wordAccuracyScore}, tokens=${uthmanicEval.tokens.filter((t) => t.status !== 'correct').map((t) => `${t.expected}:${t.status}`).join(',')}`
  );

  const uthmanicSukunEval = evaluateAkmalTranscriptDeterministic({
    expectedText: 'ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ',
    transcript: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
  });
  assert(
    uthmanicSukunEval.wordAccuracyScore === 100 && uthmanicSukunEval.tokens.every((t) => t.status === 'correct'),
    'Akmal Uthmanic Sukun Matching: Standard sukun الْحَمْدُ matches Uthmanic ras-kha ٱلۡحَمۡدُ without false yellow harakah error',
    `Tokens=${uthmanicSukunEval.tokens.map((t) => `${t.expected}:${t.status}`).join(', ')}`
  );

  // =========================================================================
  // 3. Server Scheduler Windows Tests
  // =========================================================================
  // Friday Dec 4, 2026 at 10:05 UTC == 13:05 Asia/Riyadh (Friday 1:05 PM)
  const fridayRiyadh105pm = new Date('2026-12-04T10:05:00.000Z');
  const fridayRiyadh11am = new Date('2026-12-04T08:00:00.000Z'); // 11:00 AM Riyadh
  const thursdayRiyadh2pm = new Date('2026-12-03T11:00:00.000Z'); // Thursday
  const riyadhMeta = getRiyadhNow(fridayRiyadh105pm);
  assert(
    riyadhMeta.dayOfWeek === 5 &&
      riyadhMeta.hour === 13 &&
      shouldRunFridayWindow(fridayRiyadh105pm) === true &&
      shouldRunFridayWindow(fridayRiyadh11am) === false &&
      shouldRunFridayWindow(thursdayRiyadh2pm) === false,
    'Scheduler Friday 1 PM Riyadh: Fires strictly on Friday >= 13:00 Asia/Riyadh'
  );

  // Holiday pre-return (-6h window)
  const holidayEnd = '2026-12-10T18:00:00.000Z';
  assert(
    shouldRunHolidayPreReturnWindow(holidayEnd, new Date('2026-12-10T10:00:00.000Z')) === false && // 8h before -> too early
      shouldRunHolidayPreReturnWindow(holidayEnd, new Date('2026-12-10T12:30:00.000Z')) === true, // 5.5h before -> trigger!
    'Scheduler Holiday -6h: Does not trigger 8h prior, triggers inside 6h pre-return window'
  );

  // Quranic Day post-event (+3h window)
  const qDayEnd = '2026-12-12T15:00:00.000Z';
  assert(
    shouldRunQuranicDayPostWindow(qDayEnd, new Date('2026-12-12T17:00:00.000Z')) === false && // 2h after -> too early
      shouldRunQuranicDayPostWindow(qDayEnd, new Date('2026-12-12T18:10:00.000Z')) === true, // 3h10m after -> trigger!
    'Scheduler Quranic Day +3h: Waits 3 hours after event end before running post-event plan generation'
  );

  console.log(`\n========================================`);
  console.log(`Platform Systems Test Results: ${passed} passed, ${failed} failed.`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal test failure:', err);
  process.exit(1);
});
