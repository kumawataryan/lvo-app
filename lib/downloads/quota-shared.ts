/** How many of the templates marked free a free account can download each day. Paid templates need a subscription. */
export const FREE_DAILY_DOWNLOADS = 3;

/** What a free account has left today. Subscribers have no limit and get no quota at all. */
export type DownloadQuota = { limit: number; used: number; left: number; /** When the next day's downloads arrive (ISO time). */ resetsAt: string };
