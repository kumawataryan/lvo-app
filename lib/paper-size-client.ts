"use client";

import { useSyncExternalStore } from "react";

import { toPaperSize, type PaperSize } from "@/lib/paper-size";
import { hasSession, loadSupabase } from "@/lib/supabase/lazy";

// The paper size this person prints on: one choice for the whole site. Every Download and Print asks for the file in
// this size (see app/api/templates/[slug]/download). It is kept in this browser, and with the account so it is the
// same on their other devices. Until they choose, it goes by where they are.

const KEY = "lovely:paper-size";
const listeners = new Set<() => void>();
/** Undefined until it is first read from this browser; null when nothing was ever chosen. */
let chosen: PaperSize | null | undefined;
let guess: PaperSize | undefined;

function readChosen() {
  if (chosen === undefined) {
    try { chosen = toPaperSize(window.localStorage.getItem(KEY)); } catch { chosen = null; }
  }
  return chosen;
}

// The United States, Canada and Mexico print on US Letter; nearly everywhere else on A4. The time zone says where
// someone is better than the browser's language does: "English (US)" is the language of browsers all over the world.
const LETTER_ZONES = /^(?:US|Canada|Mexico)\/|^Pacific\/Honolulu$|^America\/(?:New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak|Detroit|Boise|Menominee|Indianapolis|Louisville|Indiana\/.+|Kentucky\/.+|North_Dakota\/.+|Toronto|Montreal|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Moncton|Glace_Bay|Goose_Bay|Iqaluit|Rankin_Inlet|Resolute|Cambridge_Bay|Inuvik|Yellowknife|Whitehorse|Dawson|Dawson_Creek|Fort_Nelson|Swift_Current|Thunder_Bay|Nipigon|Atikokan|Creston|Blanc-Sablon|Mexico_City|Monterrey|Cancun|Merida|Chihuahua|Ciudad_Juarez|Ojinaga|Matamoros|Hermosillo|Mazatlan|Bahia_Banderas|Tijuana|Puerto_Rico)$/;

function guessed(): PaperSize {
  if (!guess) {
    try { guess = LETTER_ZONES.test(Intl.DateTimeFormat().resolvedOptions().timeZone) ? "letter" : "a4"; } catch { guess = "a4"; }
  }
  return guess;
}

/** The size to ask for, for code that runs outside a component (a download or a print). */
export const getPaperSize = (): PaperSize => readChosen() ?? guessed();

function keep(size: PaperSize) {
  chosen = size;
  try { window.localStorage.setItem(KEY, size); } catch { /* Private windows: the choice lasts until the page is left. */ }
  listeners.forEach((listener) => listener());
}

async function saveToAccount(size: PaperSize) {
  if (!hasSession()) return;
  try {
    const supabase = await loadSupabase();
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const { error } = await supabase.from("user_profiles").upsert({ user_id: session.user.id, paper_size: size }, { onConflict: "user_id" });
    // The choice still holds in this browser, and is offered to the account again on the next visit.
    if (error) console.error("Unable to save the paper size", error.message);
  } catch { /* As above. */ }
}

/** The person's own choice, from the paper size menu. */
export function setPaperSize(size: PaperSize) {
  keep(size);
  void saveToAccount(size);
}

/** Takes the size saved with the account, once it has loaded. An account without one gets this browser's choice. */
export function adoptAccountPaperSize(value: unknown) {
  const account = toPaperSize(value);
  const here = readChosen();
  if (account) {
    if (account !== here) keep(account);
  } else if (here) {
    void saveToAccount(here);
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // A choice made in another tab.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== KEY) return;
    chosen = toPaperSize(event.newValue);
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}

/** The size in use. A4 while the page is drawn on the server: the real one follows as soon as the browser has it. */
export function usePaperSize(): PaperSize {
  return useSyncExternalStore(subscribe, getPaperSize, () => "a4");
}

// Asking once. Before the first Download or Print, someone who has never chosen a size is asked (by
// components/paper-size-prompt.tsx); after that the choice is remembered, and Profile is where it changes.
type Ask = (answer: (size: PaperSize) => void) => void;
let ask: Ask | null = null;
let asking: Promise<PaperSize> | null = null;

/** Lets the prompt take the question. Returns a function that lets go of it. */
export function handlePaperSizeQuestion(handler: Ask) {
  ask = handler;
  return () => { if (ask === handler) ask = null; };
}

/** What the guess would be, for the prompt to suggest. */
export const suggestedPaperSize = (): PaperSize => guessed();

/**
 * The size for a Download or Print about to start: the person's choice, or, if they never made one, their answer
 * to the question (several at once share one question). Without a prompt on the page, the guess.
 */
export function confirmPaperSize(): Promise<PaperSize> {
  const known = readChosen();
  if (known) return Promise.resolve(known);
  if (!ask) return Promise.resolve(guessed());
  asking ??= new Promise<PaperSize>((resolve) => ask!((size) => { asking = null; resolve(size); }));
  return asking;
}
