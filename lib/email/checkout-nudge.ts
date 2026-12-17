import "server-only";

import { isActive, isPaid, listAllPurchases, type PurchaseRow } from "@/lib/admin/metrics";
import { loadEmailSwitches } from "@/lib/email/automation-switches";
import { sendBrevoEmail } from "@/lib/email/brevo";
import { renderEmail } from "@/lib/email/layout";
import { invoiceMoney } from "@/lib/invoices/format";
import { unsubscribeUrl } from "@/lib/leads/server";
import type { PlanId } from "@/lib/payments/plans";
import { devicesFor, sendToDevices } from "@/lib/push/send";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
export const NUDGE_KEY = "checkout_nudge";
/** Give people time to finish on their own before nudging. */
const WAIT_MS = 6 * HOUR_MS;
/** Older unfinished checkouts are left alone: a nudge weeks later would feel odd. */
const CATCH_UP_MS = 7 * DAY_MS;
const BATCH_LIMIT = 200;

/** A checkout that was opened but not paid: never paid, or the payment was refused. */
const UNFINISHED = new Set(["created", "authenticated", "failed"]);

export type Abandoned = { userId: string; purchaseId: string; planId: PlanId; amount: number; currency: string; startedAt: string };

/**
 * Per person, their latest checkout left unfinished: only when they have no plan running now and haven't paid for
 * anything since starting it. Shared by the automatic nudge and the admin's "Started checkout, didn't pay" group.
 */
export function abandonedCheckouts(purchases: PurchaseRow[], now = Date.now()) {
  const byUser = new Map<string, PurchaseRow[]>();
  for (const row of purchases) byUser.set(row.user_id, [...(byUser.get(row.user_id) ?? []), row]);
  const result = new Map<string, Abandoned>();
  for (const [userId, rows] of byUser) {
    if (rows.some((row) => isActive(row, now))) continue;
    const latest = rows.filter((row) => UNFINISHED.has(row.status)).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    if (!latest) continue;
    if (rows.some((row) => isPaid(row) && row.created_at > latest.created_at)) continue;
    result.set(userId, { userId, purchaseId: latest.id, planId: latest.plan_id, amount: latest.amount, currency: latest.currency, startedAt: latest.created_at });
  }
  return result;
}

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.lovely.diy").replace(/\/$/, "");
}

const PLAN_NAMES: Record<PlanId, string> = { monthly: "Monthly", yearly: "Yearly", lifetime: "Lifetime" };
const PER: Record<PlanId, string> = { monthly: " a month", yearly: " a year", lifetime: ", paid once" };

/** Who is due a nudge now: checkouts left 6 hours to 7 days ago, by people who have never had one. Once per person, ever. */
export async function planCheckoutNudges(now = new Date()) {
  const time = now.getTime();
  const supabase = createSupabaseServiceRoleClient();
  const purchases = await listAllPurchases(supabase);
  const candidates = [...abandonedCheckouts(purchases, time).values()].filter((item) => {
    const age = time - new Date(item.startedAt).getTime();
    return age >= WAIT_MS && age <= CATCH_UP_MS;
  });
  if (!candidates.length) return [];

  const { data: log } = await supabase.from("subscription_email_log").select("purchase_id").eq("email_key", NUDGE_KEY).limit(50000);
  const ownerOf = new Map(purchases.map((row) => [row.id, row.user_id]));
  // Anyone nudged before, for any checkout, is never nudged again.
  const nudgedPeople = new Set((log ?? []).map((row) => ownerOf.get(row.purchase_id as string)));
  return candidates.filter((item) => !nudgedPeople.has(item.userId));
}

function buildNudge(item: Abandoned, ctx: { greeting: string; kidNames: string; email: string }) {
  const plan = PLAN_NAMES[item.planId];
  const price = `${invoiceMoney(item.amount, item.currency)}${PER[item.planId]}`;
  const href = `${siteUrl()}/subscription?plan=${item.planId}`;
  const subject = "You were one step away from Lovely";
  const rendered = renderEmail({
    preheader: `Your ${plan} plan is ready when you are. It takes less than a minute.`,
    heading: "You were almost there",
    greeting: ctx.greeting,
    paragraphs: [`You started signing up for the Lovely ${plan} plan (${price}) but didn't finish. Pick up right where you left off:`],
    list: ["Every premium printable, ready to download", `New crafts and activities every month for ${ctx.kidNames}`, "Print at home in minutes, as often as you like"],
    cta: { label: "Finish signing up", href },
    note: "Did the payment not go through? That happens sometimes with cards or UPI, and trying again usually works. Or just reply to this email and we'll help.",
    unsubscribeUrl: unsubscribeUrl(ctx.email),
  });
  return { subject, ...rendered, href };
}

function joinNames(names: string[]) {
  if (!names.length) return "your little ones";
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * Sends the "finish signing up" email (and a push to their devices) to everyone due, once per person ever. Each one
 * is logged before sending, so nobody gets it twice; if it can't be logged (before migration 202612170007), nothing is sent.
 */
export async function sendCheckoutNudges({ dryRun = false, now = new Date() } = {}) {
  const switches = await loadEmailSwitches();
  if (!switches.isOn(NUDGE_KEY)) return { dryRun, due: 0, sent: 0, failed: 0, skipped: 0 };
  const planned = (await planCheckoutNudges(now)).slice(0, BATCH_LIMIT);
  if (dryRun) return { dryRun, due: planned.length, sent: 0, failed: 0, skipped: 0 };

  const supabase = createSupabaseServiceRoleClient();
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  for (const item of planned) {
    const { data: userData } = await supabase.auth.admin.getUserById(item.userId);
    const email = userData.user?.email?.toLowerCase();
    if (!email) {
      skipped += 1;
      continue;
    }
    const { data: optedOut } = await supabase.from("email_leads").select("email").eq("email", email).not("unsubscribed_at", "is", null).maybeSingle();
    if (optedOut) {
      skipped += 1;
      continue;
    }
    // Claim it first, so two runs at once can't both send.
    const { error: claimError } = await supabase.from("subscription_email_log").insert({ purchase_id: item.purchaseId, email_key: NUDGE_KEY });
    if (claimError) {
      skipped += 1;
      continue;
    }

    const [{ data: profile }, { data: kids }] = await Promise.all([
      supabase.from("user_profiles").select("parent_name").eq("user_id", item.userId).maybeSingle(),
      supabase.from("kids").select("name").eq("user_id", item.userId).order("sort_order"),
    ]);
    const greeting = profile?.parent_name ? `Hi ${profile.parent_name}` : "Hi there";
    const { subject, html, text, href } = buildNudge(item, { greeting, kidNames: joinNames((kids ?? []).map((kid) => kid.name)), email });
    const ok = await sendBrevoEmail({ to: email, subject, html, text });
    if (!ok) {
      await supabase.from("subscription_email_log").delete().eq("purchase_id", item.purchaseId).eq("email_key", NUDGE_KEY);
      failed += 1;
      continue;
    }
    sent += 1;
    await sendToDevices((await devicesFor([item.userId])).get(item.userId) ?? [], { title: "You were almost there ✨", body: `Finish setting up your Lovely ${PLAN_NAMES[item.planId]} plan. It takes less than a minute.`, url: href }).catch(() => 0);
  }
  return { dryRun, due: planned.length, sent, failed, skipped };
}
