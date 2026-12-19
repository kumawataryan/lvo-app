"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, Languages, LoaderCircle, Search } from "lucide-react";

import { LOCALE_NAMES } from "@/i18n/config";
import { loadEntries, saveByHand, translateEntries, translatorStatus, type TranslateProgress } from "@/lib/content/browser-translator";
import { CONTENT_LOCALES, TRANSLATABLE, TRANSLATABLE_TABLES, fieldLabel, type TranslatableTable, type TranslationEntry } from "@/lib/content/translatable";

const SHOWN = 100;
const keyOf = (entry: Pick<TranslationEntry, "table" | "id" | "field">) => `${entry.table}:${entry.id}:${entry.field}`;
const needsWork = (entry: TranslationEntry) => entry.state !== "ok";
const automatic = (entry: TranslationEntry) => entry.state === "missing" || entry.state === "outdated";

const STATE_NOTE: Record<TranslationEntry["state"], { text: string; tone: string } | null> = {
  missing: { text: "Not translated yet", tone: "text-amber-700" },
  outdated: { text: "English changed since it was translated", tone: "text-amber-700" },
  review: { text: "English changed since you corrected this. Check it still fits.", tone: "text-amber-700" },
  ok: null,
};

export function TranslationsScreen() {
  const [locale, setLocale] = useState<string>(CONTENT_LOCALES[0]);
  const [entries, setEntries] = useState<TranslationEntry[] | null>(null);
  const [table, setTable] = useState<TranslatableTable>("templates");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(SHOWN);
  const [browser, setBrowser] = useState<"ready" | "download" | "no" | null>(null);
  const [progress, setProgress] = useState<TranslateProgress | null>(null);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  const load = useCallback(async () => {
    try {
      setEntries(await loadEntries(locale, false));
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Could not load the translations.", bad: true });
    }
  }, [locale]);

  useEffect(() => {
    let current = true;
    void Promise.all([loadEntries(locale, false).catch(() => null), translatorStatus(locale)]).then(([loaded, status]) => {
      if (!current) return;
      if (loaded) setEntries(loaded);
      else setMessage({ text: "Could not load the translations.", bad: true });
      setBrowser(status);
    });
    return () => { current = false; };
  }, [locale]);

  const waiting = useMemo(() => (entries ?? []).filter(automatic), [entries]);
  const openByTable = useMemo(() => {
    const counts = new Map<TranslatableTable, number>();
    for (const entry of entries ?? []) if (needsWork(entry)) counts.set(entry.table, (counts.get(entry.table) ?? 0) + 1);
    return counts;
  }, [entries]);

  const needle = query.trim().toLowerCase();
  const visible = (entries ?? []).filter((entry) => entry.table === table && (!onlyOpen || needsWork(entry)) && (!needle || `${entry.english} ${entry.text}`.toLowerCase().includes(needle)));
  const languageName = LOCALE_NAMES[locale as keyof typeof LOCALE_NAMES] ?? locale;

  const translateWaiting = async () => {
    setMessage(null);
    setProgress({ done: 0, total: waiting.length });
    try {
      const result = await translateEntries(locale, waiting, setProgress);
      setMessage(result.skipped
        ? { text: "This browser cannot translate. Open this page in Chrome on a computer.", bad: true }
        : { text: `Translated ${result.translated}.${result.failed ? ` ${result.failed} could not be translated; try again.` : ""}`, bad: result.failed > 0 });
    } catch (error) {
      setMessage({ text: error instanceof Error && error.name === "NotAllowedError" ? "Chrome needs a fresh click to download the language. Press the button again." : "The browser could not start translating. Try again.", bad: true });
    }
    setProgress(null);
    await load();
    setBrowser(await translatorStatus(locale));
  };

  const saveOne = async (entry: TranslationEntry, text: string) => {
    setMessage(null);
    try {
      await saveByHand(locale, entry, text);
      const trimmed = text.trim();
      setEntries((current) => current?.map((item) => (keyOf(item) === keyOf(entry) ? { ...item, text: trimmed, edited: Boolean(trimmed), state: trimmed ? "ok" : "missing" } : item)) ?? null);
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Could not save this translation.", bad: true });
      throw error;
    }
  };

  return (
    <section className="relative w-full text-black">
      <div className="flex w-full flex-col pb-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-2xl font-semibold tracking-tight">Translations</p>
          <div className="flex items-center gap-2">
            {CONTENT_LOCALES.length > 1 ? (
              <select aria-label="Language" value={locale} onChange={(event) => { setEntries(null); setBrowser(null); setShown(SHOWN); setLocale(event.target.value); }} className="h-11 rounded-xl bg-[#f2f2f2] px-3 text-sm font-semibold outline-none">
                {CONTENT_LOCALES.map((item) => <option key={item} value={item}>{LOCALE_NAMES[item]}</option>)}
              </select>
            ) : null}
            <button type="button" disabled={!waiting.length || Boolean(progress) || browser === "no" || browser === null} onClick={() => void translateWaiting()} className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition active:scale-95 disabled:opacity-40">
              {progress ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Languages className="h-4 w-4" />}
              {progress
                ? progress.download !== undefined && progress.download < 1 ? `Downloading ${languageName} ${Math.round(progress.download * 100)}%` : `Translating ${progress.done} of ${progress.total}`
                : waiting.length ? `Translate missing (${waiting.length})` : "Nothing to translate"}
            </button>
          </div>
        </div>
        <p className="mt-1 max-w-3xl text-sm text-black/60">
          What visitors read in {languageName}. New crafts, categories and sets are translated when you save them in Chrome on a computer. Anything you correct here is kept: it is never translated over again.
        </p>

        {browser === "no" ? (
          <p className="mt-4 flex gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            This browser cannot translate by itself. Automatic translation works in Chrome or Edge on a computer. You can still type translations here.
          </p>
        ) : null}
        {browser === "download" && waiting.length ? <p className="mt-4 rounded-xl bg-[#f2f2f2] px-4 py-3 text-sm text-black/70">The first time, Chrome downloads {languageName} to this computer. It takes a moment and happens once.</p> : null}
        {message ? <p role={message.bad ? "alert" : "status"} className={`mt-4 rounded-xl px-4 py-3 text-sm ${message.bad ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"}`}>{message.text}</p> : null}

        <div className="mt-5 flex flex-wrap gap-2">
          {TRANSLATABLE_TABLES.map((item) => {
            const open = openByTable.get(item) ?? 0;
            return (
              <button key={item} type="button" aria-pressed={table === item} onClick={() => { setTable(item); setShown(SHOWN); }} className={`flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold transition active:scale-95 ${table === item ? "bg-black text-white" : "bg-[#f2f2f2] text-black/70 hover:text-black"}`}>
                {TRANSLATABLE[item].label}
                {open ? <span className={`rounded-full px-1.5 text-[11px] ${table === item ? "bg-white/20" : "bg-amber-100 text-amber-800"}`}>{open}</span> : null}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-xl bg-[#f2f2f2] px-4 ring-black/10 focus-within:ring-2">
            <Search aria-hidden="true" className="h-4 w-4 text-black/55" />
            <input value={query} onChange={(event) => { setQuery(event.target.value); setShown(SHOWN); }} placeholder={`Search English or ${languageName}`} className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" />
          </label>
          <label className="flex h-12 cursor-pointer items-center gap-2 rounded-xl bg-[#f2f2f2] px-4 text-sm font-medium">
            <input type="checkbox" checked={onlyOpen} onChange={(event) => { setOnlyOpen(event.target.checked); setShown(SHOWN); }} className="h-4 w-4 accent-black" />
            Needs attention only
          </label>
        </div>

        {entries === null ? (
          <p className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-[#f2f2f2] px-4 py-8 text-sm text-black/60"><LoaderCircle className="h-4 w-4 animate-spin" />Loading translations</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {visible.length === 0 ? <li className="rounded-xl bg-[#f2f2f2] px-4 py-6 text-center text-sm text-black/60">{needle || onlyOpen ? "Nothing matches." : "Nothing to translate here yet."}</li> : null}
            {visible.slice(0, shown).map((entry) => <EntryRow key={`${locale}:${keyOf(entry)}`} entry={entry} languageName={languageName} onSave={saveOne} />)}
          </ul>
        )}
        {visible.length > shown ? <button type="button" onClick={() => setShown((current) => current + SHOWN)} className="mt-3 h-12 w-full rounded-xl bg-[#f2f2f2] text-sm font-semibold">Show more ({visible.length - shown} left)</button> : null}
      </div>
    </section>
  );
}

function EntryRow({ entry, languageName, onSave }: { entry: TranslationEntry; languageName: string; onSave: (entry: TranslationEntry, text: string) => Promise<void> }) {
  const [text, setText] = useState(entry.text);
  const [saving, setSaving] = useState(false);
  const changed = text.trim() !== entry.text.trim();
  const note = STATE_NOTE[entry.state];
  const long = entry.english.length > 70;

  const save = async () => {
    setSaving(true);
    try { await onSave(entry, text); } catch { /* The screen shows why. */ }
    setSaving(false);
  };

  return (
    <li className="rounded-xl bg-[#f2f2f2] p-3">
      <div className="grid gap-3 md:grid-cols-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-black/50">{fieldLabel(entry.table, entry.field)} · English</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm text-black/80">{entry.english}</p>
        </div>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-black/50">
            {languageName}
            {entry.edited && entry.state === "ok" ? <span className="rounded-full bg-black/10 px-1.5 py-px normal-case tracking-normal text-black/60">Corrected by hand</span> : null}
          </p>
          <textarea
            aria-label={`${languageName}: ${entry.english.slice(0, 60)}`}
            value={text}
            rows={long ? Math.min(8, Math.ceil(entry.english.length / 55)) : 1}
            onChange={(event) => setText(event.target.value)}
            className="mt-1 w-full resize-y rounded-lg bg-white px-3 py-2 text-sm outline-none ring-black/10 focus:ring-2"
          />
          <div className="mt-1 flex min-h-8 items-center justify-between gap-2">
            <p className={`text-xs ${note?.tone ?? "text-black/50"}`}>{changed ? "Not saved yet" : note?.text ?? ""}</p>
            {changed || entry.state === "review" ? (
              <button type="button" disabled={saving} onClick={() => void save()} className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-black px-3 text-xs font-semibold text-white transition active:scale-95 disabled:opacity-60">
                {saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                {changed ? "Save" : "Still correct"}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </li>
  );
}
