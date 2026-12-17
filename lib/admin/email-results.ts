import "server-only";

import { FLOW_GROUPS } from "@/lib/admin/automations";
import { isPaid, listAllPurchases, type MoneyByCurrency, type PurchaseRow } from "@/lib/admin/metrics";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Someone "bought after" an email if they started a paid plan within this long of getting it. */
export const RESULT_WINDOW_DAYS = 7;

export type EmailResult = {
  key: string;
  name: string;
  kind: "automatic" | "own" | "broadcast";
  /** When it went out, for a one-off send from the Email customers page. */
  sentAt: string | null;
  people: number;
  bought: number;
  revenue: MoneyByCurrency;
};

type Send = { key: string; userId: string; sentAt: string };

async function readAll<T>(table: string, columns: string, since: string, timeColumn: string) {
  const supabase = createSupabaseServiceRoleClient();
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(columns).gte(timeColumn, since).range(from, from + 999);
    if (error) return rows;
    rows.push(...((data ?? []) as unknown as T[]));
    if (!data || data.length < 1000) return rows;
  }
}

/**
 * For every email sent in the last `days` days (automatic, the team's own automatic ones, and sends from the Email
 * customers page): how many people got it, and how many of them started a paid plan within 7 days, with what they
 * paid for it. Invoices are left out: they go to people who just paid.
 */
export async function loadEmailResults(days: number, now = Date.now()) {
  const since = new Date(now - days * DAY_MS).toISOString();
  const supabase = createSupabaseServiceRoleClient();
  const [purchases, subscriptionLog, trialLog, userLog, ownSends, ownAutomations, campaigns] = await Promise.all([
    listAllPurchases(supabase),
    readAll<{ purchase_id: string; email_key: string; sent_at: string }>("subscription_email_log", "purchase_id, email_key, sent_at", since, "sent_at"),
    readAll<{ user_id: string; email_key: string; sent_at: string }>("trial_email_log", "user_id, email_key, sent_at", since, "sent_at"),
    readAll<{ user_id: string; email_key: string; sent_at: string }>("user_email_log", "user_id, email_key, sent_at", since, "sent_at"),
    readAll<{ automation_id: string; user_id: string; sent_at: string }>("email_automation_sends", "automation_id, user_id, sent_at", since, "sent_at"),
    supabase.from("email_automations").select("id, name"),
    readAll<{ id: string; subject: string; created_at: string }>("admin_email_campaigns", "id, subject, created_at", since, "created_at"),
  ]);
  const campaignIds = campaigns.map((row) => row.id);
  const recipients: { campaign_id: string; user_id: string }[] = [];
  // Whether the list of who got each send is kept at all (migration 202612170008).
  const { error: listError } = await supabase.from("email_campaign_recipients").select("campaign_id", { head: true, count: "exact" }).limit(1);
  const recipientsReady = !listError;
  for (let from = 0; recipientsReady && from < campaignIds.length; from += 200) {
    const { data } = await supabase.from("email_campaign_recipients").select("campaign_id, user_id").in("campaign_id", campaignIds.slice(from, from + 200)).limit(50000);
    recipients.push(...((data ?? []) as { campaign_id: string; user_id: string }[]));
  }
  // Sends made before the lists were kept: they can't be matched to who bought.
  const withList = new Set(recipients.map((row) => row.campaign_id));
  const untracked = campaigns.filter((row) => !withList.has(row.id));

  const ownerOf = new Map(purchases.map((row) => [row.id, row.user_id]));
  const sends: Send[] = [
    ...subscriptionLog.flatMap((row) => (ownerOf.has(row.purchase_id) ? [{ key: row.email_key, userId: ownerOf.get(row.purchase_id)!, sentAt: row.sent_at }] : [])),
    ...trialLog.map((row) => ({ key: row.email_key, userId: row.user_id, sentAt: row.sent_at })),
    ...userLog.map((row) => ({ key: row.email_key, userId: row.user_id, sentAt: row.sent_at })),
    ...ownSends.map((row) => ({ key: `own:${row.automation_id}`, userId: row.user_id, sentAt: row.sent_at })),
  ];
  const campaignTime = new Map(campaigns.map((row) => [row.id, row.created_at]));
  for (const row of recipients) sends.push({ key: `broadcast:${row.campaign_id}`, userId: row.user_id, sentAt: campaignTime.get(row.campaign_id)! });

  // Paid plans by person, oldest first, to find the first one bought after each email.
  const paidByUser = new Map<string, PurchaseRow[]>();
  for (const row of purchases.filter(isPaid).sort((a, b) => a.created_at.localeCompare(b.created_at))) paidByUser.set(row.user_id, [...(paidByUser.get(row.user_id) ?? []), row]);

  const flowNames = new Map(FLOW_GROUPS.flatMap((group) => group.flows.map((flow) => [flow.key, flow.title] as const)));
  const ownNames = new Map(((ownAutomations.data ?? []) as { id: string; name: string }[]).map((row) => [row.id, row.name]));
  const results = new Map<string, EmailResult & { reached: Set<string>; converted: Set<string>; counted: Set<string> }>();
  const resultFor = (key: string) => {
    let entry = results.get(key);
    if (!entry) {
      const [prefix, id] = key.includes(":") ? key.split(":") : [null, key];
      const campaign = prefix === "broadcast" ? campaigns.find((row) => row.id === id) : null;
      entry = {
        key,
        name: prefix === "own" ? ownNames.get(id) ?? "Deleted automatic email" : campaign ? campaign.subject : flowNames.get(key) ?? key,
        kind: prefix === "own" ? "own" : prefix === "broadcast" ? "broadcast" : "automatic",
        sentAt: campaign?.created_at ?? null,
        people: 0, bought: 0, revenue: {},
        reached: new Set(), converted: new Set(), counted: new Set(),
      };
      results.set(key, entry);
    }
    return entry;
  };

  const buyers = new Set<string>();
  const purchasesAfter = new Map<string, PurchaseRow>();
  for (const send of sends) {
    if (send.key === "invoice") continue;
    const entry = resultFor(send.key);
    entry.reached.add(send.userId);
    const sentAt = new Date(send.sentAt).getTime();
    const bought = (paidByUser.get(send.userId) ?? []).find((row) => {
      const at = new Date(row.created_at).getTime();
      return at > sentAt && at <= sentAt + RESULT_WINDOW_DAYS * DAY_MS;
    });
    if (!bought) continue;
    entry.converted.add(send.userId);
    buyers.add(send.userId);
    purchasesAfter.set(bought.id, bought);
    if (!entry.counted.has(bought.id)) {
      entry.counted.add(bought.id);
      entry.revenue[bought.currency] = (entry.revenue[bought.currency] ?? 0) + bought.amount;
    }
  }

  const rows = [...results.values()].map(({ reached, converted, counted, ...rest }) => {
    void counted;
    return { ...rest, people: reached.size, bought: converted.size };
  });
  return {
    rows: rows.sort((a, b) => b.bought - a.bought || b.people - a.people),
    totals: {
      people: new Set(sends.map((send) => send.userId)).size,
      // Each buyer and each plan once, even when several emails came before the same purchase.
      bought: buyers.size,
      revenue: [...purchasesAfter.values()].reduce<MoneyByCurrency>((money, row) => {
        money[row.currency] = (money[row.currency] ?? 0) + row.amount;
        return money;
      }, {}),
    },
    recipientsReady,
    untrackedBroadcasts: untracked.length,
  };
}
