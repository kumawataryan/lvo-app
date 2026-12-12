"use client";

// Whether the visitor has touched, scrolled, typed or moved the mouse yet. Heavy extras that nobody asked for
// (background and preview videos) wait for this, so the first paint of a page isn't competing with megabytes of
// video for the same connection. For a real visitor it happens within a moment of arriving.
const EVENTS = ["pointerdown", "pointermove", "touchstart", "keydown", "wheel", "scroll"] as const;
const listeners = new Set<() => void>();
let interacted = false;
let listening = false;

function mark() {
  interacted = true;
  for (const event of EVENTS) window.removeEventListener(event, mark, true);
  for (const listener of [...listeners]) listener();
}

/** For useSyncExternalStore: `useSyncExternalStore(subscribeToInteraction, hasInteracted, () => false)`. */
export function subscribeToInteraction(listener: () => void) {
  listeners.add(listener);
  if (!listening && !interacted) {
    listening = true;
    // Captured, because scrolling happens inside the page's own scroll areas and doesn't bubble up to the window.
    for (const event of EVENTS) window.addEventListener(event, mark, { capture: true, passive: true });
  }
  return () => { listeners.delete(listener); };
}

export const hasInteracted = () => interacted;
