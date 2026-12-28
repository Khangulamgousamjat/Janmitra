import { JANMITRA_API_PATHS, type LocaleCode } from "@janmitra/shared";
import { apiRequest } from "@/lib/apiClient";

const STORAGE_CACHE_KEY = "jm_i18n_cache_v1";
const MAX_CACHE_ENTRIES = 1500;

const clientCache = new Map<string, string>();
let storageLoaded = false;
let persistTimer: number | null = null;

function ensureCacheLoaded(): void {
  if (storageLoaded || typeof window === "undefined") return;
  storageLoaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, string>;
    if (!parsed || typeof parsed !== "object") return;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string") {
        clientCache.set(k, v);
      }
    }
  } catch {
    // Ignore storage read / JSON errors; keep in-memory cache working.
  }
}

function schedulePersist(): void {
  if (typeof window === "undefined") return;
  if (persistTimer !== null) return;
  persistTimer = window.setTimeout(() => {
    persistTimer = null;
    try {
      // Bound cache size cleanly (FIFO eviction of oldest keys).
      if (clientCache.size > MAX_CACHE_ENTRIES) {
        const dropCount = clientCache.size - MAX_CACHE_ENTRIES;
        const iter = clientCache.keys();
        for (let i = 0; i < dropCount; i += 1) {
          const next = iter.next();
          if (next.done) break;
          clientCache.delete(next.value);
        }
      }
      const obj: Record<string, string> = {};
      clientCache.forEach((v, k) => {
        obj[k] = v;
      });
      window.localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(obj));
    } catch {
      // Ignore quota errors gracefully.
    }
  }, 400);
}

export function getCachedTranslation(text: string, targetLang: LocaleCode): string | undefined {
  ensureCacheLoaded();
  return clientCache.get(`${targetLang}::${text}`);
}

/**
 * Free on-demand EN / HI / MR translation client (backed by Groq -> Gemini + server & browser cache).
 * Automatically chunks calls <= 30 items & persists translations in localStorage for instant reloads.
 */
export async function translateTexts(
  texts: string[],
  targetLang: LocaleCode,
): Promise<string[]> {
  if (texts.length === 0) return [];
  ensureCacheLoaded();

  const output = new Array<string>(texts.length);
  const missingIdx: number[] = [];
  const missingTexts: string[] = [];
  const seenMissing = new Map<string, number[]>();

  for (let i = 0; i < texts.length; i += 1) {
    const raw = texts[i] ?? "";
    const key = `${targetLang}::${raw}`;
    const cached = clientCache.get(key);
    if (!raw.trim()) {
      output[i] = raw;
    } else if (cached !== undefined) {
      output[i] = cached;
    } else {
      const existingList = seenMissing.get(raw);
      if (existingList) {
        existingList.push(i);
      } else {
        seenMissing.set(raw, [i]);
        missingIdx.push(i);
        missingTexts.push(raw);
      }
    }
  }

  for (let start = 0; start < missingTexts.length; start += 20) {
    const chunk = missingTexts.slice(start, start + 20);
    const res = await apiRequest<{ translations: string[] }>(
      JANMITRA_API_PATHS.publicTranslate,
      {
        method: "POST",
        body: { texts: chunk, target_lang: targetLang },
        timeoutMs: 30_000,
      },
    );
    const translated = res.data?.translations;
    if (!translated || translated.length !== chunk.length) {
      throw new Error("Could not complete translation. Please retry.");
    }
    for (let j = 0; j < chunk.length; j += 1) {
      const original = chunk[j]!;
      const value = translated[j]!;
      clientCache.set(`${targetLang}::${original}`, value);
      const targets = seenMissing.get(original) ?? [];
      for (const targetIndex of targets) {
        output[targetIndex] = value;
      }
    }
    schedulePersist();
  }

  return output;
}
