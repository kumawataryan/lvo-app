/** Where a sign-up came from, in words the team uses: "Instagram", "Google search", "Direct"... */
export type SourceRow = { utm_source: string | null; utm_medium: string | null; utm_campaign: string | null; referrer_host: string | null } | null | undefined;

const RULES: [RegExp, string][] = [
  [/instagram|^ig$/, "Instagram"],
  [/pinterest|pin\.it/, "Pinterest"],
  [/facebook|^fb$|fb\.com|messenger/, "Facebook"],
  [/youtube|youtu\.be/, "YouTube"],
  [/whatsapp|wa\.me/, "WhatsApp"],
  [/chatgpt|openai|perplexity|gemini|claude|copilot/, "AI assistants"],
  [/bing|duckduckgo|yahoo|ecosia|yandex|baidu/, "Other search engines"],
];

export function channelFor(row: SourceRow) {
  if (!row) return "Not tracked";
  const source = (row.utm_source ?? "").toLowerCase();
  const medium = (row.utm_medium ?? "").toLowerCase();
  const referrer = (row.referrer_host ?? "").toLowerCase();
  if (!source && !medium && !referrer) return row.utm_campaign ? "Campaign" : "Direct";
  if (/e-?mail|newsletter/.test(medium) || /brevo|newsletter/.test(source)) return "Email";
  const google = source === "google" || /(^|\.)google\./.test(referrer);
  if (google) return /cpc|ppc|paid|ads/.test(medium) ? "Google Ads" : "Google search";
  const text = `${source} ${referrer}`;
  for (const [pattern, name] of RULES) if (pattern.test(text)) return name;
  if (source) return source.charAt(0).toUpperCase() + source.slice(1);
  return "Other websites";
}
