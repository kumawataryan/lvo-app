/** Extra free downloads each person gets when a friend joins. They do not expire. */
export const INVITE_BONUS = 5;
/** How many friends one person is rewarded for. Friends who join after that still get theirs. */
export const INVITE_MAX_REWARDS = 10;

/** What kind of link brought someone here. */
export type InviteSource = "invite" | "collection" | "set";
/** The link a new visitor came from: whose it was, and the shared thing to bring them back to after they join. */
export type InviteVisit = { code: string; source: InviteSource; slug?: string };

/** A person's own invite, as their profile shows it. */
export type InviteStatus = { code: string; joined: number; rewarded: number };

const CODE = /^[a-z0-9]{8}$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const isInviteCode = (value: unknown): value is string => typeof value === "string" && CODE.test(value);

// Remembers the link while the visitor looks around, until they have joined.
export const INVITE_COOKIE = "lovely-invite";
export const INVITE_COOKIE_SECONDS = 30 * 24 * 60 * 60;

export const writeInviteVisit = ({ code, source, slug }: InviteVisit) => [code, source, slug ?? ""].join(".");

/** Reads what writeInviteVisit wrote. Null for anything else: the cookie comes from the browser, so it is not trusted. */
export function readInviteVisit(value: string | undefined | null): InviteVisit | null {
  const [code, source, slug] = value?.split(".") ?? [];
  if (!isInviteCode(code) || (source !== "invite" && source !== "collection" && source !== "set")) return null;
  return { code, source, ...(slug && slug.length <= 200 && SLUG.test(slug) ? { slug } : {}) };
}

/** Where the shared thing is, for someone who has just joined. Null when the link was a plain invite. */
export function inviteDestination({ source, slug }: InviteVisit) {
  if (!slug) return null;
  if (source === "collection") return `/c/${slug}`;
  return source === "set" ? `/sets?open=${slug}` : null;
}

/** Someone who signed in but has not finished setting up is sent here: it keeps the link, then continues the setup. */
export const inviteStartPath = (visit: InviteVisit) => `/api/invite/start?visit=${encodeURIComponent(writeInviteVisit(visit))}`;
