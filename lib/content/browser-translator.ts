import { CONTENT_LOCALES, type TranslationEntry, type TranslationSave } from "@/lib/content/translatable";
import { defaultLocale } from "@/i18n/config";

// Translating in the admin's own browser, with the Translator that is built into Chrome on a computer (138 and
// later) and Edge. It runs on the device: no service, no key, nothing to pay, and no text leaves the browser.
// Other browsers don't have it, so everything here quietly does nothing there and the Translations page says so.
// https://developer.chrome.com/docs/ai/translator-api

type Availability = "unavailable" | "downloadable" | "downloading" | "available";
type BrowserTranslator = { translate(text: string): Promise<string>; destroy?: () => void };
type TranslatorFactory = {
  availability(options: { sourceLanguage: string; targetLanguage: string }): Promise<Availability>;
  create(options: { sourceLanguage: string; targetLanguage: string; monitor?: (monitor: EventTarget) => void }): Promise<BrowserTranslator>;
};
const factory = () => (typeof self === "undefined" ? undefined : (self as unknown as { Translator?: TranslatorFactory }).Translator);

/** Whether this browser can translate into `locale`: "ready", "download" (it fetches the language first, once), or "no". */
export async function translatorStatus(locale: string): Promise<"ready" | "download" | "no"> {
  try {
    const availability = await factory()?.availability({ sourceLanguage: defaultLocale, targetLanguage: locale });
    return availability === "available" ? "ready" : availability === "downloadable" || availability === "downloading" ? "download" : "no";
  } catch {
    return "no";
  }
}

export type TranslateProgress = { /** 0 to 1 while the browser downloads the language, the first time only. */ download?: number; done: number; total: number };
export type TranslateResult = { translated: number; failed: number; /** Left alone because this browser cannot translate. */ skipped: number };

const BATCH = 40;

async function save(locale: string, saves: TranslationSave[]) {
  const response = await fetch("/api/admin/translations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ locale, saves }) });
  if (!response.ok) throw new Error(((await response.json().catch(() => ({}))) as { error?: string }).error || "Could not save the translations.");
}

/** Saves one translation typed (or approved) by a person. It is never overwritten automatically afterwards. */
export function saveByHand(locale: string, entry: Pick<TranslationEntry, "table" | "id" | "field" | "english">, text: string) {
  return save(locale, [{ table: entry.table, id: entry.id, field: entry.field, text, source: entry.english, edited: true }]);
}

/**
 * Translates `entries` in this browser and saves them, a batch at a time. The first use of a language downloads it,
 * which the browser only allows right after a click, so call this from a button when translatorStatus() says "download".
 */
export async function translateEntries(locale: string, entries: TranslationEntry[], onProgress?: (progress: TranslateProgress) => void): Promise<TranslateResult> {
  const api = factory();
  if (!entries.length) return { translated: 0, failed: 0, skipped: 0 };
  if (!api || (await translatorStatus(locale)) === "no") return { translated: 0, failed: 0, skipped: entries.length };
  const translator = await api.create({
    sourceLanguage: defaultLocale,
    targetLanguage: locale,
    monitor: (monitor) => monitor.addEventListener("downloadprogress", (event) => onProgress?.({ download: (event as Event & { loaded: number }).loaded, done: 0, total: entries.length })),
  });
  let translated = 0;
  let failed = 0;
  let batch: TranslationSave[] = [];
  const flush = async () => {
    if (!batch.length) return;
    const sending = batch;
    batch = [];
    try { await save(locale, sending); translated += sending.length; } catch { failed += sending.length; }
  };
  try {
    for (const [index, entry] of entries.entries()) {
      try {
        // Line by line, so paragraphs keep their breaks.
        const lines = await Promise.all(entry.english.split("\n").map((line) => (line.trim() ? translator.translate(line) : line)));
        const text = lines.join("\n").trim();
        if (text) batch.push({ table: entry.table, id: entry.id, field: entry.field, text, source: entry.english, edited: false });
        else failed += 1;
      } catch {
        failed += 1;
      }
      if (batch.length >= BATCH) await flush();
      onProgress?.({ done: index + 1, total: entries.length });
    }
    await flush();
  } finally {
    translator.destroy?.();
  }
  return { translated, failed, skipped: 0 };
}

/** Every translatable text in `locale`, or with `onlyNeeded` just what to translate automatically now: new text, and text whose English changed. */
export async function loadEntries(locale: string, onlyNeeded: boolean): Promise<TranslationEntry[]> {
  return (await loadTranslations(locale, onlyNeeded)).entries;
}

/** The same, with how many hand-corrected translations are waiting for a check because their English changed. */
async function loadTranslations(locale: string, onlyNeeded: boolean): Promise<{ entries: TranslationEntry[]; review: number }> {
  const response = await fetch(`/api/admin/translations?locale=${locale}${onlyNeeded ? "&needs=1" : ""}`, { cache: "no-store" });
  if (!response.ok) throw new Error(((await response.json().catch(() => ({}))) as { error?: string }).error || "Could not load the translations.");
  const body = (await response.json()) as { entries: TranslationEntry[]; review?: number };
  return { entries: body.entries, review: body.review ?? 0 };
}

/**
 * What the last save did about translations, for the notice in the admin (components/admin/translation-notice.tsx):
 * - "working": translating right now.
 * - "done": everything new was translated.
 * - "todo": texts are waiting, because this browser cannot translate ("browser"), has to download a language first,
 *   which needs a click ("download"), or something failed ("failed").
 * `review` counts hand-corrected translations whose English changed: a person has to check those.
 */
export type SyncStatus =
  | { phase: "working"; done: number; total: number }
  | { phase: "done"; translated: number; review: number }
  | { phase: "todo"; pending: number; reason: "browser" | "download" | "failed"; review: number };

let syncStatus: SyncStatus | null = null;
const syncListeners = new Set<() => void>();
function setSyncStatus(next: SyncStatus | null) {
  syncStatus = next;
  for (const listener of syncListeners) listener();
}
export const getSyncStatus = () => syncStatus;
export const dismissSyncStatus = () => setSyncStatus(null);
export function subscribeSyncStatus(listener: () => void) {
  syncListeners.add(listener);
  return () => { syncListeners.delete(listener); };
}

/**
 * Call after saving anything in the admin (a craft, a category, a set): translates whatever is new or changed into
 * every language, in the background, and tells the admin's notice what happened. Never throws. Where the browser
 * cannot translate, the notice says how many texts are waiting and leads to the Translations page.
 */
export async function syncTranslations(): Promise<void> {
  try {
    const waiting = await Promise.all(CONTENT_LOCALES.map(async (locale) => ({ locale, ...(await loadTranslations(locale, true)) })));
    const total = waiting.reduce((sum, item) => sum + item.entries.length, 0);
    const review = waiting.reduce((sum, item) => sum + item.review, 0);
    if (!total) return setSyncStatus(review ? { phase: "done", translated: 0, review } : null);

    let translated = 0;
    let reason: "browser" | "download" | "failed" | null = null;
    setSyncStatus({ phase: "working", done: 0, total });
    for (const { locale, entries } of waiting) {
      if (!entries.length) continue;
      const before = translated;
      try {
        if (!factory() || (await translatorStatus(locale)) === "no") { reason ??= "browser"; continue; }
        const result = await translateEntries(locale, entries, (progress) => { if (progress.download === undefined) setSyncStatus({ phase: "working", done: before + progress.done, total }); });
        translated += result.translated;
        if (result.failed) reason = "failed";
      } catch (error) {
        // The browser only downloads a language right after a click, and this runs a moment after the save.
        reason = error instanceof Error && error.name === "NotAllowedError" ? "download" : "failed";
      }
    }
    setSyncStatus(reason ? { phase: "todo", pending: total - translated, reason, review } : { phase: "done", translated, review });
  } catch (error) {
    console.warn("Could not check what needs translating.", error);
  }
}
