import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { sendBrevoEmail } from "@/lib/email/brevo";
import { renderEmail, type EmailContent } from "@/lib/email/layout";
import { loadEmailSwitches } from "@/lib/email/automation-switches";

export type LifecycleEmailKey = "payment_failed" | "ending_7d" | "ending_1d" | "winback_30d" | "winback_60d";

const DAY_MS = 24 * 60 * 60 * 1000;
const BATCH_LIMIT = 200;

type PurchaseRow = {
  id: string;
  user_id: string;
  status: string;
  cancel_at_period_end: boolean | null;
  current_period_end: string | null;
  updated_at: string;
};

export type PlannedEmail = { purchaseId: string; userId: string; key: LifecycleEmailKey };

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.lovely.diy").replace(/\/$/, "");
}

function formatDate(value: string | null) {
  if (!value) return "soon";
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function joinNames(names: string[]) {
  if (!names.length) return "your little ones";
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

// Decides which single lifecycle email, if any, a purchase is due for right now.
export function plannedEmailFor(purchase: PurchaseRow, now: Date): LifecycleEmailKey | null {
  if (purchase.status === "halted") return "payment_failed";

  // Cancelled at period end: remind before access ends, then start win-back once it has ended.
  const endsAt = purchase.current_period_end ? new Date(purchase.current_period_end).getTime() : null;
  if (purchase.status === "active" && purchase.cancel_at_period_end && endsAt) {
    const daysLeft = (endsAt - now.getTime()) / DAY_MS;
    if (daysLeft > 0 && daysLeft <= 1) return "ending_1d";
    if (daysLeft > 1 && daysLeft <= 7) return "ending_7d";
    if (daysLeft <= 0) return winBackKey((now.getTime() - endsAt) / DAY_MS);
    return null;
  }

  // Cancelled outright: win-back counts from the cancellation.
  if (purchase.status === "cancelled") {
    return winBackKey((now.getTime() - new Date(purchase.updated_at).getTime()) / DAY_MS);
  }

  return null;
}

function winBackKey(daysSince: number): LifecycleEmailKey | null {
  if (daysSince >= 60) return "winback_60d";
  if (daysSince >= 30) return "winback_30d";
  return null;
}

function buildEmail(key: LifecycleEmailKey, ctx: { greeting: string; kidNames: string; endDate: string }) {
  const site = siteUrl();
  const { greeting, kidNames, endDate } = ctx;

  const keepList = [
    `New printables every month for ${kidNames}`,
    "Unlimited downloads, ready whenever you are",
    "Your saved collections and favorites",
  ];

  const copy: Record<LifecycleEmailKey, { subject: string } & Omit<EmailContent, "greeting">> = {
    ending_7d: {
      subject: "Your Lovely subscription ends in 7 days",
      preheader: `Your access ends on ${endDate}. Here's what you'd miss.`,
      heading: "Your subscription ends in a week",
      paragraphs: [`Your subscription ends on ${endDate}. If you stay, you'll keep:`],
      list: keepList,
      cta: { label: "Stay with Lovely", href: `${site}/subscription` },
      note: "Changed your mind? You can restart your subscription anytime from your account.",
    },
    ending_1d: {
      subject: "Your Lovely access ends tomorrow",
      preheader: "One tap keeps everything just as it is.",
      heading: "Your access ends tomorrow",
      paragraphs: [`Your subscription ends on ${endDate}. Restart it today and keep everything you've been using:`],
      list: keepList,
      cta: { label: "Keep my access", href: `${site}/subscription` },
    },
    payment_failed: {
      subject: "Action needed: we couldn't renew your subscription",
      preheader: "Update your payment details to unlock your printables again.",
      heading: "Your payment didn't go through",
      paragraphs: [
        "We tried to renew your Lovely subscription, but the payment didn't go through, so your access is paused for now.",
        "It only takes a minute to update your payment details, and everything will be right where you left it.",
      ],
      cta: { label: "Update payment details", href: `${site}/subscription` },
      note: "This can happen when a card expires or a bank blocks a payment. Nothing is lost.",
    },
    winback_30d: {
      subject: `New printables for ${kidNames} this month`,
      preheader: "We've been busy making new things since you left.",
      heading: "There's lots of new stuff",
      paragraphs: [
        `We've added new crafts, games and activities since you left. Come take a look and find something new for ${kidNames}.`,
      ],
      cta: { label: "See what's new", href: `${site}/browse` },
    },
    winback_60d: {
      subject: "We miss crafting with you",
      preheader: "A fresh batch of printables is waiting.",
      heading: "It's been a while!",
      paragraphs: [
        `We'd love to have you and ${kidNames} back. There's a fresh batch of printables waiting, perfect for rainy days, weekends and everything in between.`,
      ],
      cta: { label: "Come back to Lovely", href: `${site}/subscription` },
    },
  };

  const { subject, ...content } = copy[key];
  return { subject, ...renderEmail({ ...content, greeting }) };
}

// Finds due emails across all purchases, minus the ones already sent.
export async function planSubscriptionEmails(now = new Date()) {
  const supabase = createSupabaseServiceRoleClient();
  const { data: purchases, error } = await supabase
    .from("purchases")
    .select("id, user_id, status, cancel_at_period_end, current_period_end, updated_at")
    .in("status", ["active", "halted", "cancelled"])
    .limit(5000);
  if (error) throw new Error(`Unable to load purchases: ${error.message}`);

  const due = (purchases ?? []).flatMap((purchase) => {
    const key = plannedEmailFor(purchase as PurchaseRow, now);
    return key ? [{ purchaseId: purchase.id, userId: purchase.user_id, key }] : [];
  });
  // Emails switched off on the admin's Automatic emails page are left out (and not logged, so turning one back on
  // sends whatever is due at that point).
  const switches = await loadEmailSwitches();
  const wanted = due.filter((item) => switches.isOn(item.key));
  if (!wanted.length) return [];

  const { data: sent, error: sentError } = await supabase
    .from("subscription_email_log")
    .select("purchase_id, email_key")
    .in("purchase_id", wanted.map((item) => item.purchaseId));
  if (sentError) throw new Error(`Unable to load email log: ${sentError.message}`);

  const alreadySent = new Set((sent ?? []).map((row) => `${row.purchase_id}:${row.email_key}`));
  return wanted.filter((item) => !alreadySent.has(`${item.purchaseId}:${item.key}`));
}

// Sends the planned emails (or only reports them when dryRun is set), recording each successful send.
export async function sendSubscriptionEmails({ dryRun = false, now = new Date() } = {}) {
  const planned = (await planSubscriptionEmails(now)).slice(0, BATCH_LIMIT);
  if (dryRun) return { dryRun: true, planned: planned.map(({ purchaseId, key }) => ({ purchaseId, key })), sent: 0, failed: 0 };

  const supabase = createSupabaseServiceRoleClient();
  let sent = 0;
  let failed = 0;

  for (const item of planned) {
    const { data: userData } = await supabase.auth.admin.getUserById(item.userId);
    const email = userData.user?.email;
    if (!email) {
      failed += 1;
      continue;
    }

    const [{ data: profile }, { data: kids }, { data: purchase }] = await Promise.all([
      supabase.from("user_profiles").select("parent_name").eq("user_id", item.userId).maybeSingle(),
      supabase.from("kids").select("name").eq("user_id", item.userId).order("sort_order"),
      supabase.from("purchases").select("current_period_end").eq("id", item.purchaseId).maybeSingle(),
    ]);

    const greeting = profile?.parent_name ? `Hi ${profile.parent_name}` : "Hi there";
    const kidNames = joinNames((kids ?? []).map((kid) => kid.name));
    const endDate = formatDate(purchase?.current_period_end ?? null);
    const { subject, html, text } = buildEmail(item.key, { greeting, kidNames, endDate });

    const ok = await sendBrevoEmail({ to: email, subject, html, text });
    if (!ok) {
      failed += 1;
      continue;
    }

    const { error: logError } = await supabase
      .from("subscription_email_log")
      .insert({ purchase_id: item.purchaseId, email_key: item.key });
    if (logError) console.error("Unable to record subscription email", logError);
    sent += 1;
  }

  return { dryRun: false, planned: planned.length, sent, failed };
}
