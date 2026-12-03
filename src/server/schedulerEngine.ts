import type { Firestore } from "firebase/firestore";
import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { executeWithKeyPoolRotation } from "./aiKeyPoolManager.ts";
import { buildDeterministicFirstWeekPlan } from "./placementEngine.ts";

let schedulerTimer: ReturnType<typeof setInterval> | null = null;
let isRunningCycle = false;

export function getRiyadhNow(referenceDate = new Date()) {
  // Asia/Riyadh is fixed UTC+3
  const riyadhMs = referenceDate.getTime() + 3 * 60 * 60 * 1000;
  const d = new Date(riyadhMs);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    dayOfWeek: d.getUTCDay(), // 0 Sun .. 5 Fri .. 6 Sat
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    isoDate: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`,
  };
}

export function shouldRunFridayWindow(referenceDate = new Date()): boolean {
  const riyadh = getRiyadhNow(referenceDate);
  return riyadh.dayOfWeek === 5 && riyadh.hour >= 13;
}

export function shouldRunHolidayPreReturnWindow(endDateIso: string, referenceDate = new Date()): boolean {
  if (!endDateIso) return false;
  const endMs = new Date(endDateIso).getTime();
  if (Number.isNaN(endMs)) return false;
  const hoursToEnd = (endMs - referenceDate.getTime()) / (1000 * 60 * 60);
  return hoursToEnd <= 6 && hoursToEnd >= -24;
}

export function shouldRunQuranicDayPostWindow(endDateIso: string, referenceDate = new Date()): boolean {
  if (!endDateIso) return false;
  const endMs = new Date(endDateIso).getTime();
  if (Number.isNaN(endMs)) return false;
  const hoursSinceEnd = (referenceDate.getTime() - endMs) / (1000 * 60 * 60);
  return hoursSinceEnd >= 3 && hoursSinceEnd <= 48;
}

export function getIsoWeekKey(date = new Date()): string {
  const r = getRiyadhNow(date);
  const firstJan = Date.UTC(r.year, 0, 1);
  const cur = Date.UTC(r.year, r.month - 1, r.day);
  const weekNum = Math.ceil(((cur - firstJan) / 86400000 + 1) / 7);
  return `${r.year}-W${String(weekNum).padStart(2, "0")}`;
}

export async function runScheduledJobsCycle(params: {
  db: Firestore;
  forceJobType?: "friday_new_students" | "holiday_prereturn" | "quranic_day_post";
  now?: Date;
  onErrorLog: (info: {
    category: "scheduler" | "ai";
    severity: "critical" | "warning";
    title: string;
    message: string;
    details?: string;
    complexId?: string;
  }) => Promise<void> | void;
}): Promise<{ executed: string[] }> {
  const { db, forceJobType, onErrorLog } = params;
  const now = params.now || new Date();
  const executed: string[] = [];

  try {
    const [complexSnap, settingsSnap, studentSnap, halaqahSnap, evalSnap] = await Promise.all([
      getDocs(collection(db, "complexes")),
      getDocs(collection(db, "settings")),
      getDocs(collection(db, "students")),
      getDocs(collection(db, "halaqahs")),
      getDocs(collection(db, "evaluations")),
    ]);

    const complexes: any[] = [];
    complexSnap.forEach((d) => complexes.push({ id: d.id, ...d.data() }));

    const settingsMap = new Map<string, any>();
    settingsSnap.forEach((d) => settingsMap.set(d.id, d.data()));

    const allStudents: any[] = [];
    studentSnap.forEach((d) => allStudents.push({ id: d.id, ...d.data() }));

    const allHalaqahs: any[] = [];
    halaqahSnap.forEach((d) => allHalaqahs.push({ id: d.id, ...d.data() }));

    const allEvals: any[] = [];
    evalSnap.forEach((d) => allEvals.push({ id: d.id, ...d.data() }));

    // =========================================================================
    // JOB 1: Every Friday 1:00 PM (Asia/Riyadh) New Students Review + Next Week Tathbeet Plan
    // =========================================================================
    const isFridayWindow = shouldRunFridayWindow(now);
    if (isFridayWindow || forceJobType === "friday_new_students") {
      const weekKey = getIsoWeekKey(now);
      const lockId = forceJobType === "friday_new_students" ? `friday_manual_${Date.now()}` : `friday_new_students_${weekKey}`;
      const existingLock = forceJobType ? null : await getDoc(doc(db, "scheduled_jobs", lockId));

      if (!existingLock?.exists()) {
        try {
          const twoWeeksAgoMs = now.getTime() - 14 * 86400000;
          const newStudents = allStudents.filter((s) => {
            if (s.isNewPlacementStudent) return true;
            const createdMs = s.createdAt ? new Date(s.createdAt).getTime() : 0;
            return createdMs >= twoWeeksAgoMs;
          });

          for (const student of newStudents) {
            const stuEvals = allEvals
              .filter((e) => e.studentId === student.id)
              .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

            const compId = student.complexId || "default";
            const compSched =
              settingsMap.get(`plan_schedule_${compId}`) ||
              settingsMap.get("plan_schedule_default") ||
              { selectedDays: ["sun", "mon", "tue", "wed", "thu"] };

            const complexHalaqahs = allHalaqahs.filter((h) => !h.complexId || h.complexId === student.complexId);
            const avgScore =
              stuEvals.length > 0
                ? Math.round(stuEvals.reduce((sum, e) => sum + Number(e.score || 80), 0) / stuEvals.length)
                : 80;

            let recommendedChangeNote = "";
            let targetRecommendedHalaqah = complexHalaqahs.find((h) => h.id === student.halaqahId);

            try {
              const { result } = await executeWithKeyPoolRotation({
                db,
                complexId: student.complexId,
                onErrorLog: (info) => onErrorLog({ ...info, category: "scheduler" }),
                fn: async (client, model) => {
                  const resp = await Promise.race([
                    client.models.generateContent({
                      model,
                      contents: `أنت موجه الحلقات الذكي يوم الجمعة الساعة 1 ظهراً.
راجع وضع الطالب الجديد (خلال أول أسبوعين) وأصدر خطة الأسبوع القادم (تبدأ من الأحد) مع التركيز على التثبيت:
- اسم الطالب: ${student.name}، العمر: ${student.age}، المستوى: ${student.level}
- الحلقة الحالية: ${student.halaqahName || "غير محدد"}
- الحلقات المتاحة بالمجمع: ${complexHalaqahs.map((h) => `${h.name} (${h.id})`).join("، ")}
- عدد التقييمات المسجلة: ${stuEvals.length}، متوسط الأداء: ${avgScore}%
أرجع JSON:
{
  "shouldChangeHalaqah": false,
  "recommendedHalaqahId": "",
  "recommendedHalaqahName": "",
  "tathbeetFocus": "توصية التثبيت والمراجعة للأسبوع القادم",
  "dailyNewPages": ${avgScore >= 85 ? 1 : 0.5},
  "dailyReviewPages": ${Number(student.memorizedJuzList?.length || 0) >= 30 ? 20 : 5}
}`,
                      config: { responseMimeType: "application/json", temperature: 0.25 },
                    }),
                    new Promise<never>((_, rej) => setTimeout(() => rej(new Error("Friday Job Timeout")), 15000)),
                  ]);
                  return resp?.text?.trim() || "";
                },
              });
              if (result) {
                const parsed = JSON.parse(result);
                if (parsed?.shouldChangeHalaqah && parsed?.recommendedHalaqahName) {
                  recommendedChangeNote = `توصية مراجعة الجمعة: يُنصح بنقل الطالب إلى (${parsed.recommendedHalaqahName}) لتناسب مستواه.`;
                  targetRecommendedHalaqah = complexHalaqahs.find((h) => h.id === parsed.recommendedHalaqahId) || targetRecommendedHalaqah;
                }
                const nextWeekPlan = buildDeterministicFirstWeekPlan({
                  selectedDays: compSched.selectedDays || ["sun", "mon", "tue", "wed", "thu"],
                  memorizedJuzCount: Array.isArray(student.memorizedJuzList) ? student.memorizedJuzList.length : 0,
                  direction: student.reviewStartDirection || "from_nas",
                  currentSurahNumber: Number(student.currentSurah) || 78,
                  dailyNewPages: Number(parsed?.dailyNewPages) || 0.5,
                  dailyReviewPages: Number(parsed?.dailyReviewPages) || 5,
                  tathbeetFirst: true,
                });

                await setDoc(
                  doc(db, "students", student.id),
                  {
                    firstWeekPlan: nextWeekPlan,
                    recommendedHalaqahId: targetRecommendedHalaqah?.id || student.recommendedHalaqahId || "",
                    recommendedHalaqahName: targetRecommendedHalaqah?.name || student.recommendedHalaqahName || "",
                    nextDayAssignment: nextWeekPlan[0]
                      ? {
                          newSurah: nextWeekPlan[0].newSurahName,
                          newSurahNumber: nextWeekPlan[0].newSurahNumber,
                          newFromAyah: nextWeekPlan[0].newFromAyah,
                          newToAyah: nextWeekPlan[0].newToAyah,
                          newDescription: nextWeekPlan[0].newDescription,
                          reviewDescription: nextWeekPlan[0].reviewDescription,
                          reviewSurahs: nextWeekPlan[0].reviewFocusSurahs,
                          focusNote: parsed?.tathbeetFocus || recommendedChangeNote || nextWeekPlan[0].tathbeetNote,
                          generatedBy: "friday_1pm_ai",
                          updatedAt: new Date().toISOString(),
                        }
                      : student.nextDayAssignment,
                  },
                  { merge: true }
                );
              }
            } catch (stuErr: any) {
              await onErrorLog({
                category: "scheduler",
                severity: "warning",
                title: `تعذر تحديث خطة الجمعة للطالب ${student.name}`,
                message: stuErr?.message || "خطأ أثناء مراجعة الجمعة",
                complexId: student.complexId,
              });
            }
          }

          await setDoc(doc(db, "scheduled_jobs", lockId), {
            id: lockId,
            jobType: "friday_new_students",
            status: "completed",
            processedCount: newStudents.length,
            executedAt: now.toISOString(),
          });
          executed.push("friday_new_students");
        } catch (err: any) {
          await onErrorLog({
            category: "scheduler",
            severity: "critical",
            title: "فشل مهمة مراجعة الجمعة الساعة 1 ظهراً",
            message: err?.message || "خطأ غير متوقع في جدولة الجمعة",
          });
        }
      }
    }

    // =========================================================================
    // JOB 2: Holiday Pre-Return Job (6 hours before Holiday endDate)
    // =========================================================================
    for (const [docKey, schedCfg] of settingsMap.entries()) {
      if (!docKey.startsWith("plan_schedule_")) continue;
      const holidays: any[] = Array.isArray(schedCfg?.holidays) ? schedCfg.holidays : [];
      const complexId = docKey.replace("plan_schedule_", "");
      let dirty = false;

      for (const h of holidays) {
        if (!h?.endDate) continue;
        if (h.preReturnProcessedAt && forceJobType !== "holiday_prereturn") continue;
        const endMs = new Date(h.endDate).getTime();
        const startMs = h.startDate ? new Date(h.startDate).getTime() : endMs - 86400000;
        if (Number.isNaN(endMs)) continue;

        const shouldTrigger =
          forceJobType === "holiday_prereturn" || shouldRunHolidayPreReturnWindow(h.endDate, now);
        if (!shouldTrigger) continue;

        const holidayDays = Math.max(1, Math.round((endMs - startMs) / 86400000));
        const isLongHoliday = holidayDays >= 5;
        const targetStudents = allStudents.filter(
          (s) => complexId === "default" || !s.complexId || s.complexId === complexId
        );

        for (const student of targetStudents) {
          const surahNum = Number(student.currentSurah) || 78;
          const ayahNum = Math.max(1, Number(student.currentAyah) || 1);
          await setDoc(
            doc(db, "students", student.id),
            {
              nextDayAssignment: {
                newSurahNumber: surahNum,
                newFromAyah: ayahNum,
                newDescription: isLongHoliday
                  ? `العودة بعد الإجازة (${h.name}): مراجعة وتنشيط مكثف لآخر ٣ أوجه قبل بدء الحفظ الجديد`
                  : `العودة من الإجازة (${h.name}): استكمال الحفظ المعتاد من آية ${ayahNum} مع ربط لطيف`,
                reviewDescription: isLongHoliday
                  ? "خطة ما بعد الإجازة الطويلة: تثبيت شامل لمنع التفلت واستعادة التمكين"
                  : "مراجعة خفيفة لما حُفظ قبل الإجازة مباشرة",
                focusNote: isLongHoliday
                  ? `تم تعديل الخطة قبل انتهاء إجازة (${h.name}) بـ ٦ ساعات للتركيز على التثبيت.`
                  : `عودة ميسرة بعد إجازة (${h.name}).`,
                generatedBy: "holiday_prereturn_6h",
                updatedAt: now.toISOString(),
              },
            },
            { merge: true }
          );
        }

        h.preReturnProcessedAt = now.toISOString();
        dirty = true;
        executed.push(`holiday_prereturn:${h.id}`);
      }

      if (dirty) {
        await setDoc(doc(db, "settings", docKey), { holidays }, { merge: true });
      }
    }

    // =========================================================================
    // JOB 3: Quranic Day Post-Event Job (3 hours after Quranic Day endDate)
    // =========================================================================
    for (const [docKey, schedCfg] of settingsMap.entries()) {
      if (!docKey.startsWith("plan_schedule_")) continue;
      const qDays: any[] = Array.isArray(schedCfg?.quranicDays) ? schedCfg.quranicDays : [];
      const complexId = docKey.replace("plan_schedule_", "");
      let dirty = false;

      for (const qd of qDays) {
        if (!qd?.endDate) continue;
        if (qd.postDayProcessedAt && forceJobType !== "quranic_day_post") continue;
        const endMs = new Date(qd.endDate).getTime();
        if (Number.isNaN(endMs)) continue;

        const shouldTrigger =
          forceJobType === "quranic_day_post" || shouldRunQuranicDayPostWindow(qd.endDate, now);
        if (!shouldTrigger) continue;

        const qDayDateStr = (qd.startDate || qd.endDate).slice(0, 10);
        const targetStudents = allStudents.filter(
          (s) => complexId === "default" || !s.complexId || s.complexId === complexId
        );

        for (const student of targetStudents) {
          const qDayEval = allEvals.find(
            (e) => e.studentId === student.id && (e.date || "").slice(0, 10) === qDayDateStr
          );
          const recitedSummary =
            qDayEval?.recitationDetails?.newMemorizationAchieved ||
            qDayEval?.recitationDetails?.reviewAchieved ||
            "ما تم تسميعه في اليوم القرآني";

          await setDoc(
            doc(db, "students", student.id),
            {
              nextDayAssignment: {
                newSurahNumber: Number(student.currentSurah) || 78,
                newFromAyah: Math.max(1, Number(student.currentAyah) || 1),
                newDescription: `استكمال المسار المعتاد في يوم الدوام القادم (تثبيت ثمرة اليوم القرآني)`,
                reviewDescription: `مراجعة وتثبيت ما سُمّع في اليوم القرآني (${qd.title}): ${recitedSummary}`,
                focusNote: "تمت مراجعة إنجاز اليوم القرآني بعد انتهائه بـ ٣ ساعات وضبط خطة الدوام القادم (أو الأحد إذا كان غداً عطلة).",
                generatedBy: "quranic_day_post_3h",
                updatedAt: now.toISOString(),
              },
            },
            { merge: true }
          );
        }

        qd.postDayProcessedAt = now.toISOString();
        dirty = true;
        executed.push(`quranic_day_post:${qd.id}`);
      }

      if (dirty) {
        await setDoc(doc(db, "settings", docKey), { quranicDays: qDays }, { merge: true });
      }
    }

    return { executed };
  } catch (err: any) {
    await onErrorLog({
      category: "scheduler",
      severity: "critical",
      title: "خطأ في محرك الجدولة التلقائي",
      message: err?.message || "فشل تشغيل المهام المجدولة",
      details: err?.stack ? String(err.stack).slice(0, 800) : undefined,
    });
    return { executed };
  }
}

export function startServerSchedulerLoop(params: {
  db: Firestore;
  onErrorLog: (info: any) => Promise<void> | void;
}): void {
  if (schedulerTimer) return;
  // Delay initial sweep by 15s to let Vite/Firebase settle cleanly
  setTimeout(() => {
    if (isRunningCycle) return;
    isRunningCycle = true;
    runScheduledJobsCycle({ db: params.db, onErrorLog: params.onErrorLog })
      .catch(() => {})
      .finally(() => {
        isRunningCycle = false;
      });
  }, 15000);

  schedulerTimer = setInterval(() => {
    if (isRunningCycle) return;
    isRunningCycle = true;
    runScheduledJobsCycle({ db: params.db, onErrorLog: params.onErrorLog })
      .catch(() => {})
      .finally(() => {
        isRunningCycle = false;
      });
  }, 60 * 1000);
}
