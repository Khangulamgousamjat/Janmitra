import AsyncStorage from "@react-native-async-storage/async-storage";
import { JANMITRA_API_PATHS, type LocaleCode } from "@janmitra/shared";
import { mobileEnv } from "@/config/env";

const STORAGE_CACHE_KEY = "jm_i18n_cache_v1";
const MAX_CACHE_ENTRIES = 1500;

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const LATIN_WORD_RE = /[A-Za-z]{2,}/;
const PURE_CODE_OR_ID_RE =
  /^(?:GRV-\d{4}-[A-Z0-9-]+|C\d{3}|v\d+\.\d+(?:\.\d+)?|https?:\/\/\S+|[^\s@]+@[^\s@]+\.[^\s@]+|[\d\s.,:/+\-–—·()[\]%₹]+)$/i;

const memoryCache = new Map<string, string>();
let hydrated = false;
let hydratePromise: Promise<void> | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

interface PendingItem {
  text: string;
  resolvers: Array<(value: string) => void>;
}

const pendingByLang = new Map<LocaleCode, Map<string, PendingItem>>();
const flushTimers = new Map<LocaleCode, ReturnType<typeof setTimeout>>();

export function shouldAutoTranslateMobileText(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 2 || trimmed.length > 1500) return false;
  if (DEVANAGARI_RE.test(trimmed)) return false;
  if (!LATIN_WORD_RE.test(trimmed)) return false;
  if (PURE_CODE_OR_ID_RE.test(trimmed)) return false;
  return true;
}

export async function hydrateMobileTranslationCache(): Promise<void> {
  if (hydrated) return;
  if (hydratePromise) return hydratePromise;
  hydratePromise = AsyncStorage.getItem(STORAGE_CACHE_KEY)
    .then((raw) => {
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, string>;
      if (!parsed || typeof parsed !== "object") return;
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string") memoryCache.set(k, v);
      }
    })
    .catch(() => {
      // Keep running with in-memory cache cleanly.
    })
    .finally(() => {
      hydrated = true;
      hydratePromise = null;
    });
  return hydratePromise;
}

function schedulePersist(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    if (memoryCache.size > MAX_CACHE_ENTRIES) {
      const dropCount = memoryCache.size - MAX_CACHE_ENTRIES;
      const iter = memoryCache.keys();
      for (let i = 0; i < dropCount; i += 1) {
        const next = iter.next();
        if (next.done) break;
        memoryCache.delete(next.value);
      }
    }
    const obj: Record<string, string> = {};
    memoryCache.forEach((v, k) => {
      obj[k] = v;
    });
    void AsyncStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(obj)).catch(() => {});
  }, 600);
}

export function getCachedMobileTranslation(text: string, targetLang: LocaleCode): string | undefined {
  if (targetLang === "en") return text;
  const trimmed = text.trim();
  return memoryCache.get(`${targetLang}::${trimmed}`);
}

async function flushBatch(targetLang: LocaleCode): Promise<void> {
  flushTimers.delete(targetLang);
  const bucket = pendingByLang.get(targetLang);
  if (!bucket || bucket.size === 0) return;
  pendingByLang.delete(targetLang);

  await hydrateMobileTranslationCache();

  const entries = Array.from(bucket.values());
  const toFetch: PendingItem[] = [];

  for (const item of entries) {
    const cached = memoryCache.get(`${targetLang}::${item.text}`);
    if (cached !== undefined) {
      item.resolvers.forEach((r) => r(cached));
    } else {
      toFetch.push(item);
    }
  }

  for (let start = 0; start < toFetch.length; start += 20) {
    const slice = toFetch.slice(start, start + 20);
    const texts = slice.map((s) => s.text);
    try {
      const resp = await fetch(`${mobileEnv.apiBaseUrl}${JANMITRA_API_PATHS.publicTranslate}`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ texts, target_lang: targetLang }),
      });
      const json = (await resp.json().catch(() => null)) as {
        status?: string;
        data?: { translations?: string[] };
      } | null;
      const translated = json?.data?.translations;
      if (resp.ok && translated && translated.length === slice.length) {
        for (let j = 0; j < slice.length; j += 1) {
          const item = slice[j]!;
          const out = translated[j] ?? item.text;
          memoryCache.set(`${targetLang}::${item.text}`, out);
          item.resolvers.forEach((r) => r(out));
        }
        schedulePersist();
      } else {
        slice.forEach((item) => item.resolvers.forEach((r) => r(item.text)));
      }
    } catch {
      slice.forEach((item) => item.resolvers.forEach((r) => r(item.text)));
    }
  }
}

/**
 * Automatic batched translation request (Mobile):
 * Multiple components mounting at once share ONE HTTP call to /api/v1/public/translate
 * and cache results permanently in AsyncStorage for instant offline/repeat display.
 */
export function requestMobileTranslation(text: string, targetLang: LocaleCode): Promise<string> {
  if (targetLang === "en" || !shouldAutoTranslateMobileText(text)) {
    return Promise.resolve(text);
  }
  const trimmed = text.trim();
  const cached = memoryCache.get(`${targetLang}::${trimmed}`);
  if (cached !== undefined) {
    return Promise.resolve(cached);
  }

  return new Promise<string>((resolve) => {
    let bucket = pendingByLang.get(targetLang);
    if (!bucket) {
      bucket = new Map();
      pendingByLang.set(targetLang, bucket);
    }
    const existing = bucket.get(trimmed);
    if (existing) {
      existing.resolvers.push(resolve);
    } else {
      bucket.set(trimmed, { text: trimmed, resolvers: [resolve] });
    }
    if (!flushTimers.has(targetLang)) {
      const timer = setTimeout(() => {
        void flushBatch(targetLang);
      }, 60);
      flushTimers.set(targetLang, timer);
    }
  });
}
