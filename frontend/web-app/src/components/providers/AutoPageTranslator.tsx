"use client";

import { useEffect, useRef } from "react";
import type { LocaleCode } from "@janmitra/shared";
import { getCachedTranslation, translateTexts } from "@/lib/translateApi";

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "CODE",
  "PRE",
  "SVG",
  "PATH",
  "TEXTAREA",
  "INPUT",
  "SELECT",
  "OPTION",
]);

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const LATIN_WORD_RE = /[A-Za-z]{2,}/;
const PURE_CODE_OR_ID_RE =
  /^(?:GRV-\d{4}-[A-Z0-9-]+|C\d{3}|D\d{3}|EN|HI|MR|English|v\d+\.\d+(?:\.\d+)?|https?:\/\/\S+|[^\s@]+@[^\s@]+\.[^\s@]+|[\d\s.,:/+\-–—·()[\]%₹]+)$/i;

/** Exported for unit testing — decides whether a UI text node should be auto-translated. */
export function shouldAutoTranslateText(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 2 || trimmed.length > 1500) return false;
  if (DEVANAGARI_RE.test(trimmed)) return false;
  if (!LATIN_WORD_RE.test(trimmed)) return false;
  if (PURE_CODE_OR_ID_RE.test(trimmed)) return false;
  return true;
}

function isSkippedElement(el: Element | null): boolean {
  let curr: Element | null = el;
  while (curr) {
    if (SKIP_TAGS.has(curr.tagName)) return true;
    if (curr.getAttribute("data-no-translate") === "true") return true;
    if (curr.getAttribute("contenteditable") === "true") return true;
    curr = curr.parentElement;
  }
  return false;
}

function applyWithWhitespace(originalRaw: string, translatedCore: string): string {
  const leading = originalRaw.match(/^\s*/)?.[0] ?? "";
  const trailing = originalRaw.match(/\s*$/)?.[0] ?? "";
  return `${leading}${translatedCore}${trailing}`;
}

/**
 * Global automatic page translator (Web):
 * - Mounted ONCE inside AppUiProvider so EVERY existing page (post-login citizen dashboard,
 *   grievances, drafts, profile, security, local/state/main admin, policies, 404) AND EVERY
 *   future page automatically translates into Hindi / Marathi when selected!
 * - Uses browser localStorage cache + server SHA-256 cache (Groq -> Gemini).
 * - Restores original English text instantaneously (0ms) when switching back to EN.
 * - Never touches user inputs, GRV IDs, emails, URLs, code, or already-Devanagari strings.
 */
export function AutoPageTranslator({ locale }: { locale: LocaleCode }) {
  const originalsRef = useRef(new WeakMap<Text, string>());
  const lastWrittenRef = useRef(new WeakMap<Text, string>());
  const placeholderOrigRef = useRef(new WeakMap<Element, string>());
  const placeholderWrittenRef = useRef(new WeakMap<Element, string>());
  const optionOrigRef = useRef(new WeakMap<HTMLOptionElement, string>());
  const optionWrittenRef = useRef(new WeakMap<HTMLOptionElement, string>());
  const activeRunIdRef = useRef(0);
  const debounceTimerRef = useRef<number | null>(null);
  const translatingRef = useRef(false);
  const backoffUntilRef = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    if (process.env.NODE_ENV === "test") return;

    const runId = activeRunIdRef.current + 1;
    activeRunIdRef.current = runId;

    const restoreAllEnglish = () => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node: Node | null = walker.nextNode();
      while (node) {
        const textNode = node as Text;
        const orig = originalsRef.current.get(textNode);
        if (orig !== undefined && textNode.nodeValue === lastWrittenRef.current.get(textNode)) {
          textNode.nodeValue = orig;
          lastWrittenRef.current.delete(textNode);
        }
        node = walker.nextNode();
      }
      document.querySelectorAll("input[placeholder], textarea[placeholder]").forEach((el) => {
        const orig = placeholderOrigRef.current.get(el);
        const current = el.getAttribute("placeholder");
        if (orig !== undefined && current === placeholderWrittenRef.current.get(el)) {
          el.setAttribute("placeholder", orig);
          placeholderWrittenRef.current.delete(el);
        }
      });
      document.querySelectorAll("select option").forEach((el) => {
        const opt = el as HTMLOptionElement;
        const orig = optionOrigRef.current.get(opt);
        if (orig !== undefined && opt.text === optionWrittenRef.current.get(opt)) {
          opt.text = orig;
          optionWrittenRef.current.delete(opt);
        }
      });
    };

    if (locale === "en") {
      restoreAllEnglish();
      return;
    }

    const scanAndTranslate = async () => {
      if (translatingRef.current || activeRunIdRef.current !== runId) return;
      if (Date.now() < backoffUntilRef.current) return;
      translatingRef.current = true;

      try {
        // First restore any previously translated node whose source changed or switching hi <-> mr
        const textEntries: { node: Text; origRaw: string; core: string }[] = [];
        const uniqueStrings: string[] = [];
        const uniqueSet = new Set<string>();

        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let curr: Node | null = walker.nextNode();
        while (curr) {
          const textNode = curr as Text;
          if (!isSkippedElement(textNode.parentElement)) {
            const currentVal = textNode.nodeValue ?? "";
            const prevWritten = lastWrittenRef.current.get(textNode);
            // If React updated the text node independently, treat currentVal as the new source!
            let origRaw: string;
            if (prevWritten !== undefined && currentVal === prevWritten) {
              origRaw = originalsRef.current.get(textNode) ?? currentVal;
            } else {
              origRaw = currentVal;
              originalsRef.current.set(textNode, origRaw);
              lastWrittenRef.current.delete(textNode);
            }
            const core = origRaw.trim();
            if (shouldAutoTranslateText(core)) {
              const cached = getCachedTranslation(core, locale);
              if (cached !== undefined) {
                const formatted = applyWithWhitespace(origRaw, cached);
                if (textNode.nodeValue !== formatted) {
                  textNode.nodeValue = formatted;
                  lastWrittenRef.current.set(textNode, formatted);
                }
              } else {
                textEntries.push({ node: textNode, origRaw, core });
                if (!uniqueSet.has(core)) {
                  uniqueSet.add(core);
                  uniqueStrings.push(core);
                }
              }
            }
          }
          curr = walker.nextNode();
        }

        // Also translate input/textarea placeholders
        const phEntries: { el: Element; core: string }[] = [];
        document.querySelectorAll("input[placeholder], textarea[placeholder]").forEach((el) => {
          if (el.getAttribute("data-no-translate") === "true") return;
          const current = el.getAttribute("placeholder") ?? "";
          const prevWritten = placeholderWrittenRef.current.get(el);
          let orig: string;
          if (prevWritten !== undefined && current === prevWritten) {
            orig = placeholderOrigRef.current.get(el) ?? current;
          } else {
            orig = current;
            placeholderOrigRef.current.set(el, orig);
            placeholderWrittenRef.current.delete(el);
          }
          const core = orig.trim();
          if (shouldAutoTranslateText(core)) {
            const cached = getCachedTranslation(core, locale);
            if (cached !== undefined) {
              if (el.getAttribute("placeholder") !== cached) {
                el.setAttribute("placeholder", cached);
                placeholderWrittenRef.current.set(el, cached);
              }
            } else {
              phEntries.push({ el, core });
              if (!uniqueSet.has(core)) {
                uniqueSet.add(core);
                uniqueStrings.push(core);
              }
            }
          }
        });

        const optEntries: { opt: HTMLOptionElement; origRaw: string; core: string }[] = [];
        document.querySelectorAll("select option").forEach((el) => {
          const opt = el as HTMLOptionElement;
          if (opt.closest("[data-no-translate='true']") || opt.getAttribute("data-no-translate") === "true") return;
          const current = opt.text ?? "";
          const prevWritten = optionWrittenRef.current.get(opt);
          let origRaw: string;
          if (prevWritten !== undefined && current === prevWritten) {
            origRaw = optionOrigRef.current.get(opt) ?? current;
          } else {
            origRaw = current;
            optionOrigRef.current.set(opt, origRaw);
            optionWrittenRef.current.delete(opt);
          }
          const core = origRaw.trim();
          if (shouldAutoTranslateText(core)) {
            const cached = getCachedTranslation(core, locale);
            if (cached !== undefined) {
              const formatted = applyWithWhitespace(origRaw, cached);
              if (opt.text !== formatted) {
                opt.text = formatted;
                optionWrittenRef.current.set(opt, formatted);
              }
            } else {
              optEntries.push({ opt, origRaw, core });
              if (!uniqueSet.has(core)) {
                uniqueSet.add(core);
                uniqueStrings.push(core);
              }
            }
          }
        });

        if (uniqueStrings.length === 0) return;

        // Cap batch size per sweep so large admin tables stay responsive, and schedule next sweep if more remain.
        const hasMore = uniqueStrings.length > 90;
        const toFetch = uniqueStrings.slice(0, 90);
        const translatedList = await translateTexts(toFetch, locale);
        if (activeRunIdRef.current !== runId) return;

        const map = new Map<string, string>();
        for (let i = 0; i < toFetch.length; i += 1) {
          map.set(toFetch[i]!, translatedList[i]!);
        }

        for (const entry of textEntries) {
          const translatedCore = map.get(entry.core);
          if (!translatedCore) continue;
          const currentVal = entry.node.nodeValue ?? "";
          if (currentVal === entry.origRaw || currentVal === lastWrittenRef.current.get(entry.node)) {
            const formatted = applyWithWhitespace(entry.origRaw, translatedCore);
            entry.node.nodeValue = formatted;
            lastWrittenRef.current.set(entry.node, formatted);
          }
        }
        for (const entry of phEntries) {
          const translatedCore = map.get(entry.core);
          if (!translatedCore) continue;
          entry.el.setAttribute("placeholder", translatedCore);
          placeholderWrittenRef.current.set(entry.el, translatedCore);
        }
        for (const entry of optEntries) {
          const translatedCore = map.get(entry.core);
          if (!translatedCore) continue;
          const formatted = applyWithWhitespace(entry.origRaw, translatedCore);
          entry.opt.text = formatted;
          optionWrittenRef.current.set(entry.opt, formatted);
        }

        if (hasMore && activeRunIdRef.current === runId) {
          translatingRef.current = false;
          scheduleScan(60);
        }
      } catch {
        // Brief backoff prevents repeated 503 console spam during provider outage.
        backoffUntilRef.current = Date.now() + 30_000;
      } finally {
        translatingRef.current = false;
      }
    };

    const scheduleScan = (delayMs = 260) => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        void scanAndTranslate();
      }, delayMs);
    };

    // Initial immediate pass on locale switch / mount
    scheduleScan(80);

    const observer = new MutationObserver((mutations) => {
      if (translatingRef.current) return;
      const hasExternalChange = mutations.some((m) => {
        if (m.type === "characterData" && m.target instanceof Text) {
          return m.target.nodeValue !== lastWrittenRef.current.get(m.target);
        }
        return true;
      });
      if (hasExternalChange) {
        scheduleScan(240);
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      observer.disconnect();
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [locale]);

  return null;
}
