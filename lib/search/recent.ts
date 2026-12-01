// The last few searches on this device, shared by the search popup and the search page.
const KEY = "lvo-recent-searches";
const LIMIT = 5;
const NONE: string[] = [];
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached: string[] = NONE;

/** Returns the same array until it changes, as useSyncExternalStore needs. */
export function readRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      const stored: unknown = JSON.parse(raw ?? "[]");
      cached = Array.isArray(stored) ? stored.filter((item): item is string => typeof item === "string").slice(0, LIMIT) : NONE;
    }
    return cached;
  } catch {
    return NONE;
  }
}

export const noRecentSearches = () => NONE;

export function subscribeRecentSearches(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function write(items: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items.slice(0, LIMIT)));
  } catch {
    // Storage can be blocked; recent searches are just a convenience.
  }
  listeners.forEach((listener) => listener());
}

export function rememberSearch(query: string) {
  const term = query.trim().slice(0, 80);
  if (term) write([term, ...readRecentSearches().filter((item) => item.toLowerCase() !== term.toLowerCase())]);
}

export function forgetSearch(query: string) {
  write(readRecentSearches().filter((item) => item !== query));
}
