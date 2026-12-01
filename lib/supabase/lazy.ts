"use client";

/** The database client is large, so pages load it when it's first needed instead of at startup. */
export async function loadSupabase() {
  return (await import("./client")).createSupabaseBrowserClient();
}

/** Whether this browser holds a sign-in. If not, nothing personal needs loading at all. */
export function hasSession() {
  return /(?:^|;\s*)sb-[^=]*-auth-token/.test(document.cookie);
}
