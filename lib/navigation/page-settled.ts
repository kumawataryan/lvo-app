"use client";

// Whether the page has finished its first load. Pictures below the first screen wait for this, so on a slow
// connection they don't share the line with the pictures the visitor is actually looking at. It also flips
// as soon as the visitor touches or scrolls, so nobody ever scrolls into empty cards.
const EVENTS = ["pointerdown", "touchstart", "keydown", "wheel", "scroll"] as const;
const listeners = new Set<() => void>();
let settled = false;
let listening = false;

function mark() {
  if (settled) return;
  settled = true;
  window.removeEventListener("load", mark);
  for (const event of EVENTS) window.removeEventListener(event, mark, true);
  for (const listener of [...listeners]) listener();
}

/** For useSyncExternalStore: `useSyncExternalStore(subscribeToPageSettled, isPageSettled, () => false)`. */
export function subscribeToPageSettled(listener: () => void) {
  listeners.add(listener);
  if (!listening && !settled) {
    listening = true;
    if (document.readyState === "complete") queueMicrotask(mark);
    else {
      window.addEventListener("load", mark);
      for (const event of EVENTS) window.addEventListener(event, mark, { capture: true, passive: true });
    }
  }
  return () => { listeners.delete(listener); };
}

// Moving between pages inside the app happens long after the first load, so there is nothing to wait for.
export const isPageSettled = () => settled || (typeof document !== "undefined" && document.readyState === "complete");
