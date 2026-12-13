"use client";

import { useSyncExternalStore } from "react";

import type { Template } from "@/components/craft-app";
import { getDownloadQuota, hasDownloaded, holdLimitPrompt, openDownloadLimit } from "@/lib/downloads/quota-client";
import { runPrintJob } from "@/lib/printing/print-job";
import { hasSession } from "@/lib/supabase/lazy";

// Drag a craft to the bottom of the screen to print it. This file holds what the screen shows (the dock a card is
// dropped on, the line that says how the print is going) and the queue of crafts being printed, one at a time.
// The gesture itself is in ./sensor.ts and the pieces on screen in components/print-dock.tsx.
// It must not import components/craft-app.tsx at runtime: that would pull the whole app into every page.

export type PrintPayload = { template: Template; subscribed: boolean };

/** What dropping this craft would do, known before the drop so the dock can say it. */
export type PrintVerdict = "print" | "signin" | "paid" | "limit" | "cannot";

export type PrintDock = {
  payload: PrintPayload;
  verdict: PrintVerdict;
  input: "touch" | "mouse";
  /** The card is over the dock: letting go prints. */
  armed: boolean;
  /** The card was held and let go without dragging (touch): the dock stays a moment as a Print button. */
  pinned: boolean;
  /** False while the dock leaves; what it showed stays, so it does not go blank on its way out. */
  open: boolean;
  /** Free downloads left today when this drop would use one; null when it uses none. */
  spends: number | null;
};

export type PrintNote = { kind: "printed" | "load-failed" | "print-failed" | "none" | "busy"; payload: PrintPayload | null };

type State = {
  /** A craft card is on the page, so the dock is worth loading. */
  wanted: boolean;
  dock: PrintDock | null;
  /** Crafts being printed; the first is the one being got ready now. */
  jobs: PrintPayload[];
  note: PrintNote | null;
  signIn: boolean;
  tip: "touch" | "mouse" | null;
  /** Said to screen readers. */
  say: string;
};

const INITIAL: State = { wanted: false, dock: null, jobs: [], note: null, signIn: false, tip: null, say: "" };
let state = INITIAL;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  if ("dock" in patch) document.documentElement.toggleAttribute("data-print-dock", Boolean(state.dock?.open));
  listeners.forEach((listener) => listener());
}

export const usePrintDragState = () => useSyncExternalStore(subscribe, () => state, () => INITIAL);
/** Whether this craft is in the print queue, for its card's Print button. */
export const usePrintBusy = (id: string) => useSyncExternalStore(subscribe, () => state.jobs.some((job) => job.template.id === id), () => false);
export const usePrintLayerWanted = () => useSyncExternalStore(subscribe, () => state.wanted, () => false);
export const getPrintDock = () => state.dock;

export function wantPrintLayer() { if (!state.wanted) set({ wanted: true }); }

// Whether the visitor is signed in, as the server saw it (see components/phone-hint.tsx). Only a hint: the
// server's own answer still decides when a file is asked for.
let signedIn = true;
export function setSignedInHint(value: boolean) { signedIn = value; }

// --- Where the dock is ---------------------------------------------------------------------------------------
// The zone a card is dropped in is worked out from these numbers and the window, never from the dock's own
// box: the dock is still sliding in while the first drags reach it.
export const DOCK_WIDE_FROM = 1033;
export const DOCK_WIDE = { width: 520, height: 112, bottom: 24, side: 24 };

export function inPrintZone(x: number, y: number, leaving = false) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  // Phones and tablets: the whole bottom strip, so the thumb only has to go down.
  if (width < DOCK_WIDE_FROM) return y >= height - (leaving ? 184 : 168);
  const dockWidth = Math.min(DOCK_WIDE.width, width - DOCK_WIDE.side * 2);
  const grow = leaving ? 64 : 48;
  return x >= (width - dockWidth) / 2 - grow && x <= (width + dockWidth) / 2 + grow && y >= height - DOCK_WIDE.bottom - DOCK_WIDE.height - grow;
}

// --- What a drop would do ------------------------------------------------------------------------------------

/** Crafts waiting in the queue that will each use one of today's free downloads. */
const queuedSpends = () => state.jobs.filter((job) => !job.subscribed && !hasDownloaded(job.template.id)).length;

/** Free downloads left today if this craft would use one; null when it uses none (a plan, or a craft they already have). */
function spendsFor({ template, subscribed }: PrintPayload) {
  if (subscribed || !template.isFree || hasDownloaded(template.id)) return null;
  const quota = getDownloadQuota();
  return quota ? quota.left - queuedSpends() : null;
}

export function printVerdict(payload: PrintPayload): PrintVerdict {
  const { template, subscribed } = payload;
  if (!template.canPrint) return "cannot";
  // Said first, also to someone signed out: an account alone would not open it.
  if (!subscribed && !template.isFree) return "paid";
  // The hint is as old as the page: a sign-in made since then shows in the browser's own cookie.
  if (!signedIn && !hasSession()) return "signin";
  if (subscribed) return "print";
  // When today's count is not known yet the server decides.
  const left = spendsFor(payload);
  return left !== null && left <= 0 ? "limit" : "print";
}

// --- The line that says how it is going ------------------------------------------------------------------------

let noteTimer: number | undefined;
function showNote(note: PrintNote, lasts: number) {
  window.clearTimeout(noteTimer);
  set({ note });
  noteTimer = window.setTimeout(() => set({ note: null }), lasts);
}

// Emptied first, then filled: a screen reader says nothing when the same words are put there twice.
let sayTimer: number | undefined;
function announce(text: string) {
  window.clearTimeout(sayTimer);
  if (state.say) set({ say: "" });
  sayTimer = window.setTimeout(() => set({ say: text }), 50);
}

/** A note about a craft that failed carries a way out (try again, download): it is not replaced by later news. */
const failureNote = () => (state.note && state.note.kind !== "printed" && state.note.kind !== "busy" ? state.note : null);
export function dismissPrintNote() { window.clearTimeout(noteTimer); set({ note: null }); }

export const closePrintSignIn = () => set({ signIn: false });

// --- The queue -------------------------------------------------------------------------------------------------

const MAX_WAITING = 6;
let running = false;
const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/** Prints a craft, or says why it cannot be: every Print on a card, dragged or tapped, comes through here. */
export function requestPrint(payload: PrintPayload, { first = false }: { /** Ahead of the crafts already waiting (a retry). */ first?: boolean } = {}) {
  // Already on its way.
  if (state.jobs.some((job) => job.template.id === payload.template.id)) return;
  const verdict = printVerdict(payload);
  if (verdict === "cannot") { announce("This craft can't be printed"); return; }
  if (verdict === "signin") { set({ signIn: true }); announce("Taking you to sign in"); return; }
  if (verdict === "paid" || verdict === "limit") { openDownloadLimit(verdict); return; }
  if (state.jobs.length > MAX_WAITING) { if (!failureNote()) showNote({ kind: "busy", payload: null }, 1600); announce("Printing these first"); return; }
  const failed = failureNote();
  const keepNote = failed && failed.payload?.template.id !== payload.template.id;
  if (!keepNote) window.clearTimeout(noteTimer);
  const [current, ...waiting] = state.jobs;
  set({ note: keepNote ? state.note : null, tip: null, jobs: !current ? [payload] : first ? [current, payload, ...waiting] : [...state.jobs, payload] });
  void runQueue();
}

async function runQueue() {
  if (running) return;
  running = true;
  // The plan screen that follows the last free download waits until the prints are through.
  holdLimitPrompt(true);
  try {
    while (state.jobs.length) {
      const job = state.jobs[0];
      const { name } = job.template;
      announce(`Getting ${name} ready to print`);
      const outcome = await runPrintJob(job.template).catch(() => "print-failed" as const);
      // A sign-in, a used-up day or a browser that cannot print stops the others too: they would end the same way.
      const stops = outcome === "signin" || outcome === "limit" || outcome === "none";
      const jobs = stops ? [] : state.jobs.filter((queued) => queued !== job);
      if (outcome === "printed") {
        set({ jobs });
        finishTip();
        if (!failureNote()) showNote({ kind: "printed", payload: job }, jobs.length ? 1000 : 1600);
        announce(`${name} opened for printing`);
      } else if (outcome === "signin") { set({ jobs, signIn: true }); announce("Taking you to sign in"); }
      else if (outcome === "paid") { set({ jobs }); openDownloadLimit("paid"); }
      else if (outcome === "none" || outcome === "load-failed" || outcome === "print-failed") {
        set({ jobs });
        showNote({ kind: outcome, payload: job }, 8000);
        announce(outcome === "none" ? "This browser can't print files" : `Couldn't print ${name}`);
      } else set({ jobs });
      // The print dialog is only asked for, not closed, when a job ends: the next one waits for it to settle.
      if (state.jobs.length) await pause(outcome === "printed" ? 1000 : 300);
    }
  } finally {
    running = false;
    holdLimitPrompt(false);
  }
}

// --- The dock, as the gesture drives it ---------------------------------------------------------------------

let dockTimer: number | undefined;

/** A card was picked up. Answers what dropping it would do. */
export function liftPrintCard(payload: PrintPayload, input: "touch" | "mouse") {
  window.clearTimeout(dockTimer);
  const verdict = printVerdict(payload);
  set({ tip: null, dock: { payload, verdict, input, armed: false, pinned: false, open: true, spends: verdict === "print" ? spendsFor(payload) : null } });
  return verdict;
}

export function armPrintDock(armed: boolean) {
  if (state.dock && state.dock.open && state.dock.armed !== armed) set({ dock: { ...state.dock, armed } });
}

export function closePrintDock() {
  window.clearTimeout(dockTimer);
  if (state.dock?.open) set({ dock: { ...state.dock, open: false, armed: false } });
}

/** The card was let go over the dock. */
export function dropPrintCard() {
  const dock = state.dock;
  if (!dock?.open) return;
  // The dock stays a moment longer, while the card's picture slides into it.
  window.clearTimeout(dockTimer);
  dockTimer = window.setTimeout(closePrintDock, 260);
  if (dock.verdict !== "cannot") requestPrint(dock.payload);
}

/** The card was held and let go where it was: the dock stays for a moment, as a button. */
export function pinPrintDock() {
  const dock = state.dock;
  if (!dock?.open) return;
  set({ dock: { ...dock, armed: false, pinned: true } });
  window.clearTimeout(dockTimer);
  // A craft that cannot be printed only needs long enough to be read.
  dockTimer = window.setTimeout(closePrintDock, dock.verdict === "cannot" ? 1600 : 5000);
}

// --- The one-time tip ------------------------------------------------------------------------------------------
// Nothing on a card says it can be dragged, so the first visits get one line about it. At most once a visit and
// on two visits; never again after "Got it" or after a first print.

const TIP_KEY = "lovely:print-drag-tip";
let tipTimer: number | undefined;
let tipSeen = false;

export function offerPrintTip() {
  if (tipSeen || state.tip || state.dock?.open || state.jobs.length || state.note || state.signIn) return;
  if (document.querySelector("[role=dialog], [role=alertdialog]") || !document.querySelector("[data-print-card]")) return;
  try {
    const stored = window.localStorage.getItem(TIP_KEY);
    const shown = Number(stored) || 0;
    if (stored === "done" || shown >= 2) { tipSeen = true; return; }
    window.localStorage.setItem(TIP_KEY, String(shown + 1));
  } catch {
    // Without storage the tip could not be remembered, and would come back on every page.
    tipSeen = true;
    return;
  }
  tipSeen = true;
  set({ tip: window.matchMedia("(hover: hover) and (pointer: fine)").matches ? "mouse" : "touch" });
  tipTimer = window.setTimeout(() => set({ tip: null }), 8000);
}

function finishTip() {
  tipSeen = true;
  try { window.localStorage.setItem(TIP_KEY, "done"); } catch { /* It may show once more. */ }
}

export function dismissPrintTip() {
  window.clearTimeout(tipTimer);
  finishTip();
  set({ tip: null });
}
