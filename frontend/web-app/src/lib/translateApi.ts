import { JANMITRA_API_PATHS, type LocaleCode } from "@janmitra/shared";
import { apiRequest } from "@/lib/apiClient";

const clientCache = new Map<string, string>();

/**
 * Free on-demand EN / HI / MR translation client (backed by Groq -> Gemini + server cache).
 * Automatically chunks calls <= 35 items & caches per-session in memory for instant repeats.
 */
export async function translateTexts(
  texts: string[],
  targetLang: LocaleCode,
): Promise<string[]> {
  if (texts.length === 0) return [];

  const output = new Array<string>(texts.length);
  const missingIdx: number[] = [];
  const missingTexts: string[] = [];

  for (let i = 0; i < texts.length; i += 1) {
    const raw = texts[i] ?? "";
    const key = `${targetLang}::${raw}`;
    const cached = clientCache.get(key);
    if (!raw.trim()) {
      output[i] = raw;
    } else if (cached !== undefined) {
      output[i] = cached;
    } else {
      missingIdx.push(i);
      missingTexts.push(raw);
    }
  }

  for (let start = 0; start < missingTexts.length; start += 30) {
    const chunk = missingTexts.slice(start, start + 30);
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
      const idx = missingIdx[start + j]!;
      const value = translated[j]!;
      output[idx] = value;
      clientCache.set(`${targetLang}::${chunk[j]}`, value);
    }
  }

  return output;
}
