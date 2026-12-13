// Pages opened inside the site since it was loaded. Only used by browsers without the Navigation API.
let startPath: string | null = null;
let moved = false;

/** Called with each page shown, so Back knows whether someone came from another page of ours. */
export function notePage(path: string) {
  if (startPath === null) startPath = path;
  else if (path !== startPath) moved = true;
}

/**
 * Back, without ever leaving the site. Someone who opened a shared link has no page of ours behind them: the browser's
 * own back would return them to WhatsApp, or do nothing in a new tab. They go to the home page instead, in place of
 * this page, so the phone's back button doesn't bring them round to it again.
 */
export function goBack(router: { back: () => void; replace: (href: string) => void }, home = "/") {
  // Lists only this site's own pages, unlike history.length, which counts other sites too.
  const index = (window as { navigation?: { currentEntry: { index: number } | null } }).navigation?.currentEntry?.index;
  if (index === undefined ? moved : index > 0) router.back();
  else router.replace(home);
}
