import { GoogleGenAI } from "@google/genai";
import { doc, getDoc, setDoc } from "firebase/firestore";
import type { Firestore } from "firebase/firestore";

export interface ServerKeyPoolEntry {
  id: string;
  apiKey: string;
  label: string;
  complexId?: string;
  status: "active" | "exhausted" | "invalid" | "disabled";
  exhaustedUntil?: string;
  usageCountToday?: number;
  lastError?: string;
  lastUsedAt?: string;
  createdAt?: string;
}

export interface ServerPoolState {
  masterApiKey: string;
  masterModel: string;
  isMasterEnabled: boolean;
  masterKeyPool: ServerKeyPoolEntry[];
  activeMasterPoolKeyId: string;
  complexKeyPools: Record<string, ServerKeyPoolEntry[]>;
  activeComplexPoolKeyIds: Record<string, string>;
  autoRotateOnQuota: boolean;
}

const DEFAULT_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours cooldown on 429 quota exhaustion

let poolState: ServerPoolState = {
  masterApiKey: "",
  masterModel: "gemini-3.8-flash",
  isMasterEnabled: true,
  masterKeyPool: [],
  activeMasterPoolKeyId: "",
  complexKeyPools: {},
  activeComplexPoolKeyIds: {},
  autoRotateOnQuota: true,
};

let lastFirestoreLoadAt = 0;

export function sanitizeModelName(modelName?: string): string {
  if (!modelName) return "gemini-3.8-flash";
  const m = modelName.trim().toLowerCase();
  if (
    m === "gemini-2.5-flash" ||
    m === "gemini-1.5-flash" ||
    m === "gemini-2.0-flash" ||
    m === "gemini-flash" ||
    m === "gemini-2.5-pro" ||
    m === "gemini-1.5-pro" ||
    m === "gemini-2.0-pro"
  ) {
    return "gemini-3.8-flash";
  }
  if (m === "gemini-2.0-flash-lite" || m === "gemini-flash-lite" || m === "gemini-lite") {
    return "gemini-3.1-flash-lite";
  }
  return modelName.trim();
}

export function isQuotaOrKeyError(err: any): { isExhausted: boolean; isInvalidKey: boolean; reason: string } {
  const msg = String(err?.message || err || "");
  const status = Number(err?.status || err?.code || 0);
  const lower = msg.toLowerCase();
  const isInvalidKey =
    status === 401 ||
    lower.includes("api key not valid") ||
    lower.includes("api_key_invalid") ||
    lower.includes("invalid api key") ||
    lower.includes("permission_denied") ||
    lower.includes("key expired");
  const isExhausted =
    status === 429 ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("too many requests") ||
    lower.includes("429");
  return { isExhausted, isInvalidKey, reason: msg.slice(0, 300) };
}

function isEntryAvailable(entry: ServerKeyPoolEntry): boolean {
  if (!entry || !entry.apiKey || !entry.apiKey.trim()) return false;
  if (entry.status === "disabled" || entry.status === "invalid") return false;
  if (entry.status === "exhausted" && entry.exhaustedUntil) {
    const until = new Date(entry.exhaustedUntil).getTime();
    if (!Number.isNaN(until) && until > Date.now()) {
      return false;
    }
    // Cooldown expired — auto recover entry
    entry.status = "active";
    entry.exhaustedUntil = undefined;
  }
  return entry.status === "active" || !entry.status;
}

export function syncPoolStateFromBody(body: any): ServerPoolState {
  if (!body || typeof body !== "object") return poolState;
  if (typeof body.apiKey === "string") poolState.masterApiKey = body.apiKey.trim();
  if (typeof body.masterApiKey === "string") poolState.masterApiKey = body.masterApiKey.trim();
  if (typeof body.model === "string") poolState.masterModel = sanitizeModelName(body.model);
  if (typeof body.masterModel === "string") poolState.masterModel = sanitizeModelName(body.masterModel);
  if (typeof body.isMasterEnabled === "boolean") poolState.isMasterEnabled = body.isMasterEnabled;
  if (Array.isArray(body.masterKeyPool)) poolState.masterKeyPool = body.masterKeyPool;
  if (typeof body.activeMasterPoolKeyId === "string") poolState.activeMasterPoolKeyId = body.activeMasterPoolKeyId;
  if (body.complexKeyPools && typeof body.complexKeyPools === "object") {
    poolState.complexKeyPools = body.complexKeyPools;
  }
  if (body.activeComplexPoolKeyIds && typeof body.activeComplexPoolKeyIds === "object") {
    poolState.activeComplexPoolKeyIds = body.activeComplexPoolKeyIds;
  }
  if (typeof body.autoRotateOnQuota === "boolean") poolState.autoRotateOnQuota = body.autoRotateOnQuota;
  return poolState;
}

export function getPoolStateSnapshot(): ServerPoolState {
  return {
    ...poolState,
    masterKeyPool: [...poolState.masterKeyPool],
    complexKeyPools: { ...poolState.complexKeyPools },
    activeComplexPoolKeyIds: { ...poolState.activeComplexPoolKeyIds },
  };
}

export async function loadPoolStateFromFirestore(db: Firestore, force = false): Promise<ServerPoolState> {
  const now = Date.now();
  if (!force && now - lastFirestoreLoadAt < 30000 && (poolState.masterApiKey || poolState.masterKeyPool.length > 0)) {
    return poolState;
  }
  try {
    const snap = await getDoc(doc(db, "settings", "ai_config"));
    lastFirestoreLoadAt = now;
    if (snap.exists()) {
      const data = snap.data() as any;
      syncPoolStateFromBody({
        masterApiKey: data.masterApiKey ?? poolState.masterApiKey,
        masterModel: data.masterModel ?? poolState.masterModel,
        isMasterEnabled: data.isMasterEnabled ?? true,
        masterKeyPool: Array.isArray(data.masterKeyPool) ? data.masterKeyPool : poolState.masterKeyPool,
        activeMasterPoolKeyId: data.activeMasterPoolKeyId ?? poolState.activeMasterPoolKeyId,
        complexKeyPools: data.complexKeyPools ?? poolState.complexKeyPools,
        activeComplexPoolKeyIds: data.activeComplexPoolKeyIds ?? poolState.activeComplexPoolKeyIds,
        autoRotateOnQuota: data.autoRotateOnQuota !== false,
      });
    }
  } catch {
    // non-fatal
  }
  return poolState;
}

async function persistPoolStateToFirestore(db?: Firestore | null): Promise<void> {
  if (!db) return;
  try {
    await setDoc(
      doc(db, "settings", "ai_config"),
      {
        masterKeyPool: poolState.masterKeyPool,
        activeMasterPoolKeyId: poolState.activeMasterPoolKeyId,
        complexKeyPools: poolState.complexKeyPools,
        activeComplexPoolKeyIds: poolState.activeComplexPoolKeyIds,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // non-fatal
  }
}

export interface KeyCandidate {
  apiKey: string;
  poolScope: "client" | "complex_pool" | "master_pool" | "master_single" | "env";
  poolEntryId?: string;
  complexId?: string;
  label: string;
}

export function resolveOrderedKeyCandidates(options: {
  complexId?: string;
  clientKey?: string;
  strictKeyOnly?: boolean;
}): KeyCandidate[] {
  const seenKeys = new Set<string>();
  const result: KeyCandidate[] = [];

  const pushUnique = (cand: KeyCandidate) => {
    const k = (cand.apiKey || "").trim();
    if (!k || seenKeys.has(k)) return;
    seenKeys.add(k);
    result.push({ ...cand, apiKey: k });
  };

  if (options.strictKeyOnly) {
    if (options.clientKey?.trim()) {
      pushUnique({
        apiKey: options.clientKey.trim(),
        poolScope: "client",
        label: "مفتاح معزول مخصص",
      });
    }
    return result;
  }

  // 1. Client-provided key (could match an entry in pool so mark metadata if found)
  if (options.clientKey?.trim()) {
    const ck = options.clientKey.trim();
    const matchedComplex = options.complexId
      ? (poolState.complexKeyPools[options.complexId] || []).find((e) => e.apiKey?.trim() === ck)
      : undefined;
    const matchedMaster = poolState.masterKeyPool.find((e) => e.apiKey?.trim() === ck);
    const matched = matchedComplex || matchedMaster;
    if (!matched || isEntryAvailable(matched)) {
      pushUnique({
        apiKey: ck,
        poolScope: matchedComplex ? "complex_pool" : matchedMaster ? "master_pool" : "client",
        poolEntryId: matched?.id,
        complexId: matchedComplex ? options.complexId : undefined,
        label: matched?.label || "مفتاح الطلب الحالي",
      });
    }
  }

  // 2. Complex-specific unlimited key pool
  if (options.complexId && options.complexId !== "all") {
    const cPool = poolState.complexKeyPools[options.complexId] || [];
    const activeId = poolState.activeComplexPoolKeyIds[options.complexId];
    const activeFirst = cPool.find((e) => e.id === activeId && isEntryAvailable(e));
    if (activeFirst) {
      pushUnique({
        apiKey: activeFirst.apiKey,
        poolScope: "complex_pool",
        poolEntryId: activeFirst.id,
        complexId: options.complexId,
        label: activeFirst.label || "مفتاح المجمع النشط",
      });
    }
    for (const entry of cPool) {
      if (isEntryAvailable(entry)) {
        pushUnique({
          apiKey: entry.apiKey,
          poolScope: "complex_pool",
          poolEntryId: entry.id,
          complexId: options.complexId,
          label: entry.label || "مفتاح احتياطي للمجمع",
        });
      }
    }
  }

  // 3. Global Master Key & Unlimited Master Pool
  if (poolState.isMasterEnabled !== false) {
    if (poolState.masterApiKey?.trim()) {
      pushUnique({
        apiKey: poolState.masterApiKey,
        poolScope: "master_single",
        label: "المفتاح الرئيسي",
      });
    }
    const activeMaster = poolState.masterKeyPool.find(
      (e) => e.id === poolState.activeMasterPoolKeyId && isEntryAvailable(e)
    );
    if (activeMaster) {
      pushUnique({
        apiKey: activeMaster.apiKey,
        poolScope: "master_pool",
        poolEntryId: activeMaster.id,
        label: activeMaster.label || "مفتاح بنك المنصة النشط",
      });
    }
    for (const entry of poolState.masterKeyPool) {
      if (isEntryAvailable(entry)) {
        pushUnique({
          apiKey: entry.apiKey,
          poolScope: "master_pool",
          poolEntryId: entry.id,
          label: entry.label || "مفتاح احتياطي ببنك المنصة",
        });
      }
    }
  }

  // 4. Environment fallback key
  if (process.env.GEMINI_API_KEY?.trim()) {
    pushUnique({
      apiKey: process.env.GEMINI_API_KEY.trim(),
      poolScope: "env",
      label: "مفتاح الخادم الافتراضي",
    });
  }

  return result;
}

export async function markCandidateAndPromoteNext(
  db: Firestore | null | undefined,
  failedCandidate: KeyCandidate,
  status: "exhausted" | "invalid",
  errorReason: string
): Promise<KeyCandidate | null> {
  const nowIso = new Date().toISOString();
  const untilIso = new Date(Date.now() + DEFAULT_COOLDOWN_MS).toISOString();
  let promoted: KeyCandidate | null = null;

  if (failedCandidate.poolScope === "complex_pool" && failedCandidate.complexId) {
    const cPool = poolState.complexKeyPools[failedCandidate.complexId] || [];
    for (const entry of cPool) {
      if (entry.id === failedCandidate.poolEntryId || entry.apiKey?.trim() === failedCandidate.apiKey) {
        entry.status = status;
        entry.exhaustedUntil = status === "exhausted" ? untilIso : undefined;
        entry.lastError = errorReason;
      }
    }
    const nextAvail = cPool.find((e) => isEntryAvailable(e));
    if (nextAvail) {
      poolState.activeComplexPoolKeyIds[failedCandidate.complexId] = nextAvail.id;
      promoted = {
        apiKey: nextAvail.apiKey,
        poolScope: "complex_pool",
        poolEntryId: nextAvail.id,
        complexId: failedCandidate.complexId,
        label: nextAvail.label,
      };
    }
  } else {
    for (const entry of poolState.masterKeyPool) {
      if (entry.id === failedCandidate.poolEntryId || entry.apiKey?.trim() === failedCandidate.apiKey) {
        entry.status = status;
        entry.exhaustedUntil = status === "exhausted" ? untilIso : undefined;
        entry.lastError = errorReason;
      }
    }
    const nextAvail = poolState.masterKeyPool.find((e) => isEntryAvailable(e));
    if (nextAvail) {
      poolState.activeMasterPoolKeyId = nextAvail.id;
      poolState.masterApiKey = nextAvail.apiKey.trim();
      promoted = {
        apiKey: nextAvail.apiKey,
        poolScope: "master_pool",
        poolEntryId: nextAvail.id,
        label: nextAvail.label,
      };
    }
  }

  await persistPoolStateToFirestore(db);
  return promoted;
}

export async function executeWithKeyPoolRotation<T>(options: {
  db?: Firestore | null;
  complexId?: string;
  clientKey?: string;
  strictKeyOnly?: boolean;
  preferredModel?: string;
  modelsOverride?: string[];
  onErrorLog?: (info: {
    severity: "critical" | "warning";
    title: string;
    message: string;
    details?: string;
    complexId?: string;
  }) => Promise<void> | void;
  fn: (client: GoogleGenAI, model: string, candidate: KeyCandidate) => Promise<T>;
}): Promise<{ result: T; usedCandidate: KeyCandidate; usedModel: string; rotated: boolean }> {
  if (options.db) {
    await loadPoolStateFromFirestore(options.db);
  }

  const candidates = resolveOrderedKeyCandidates({
    complexId: options.complexId,
    clientKey: options.clientKey,
    strictKeyOnly: options.strictKeyOnly,
  });

  if (candidates.length === 0) {
    throw new Error(
      options.strictKeyOnly
        ? "المفتاح المعزول المخصص لهذه الجهة غير متوفر أو معطل."
        : "لا توجد مفاتيح Gemini API صالحة متاحة في الخادم أو بنك المفاتيح حالياً."
    );
  }

  const primaryModel = sanitizeModelName(options.preferredModel || poolState.masterModel || "gemini-3.8-flash");
  const models = options.modelsOverride?.length
    ? options.modelsOverride.map(sanitizeModelName)
    : options.strictKeyOnly
    ? [primaryModel]
    : Array.from(new Set([primaryModel, "gemini-3.8-flash", "gemini-3.1-flash-lite", "gemini-flash-latest"]));

  let lastError: any = null;
  let rotated = false;

  for (let idx = 0; idx < candidates.length; idx++) {
    const candidate = candidates[idx];
    const client = new GoogleGenAI({
      apiKey: candidate.apiKey,
      httpOptions: {
        headers: { "User-Agent": "aistudio-build" },
      },
    });

    for (const model of models) {
      try {
        const result = await options.fn(client, model, candidate);
        // Update lastUsed metadata cleanly
        const targetList =
          candidate.poolScope === "complex_pool" && candidate.complexId
            ? poolState.complexKeyPools[candidate.complexId]
            : candidate.poolScope === "master_pool"
            ? poolState.masterKeyPool
            : null;
        if (targetList && candidate.poolEntryId) {
          const item = targetList.find((e) => e.id === candidate.poolEntryId);
          if (item) {
            item.lastUsedAt = new Date().toISOString();
            item.usageCountToday = (item.usageCountToday || 0) + 1;
          }
        }
        return { result, usedCandidate: candidate, usedModel: model, rotated };
      } catch (err: any) {
        lastError = err;
        const { isExhausted, isInvalidKey, reason } = isQuotaOrKeyError(err);

        if ((isExhausted || isInvalidKey) && poolState.autoRotateOnQuota !== false && !options.strictKeyOnly) {
          const nextPromoted = await markCandidateAndPromoteNext(
            options.db,
            candidate,
            isInvalidKey ? "invalid" : "exhausted",
            reason
          );
          rotated = true;
          if (options.onErrorLog) {
            await options.onErrorLog({
              severity: "warning",
              title: isInvalidKey ? "مفتاح Gemini غير صالح - تم التبديل التلقائي" : "نفاد حصة مفتاح Gemini - تم التبديل تلقائياً",
              message: `تعطل المفتاح (${candidate.label}) بسبب: ${reason}. ${
                nextPromoted
                  ? `تم التحويل فوراً للمفتاح التالي (${nextPromoted.label}) وإكمال المهمة.`
                  : "جاري تجربة المفاتيح الاحتياطية المتاحة."
              }`,
              details: `Model: ${model} | Complex: ${options.complexId || "global"}`,
              complexId: options.complexId,
            });
          }
          // Break inner model loop to immediately try next API key seamlessly mid-task!
          break;
        }
      }
    }
  }

  if (options.onErrorLog) {
    await options.onErrorLog({
      severity: "critical",
      title: "استنفاد جميع مفاتيح الذكاء الاصطناعي أو فشل التنفيذ",
      message: lastError?.message || "فشلت جميع محاولات الاتصال بنماذج Gemini لجميع المفاتيح المتاحة.",
      complexId: options.complexId,
    });
  }

  throw lastError || new Error("تعذر تنفيذ طلب الذكاء الاصطناعي لجميع المفاتيح المتاحة.");
}
