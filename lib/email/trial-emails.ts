import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { sendBrevoEmail } from "@/lib/email/brevo";
import { renderEmail, type EmailContent } from "@/lib/email/layout";
import { isEmailOn, loadEmailSwitches } from "@/lib/email/automation-switches";

export type TrialEmailKey = "trial_started" | "trial_ending_7d" | "trial_ending_1d" | "trial_ended";

const DAY_MS = 24 * 60 * 60 * 1000;
const BATCH_LIMIT = 200;
// Only mention a trial that ended recently; older ones are not worth a late email.
const ENDED_WINDOW_DAYS = 7;

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.lovely.diy").replace(/\/$/, "");
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function joinNames(names: string[]) {
  if (!names.length) return "your little ones";
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function buildTrialEmail(key: TrialEmailKey, ctx: { greeting: string; kidNames: string; endDate: string }) {
  const site = siteUrl();
  const { greeting, kidNames, endDate } = ctx;

  const copy: Record<TrialEmailKey, { subject: string } & Omit<EmailContent, "greeting">> = {
    trial_started: {
      subject: "Your free month of Lovely starts now 🎉",
      preheader: `Every printable is unlocked until ${endDate}.`,
      heading: "Your free month starts now",
      paragraphs: [`Everything on Lovely is unlocked for you until ${endDate}. Print as much as you like, as often as you like.`],
      list: [
        `Activities picked for ${kidNames}`,
        "Every premium craft, game and worksheet",
        "New printables added every month",
      ],
      cta: { label: "Start printing", href: `${site}/browse` },
    },
    trial_ending_7d: {
      subject: "7 days left of your free month",
      preheader: `Your free month ends on ${endDate}. Keep the crafting going.`,
      heading: "One more week of free printing",
      paragraphs: [
        `Your free month ends on ${endDate}. We hope ${kidNames} has been having fun!`,
        "Subscribe before then to keep downloading everything, including the new printables we add every month.",
      ],
      cta: { label: "See plans", href: `${site}/subscription` },
    },
    trial_ending_1d: {
      subject: "Your free month ends tomorrow",
      preheader: "Subscribe today and nothing changes for you.",
      heading: "Last day of your free month",
      paragraphs: [
        `Your access ends on ${endDate}. Subscribe today and keep every printable ${kidNames} loves, with nothing to set up again.`,
      ],
      cta: { label: "Keep my access", href: `${site}/subscription` },
    },
    trial_ended: {
      subject: `Ready for more crafts with ${kidNames}?`,
      preheader: "Your free month is over, but the fun doesn't have to be.",
      heading: "Your free month has ended",
      paragraphs: [
        "Thanks for crafting with us this month. Your free access has now ended.",
        `Subscribe to pick up where you left off, with fresh printables for ${kidNames} every month.`,
      ],
      cta: { label: "See plans", href: `${site}/subscription` },
    },
  };

  const { subject, ...content } = copy[key];
  return { subject, ...renderEmail({ ...content, greeting }) };
}

async function loadRecipient(userId: string) {
  const supabase = createSupabaseServiceRoleClient();
  const { data: userData } = await supabase.auth.admin.getUserById(userId);
  const email = userData.user?.email;
  if (!email) return null;

  const [{ data: profile }, { data: kids }] = await Promise.all([
    supabase.from("user_profiles").select("parent_name").eq("user_id", userId).maybeSingle(),
    supabase.from("kids").select("name").eq("user_id", userId).order("sort_order"),
  ]);
  return {
    email,
    greeting: profile?.parent_name ? `Hi ${profile.parent_name}` : "Hi there",
    kidNames: joinNames((kids ?? []).map((kid) => kid.name)),
  };
}

// Sends one trial email and records it. Skips if it was already sent. Returns true if sent.
export async function sendTrialEmail(userId: string, endsAt: string, key: TrialEmailKey) {
  // Switched off on the admin's Automatic emails page.
  if (!(await isEmailOn(key))) return false;
  const supabase = createSupabaseServiceRoleClient();
  const { data: already } = await supabase
    .from("trial_email_log")
    .select("email_key")
    .eq("user_id", userId)
    .eq("email_key", key)
    .maybeSingle();
  if (already) return false;

  const recipient = await loadRecipient(userId);
  if (!recipient) return false;

  const { subject, html, text } = buildTrialEmail(key, {
    greeting: recipient.greeting,
    kidNames: recipient.kidNames,
    endDate: formatDate(endsAt),
  });
  const ok = await sendBrevoEmail({ to: recipient.email, subject, html, text });
  if (!ok) return false;

  const { error } = await supabase.from("trial_email_log").insert({ user_id: userId, email_key: key });
  if (error) console.error("Unable to record trial email", error);
  return true;
}

// Finds which trial emails are due now across all trials, minus ones already sent and users who have subscribed.
export async function sendDueTrialEmails({ dryRun = false, now = new Date() } = {}) {
  const supabase = createSupabaseServiceRoleClient();
  const { data: trials, error } = await supabase
    .from("free_trials")
    .select("user_id, ends_at")
    .gte("ends_at", new Date(now.getTime() - ENDED_WINDOW_DAYS * DAY_MS).toISOString())
    .limit(5000);
  if (error) throw new Error(`Unable to load trials: ${error.message}`);
  if (!trials?.length) return { sent: 0 };
  if (dryRun) return { sent: 0, dryRun: true };

  const userIds = trials.map((trial) => trial.user_id);
  const [{ data: purchases }, { data: instagram }] = await Promise.all([
    supabase.from("purchases").select("user_id").in("user_id", userIds).in("status", ["active", "completed"]),
    supabase.from("instagram_subscriptions").select("user_id").in("user_id", userIds).gt("access_until", now.toISOString()),
  ]);
  const subscribed = new Set([...(purchases ?? []), ...(instagram ?? [])].map((row) => row.user_id));

  const switches = await loadEmailSwitches();
  let sent = 0;
  for (const trial of trials.slice(0, BATCH_LIMIT)) {
    if (subscribed.has(trial.user_id)) continue;
    const endsAt = new Date(trial.ends_at).getTime();
    const daysLeft = (endsAt - now.getTime()) / DAY_MS;
    const key: TrialEmailKey | null =
      daysLeft > 1 && daysLeft <= 7 ? "trial_ending_7d"
      : daysLeft > 0 && daysLeft <= 1 ? "trial_ending_1d"
      : daysLeft <= 0 ? "trial_ended"
      : null;
    if (!key || !switches.isOn(key)) continue;
    if (await sendTrialEmail(trial.user_id, trial.ends_at, key)) sent += 1;
  }
  return { sent };
}
