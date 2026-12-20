// The "complete your profile" card on a craft's page: whether this device was told "not now".

const DISMISSED_KEY = "lovely:profile-prompt-dismissed";
const listeners = new Set<() => void>();

export const subscribeProfilePrompt = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export function profilePromptDismissed() {
  try { return localStorage.getItem(DISMISSED_KEY) === "1"; } catch { return false; }
}

/** Stops the card from showing again on this device. Home keeps its "add your child" tile. */
export function dismissProfilePrompt() {
  try { localStorage.setItem(DISMISSED_KEY, "1"); } catch { /* storage unavailable: it only hides for this visit */ }
  listeners.forEach((listener) => listener());
}
