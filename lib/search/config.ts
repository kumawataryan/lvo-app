/**
 * Master switch for search alerts ("notify me" push notifications). While false: no UI, no new subscriptions,
 * no searches linked to a device, and nothing is sent. Anonymous search counts are separate and stay on.
 * To turn on: set to true and add { "path": "/api/cron/search-alerts", "schedule": "30 11 * * *" } to vercel.json.
 */
export const SEARCH_ALERTS_ENABLED: boolean = false;
