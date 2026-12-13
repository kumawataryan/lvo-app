/** How many of the templates marked free a free account can download each day. Paid templates need a subscription. */
export const FREE_DAILY_DOWNLOADS = 3;

/** With a plan: how many premium crafts a day, and, counted apart, how many free ones. */
export const PLAN_DAILY_DOWNLOADS = 10;

/** What someone with a plan has left today, after asking for one craft. `free` says which of the two counts that craft is in. */
export type PlanDay = { limit: number; free: boolean; freeLeft: number; premiumLeft: number; /** When the next day's downloads arrive (ISO time). */ resetsAt: string };

/** What a free account has left today. Subscribers have their own limits (PlanDay) and get no quota. */
export type DownloadQuota = { limit: number; used: number; /** Everything they can still download now: the rest of today's, plus the extra ones. */ left: number; /** Extra downloads from inviting friends. They do not expire, and are used after the day's. */ bonus: number; /** When the next day's downloads arrive (ISO time). */ resetsAt: string };
