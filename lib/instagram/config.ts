/** The Instagram account people subscribe to. Change it here and every link and message follows. */
export const INSTAGRAM_HANDLE = "followlvo";

export const INSTAGRAM_PROFILE_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}/`;
/** Opens a DM with the account in the Instagram app (or the website on desktop). */
export const INSTAGRAM_DM_URL = `https://ig.me/m/${INSTAGRAM_HANDLE}`;
/** Where subscribers cancel or get help with billing. Instagram bills them, not us. */
export const INSTAGRAM_BILLING_HELP_URL = "https://help.instagram.com/";

/**
 * YouTube video showing how to subscribe on Instagram and send the code. PLACEHOLDER: this is a generic sample
 * video. Replace it with the ID of your own walkthrough (the part after "v=" in the YouTube link).
 */
export const INSTAGRAM_DEMO_VIDEO_ID = "M7lc1UVf-VE";

/** Each approval or extension grants this much access: a month plus a few days' grace for the manual check. */
export const ACCESS_PERIOD_DAYS = 35;

export type InstagramStatus = "started" | "pending" | "approved" | "rejected";

export const REJECT_REASONS = {
  not_subscribed: "We couldn't find an active subscription for this Instagram account.",
  no_dm: "We didn't receive a DM with your code from this Instagram account.",
  wrong_username: "The Instagram username doesn't match the account that messaged us.",
} as const;
export type RejectReason = keyof typeof REJECT_REASONS;

export function isRejectReason(value: unknown): value is RejectReason {
  return typeof value === "string" && value in REJECT_REASONS;
}

/**
 * Accepts "@name", "name", or a pasted profile link and returns the lowercase username, or null if it can't be one.
 * Instagram usernames are up to 30 letters, numbers, periods and underscores, without a leading, trailing or double period.
 */
export function normalizeInstagramUsername(value: unknown) {
  if (typeof value !== "string") return null;
  const username = value
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "")
    .toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(username)) return null;
  if (username.startsWith(".") || username.endsWith(".") || username.includes("..")) return null;
  return username;
}
