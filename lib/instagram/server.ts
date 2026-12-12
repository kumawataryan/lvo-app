import "server-only";

import { randomInt } from "node:crypto";

import { after } from "next/server";

import { escapeHtml, sendBrevoEmail } from "@/lib/email/brevo";
import { notifyAdmins } from "@/lib/push/admin";
import {
  ACCESS_PERIOD_DAYS,
  INSTAGRAM_BILLING_HELP_URL,
  INSTAGRAM_HANDLE,
  REJECT_REASONS,
  type InstagramStatus,
  type RejectReason,
} from "@/lib/instagram/config";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Approved users whose access ends within this many days show up in the admin "Renewals" list. */
export const RENEWAL_WINDOW_DAYS = 5;
/** Users whose access ended more than this long ago drop off the Renewals list. */
const RENEWAL_LOOKBACK_DAYS = 30;
/** The "ending soon" email goes out this many days before access ends, unless an admin extended it first. */
const REMINDER_DAYS_BEFORE = 3;
// No 0/O or 1/I, so the code is easy to read back from a DM.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export type InstagramSubscription = {
  user_id: string;
  ig_username: string;
  code: string;
  status: InstagramStatus;
  access_until: string | null;
  reject_reason: RejectReason | null;
  requested_at: string | null;
  reviewed_at: string | null;
  created_at: string;
};

const COLUMNS = "user_id, ig_username, code, status, access_until, reject_reason, requested_at, reviewed_at, created_at";

type Result<T> = { ok: true; value: T } | { ok: false; error: string; status: number };
const fail = (error: string, status = 400) => ({ ok: false as const, error, status });

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.lovely.diy").replace(/\/$/, "");
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function newCode() {
  let code = "LVO-";
  for (let index = 0; index < 6; index += 1) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

export function hasInstagramAccess(row: Pick<InstagramSubscription, "access_until"> | null | undefined, now = Date.now()) {
  return Boolean(row?.access_until && new Date(row.access_until).getTime() > now);
}

/** True when the instagram_subscriptions migration hasn't been applied to this database yet. */
export function isInstagramTableMissing(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("instagram_subscriptions") && (message.includes("schema cache") || message.includes("does not exist"));
}
export const TABLE_MISSING_MESSAGE = "Instagram subscriptions aren't set up yet. Please try again later.";

export async function getInstagramSubscription(userId: string) {
  const { data, error } = await createSupabaseServiceRoleClient()
    .from("instagram_subscriptions")
    .select(COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`Unable to load Instagram subscription: ${error.message}`);
  return data as InstagramSubscription | null;
}

async function usernameTakenByOther(username: string, userId: string) {
  const { data, error } = await createSupabaseServiceRoleClient()
    .from("instagram_subscriptions")
    .select("user_id")
    .eq("ig_username", username)
    .in("status", ["pending", "approved"])
    .neq("user_id", userId)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Unable to check Instagram username: ${error.message}`);
  return Boolean(data);
}

const TAKEN_MESSAGE = "This Instagram account is already linked to another Lovely.diy account. Contact us if that's not right.";

/**
 * Step 1: the user enters their Instagram username. Saves it with a fresh DM code. Nothing reaches the admin
 * queue until they confirm they've sent the DM (submitInstagramRequest).
 */
export async function startInstagramRequest(userId: string, username: string): Promise<Result<InstagramSubscription>> {
  const existing = await getInstagramSubscription(userId);
  // Same username, already waiting or approved: keep the code they may already have sent.
  if (existing && existing.ig_username === username && (existing.status === "pending" || existing.status === "approved")) {
    return { ok: true, value: existing };
  }
  if (await usernameTakenByOther(username, userId)) return fail(TAKEN_MESSAGE, 409);

  const supabase = createSupabaseServiceRoleClient();
  // Retry on the rare code collision.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const fields = { ig_username: username, code: newCode(), status: "started", reject_reason: null };
    const query = existing
      ? supabase.from("instagram_subscriptions").update(fields).eq("user_id", userId)
      : supabase.from("instagram_subscriptions").insert({ user_id: userId, ...fields });
    const { data, error } = await query.select(COLUMNS).single();
    if (!error) return { ok: true, value: data as InstagramSubscription };
    if (error.code !== "23505" || !error.message.includes("code")) {
      console.error("Unable to save Instagram request", error);
      return fail("Could not save your Instagram username. Please try again.", 500);
    }
  }
  return fail("Could not save your Instagram username. Please try again.", 500);
}

/**
 * Step 3: the user says they've sent the DM (or, when already approved, that they're still subscribed).
 * Moves the request into the admin queue and sends the "request received" and admin emails.
 */
export async function submitInstagramRequest(userId: string): Promise<Result<InstagramSubscription>> {
  const existing = await getInstagramSubscription(userId);
  if (!existing || existing.status === "rejected") return fail("Enter your Instagram username first.");
  if (existing.status === "pending") return { ok: true, value: existing };

  const { data, error } = await createSupabaseServiceRoleClient()
    .from("instagram_subscriptions")
    .update({ status: "pending", requested_at: new Date().toISOString(), reject_reason: null })
    .eq("user_id", userId)
    .select(COLUMNS)
    .single();
  if (error) {
    if (error.code === "23505") return fail(TAKEN_MESSAGE, 409);
    console.error("Unable to submit Instagram request", error);
    return fail("Could not send your request. Please try again.", 500);
  }

  const row = data as InstagramSubscription;
  const renewal = existing.status === "approved";
  // Sent after the response so a slow email or push never keeps the user waiting on "I've sent it".
  after(() => Promise.all([
    sendUserEmail(userId, renewal ? "renewal_received" : "request_received", row),
    notifyAdmin(row, renewal),
    notifyAdmins({
      title: renewal ? "Instagram renewal to check" : "New Instagram subscriber to approve",
      body: `@${row.ig_username} · code ${row.code}`,
      url: "/templates/instagram",
    }),
  ]).catch((emailError) => console.error("Instagram request notifications failed", emailError)));
  return { ok: true, value: row };
}

// ---------- Admin ----------

export type AdminInstagramRow = InstagramSubscription & { email: string | null };

export async function listInstagramSubscriptionsForAdmin() {
  const supabase = createSupabaseServiceRoleClient();
  const lookback = new Date(Date.now() - RENEWAL_LOOKBACK_DAYS * DAY_MS).toISOString();
  const { data, error } = await supabase
    .from("instagram_subscriptions")
    .select(COLUMNS)
    .or(`status.eq.pending,and(status.eq.approved,access_until.gt.${lookback})`)
    .order("requested_at", { ascending: true, nullsFirst: false })
    .limit(1000);
  if (error) return { rows: [] as AdminInstagramRow[], error };

  const rows = (data ?? []) as InstagramSubscription[];
  const emails = await Promise.all(rows.map(async (row) => {
    const { data: userData } = await supabase.auth.admin.getUserById(row.user_id);
    return userData.user?.email ?? null;
  }));
  return { rows: rows.map((row, index) => ({ ...row, email: emails[index] })), error: null };
}

/** Approve or extend: adds a month from whichever is later, now or the current end date, so early renewals don't lose days. */
export async function approveInstagramSubscriptions(userIds: string[], adminId: string) {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase.from("instagram_subscriptions").select(COLUMNS).in("user_id", userIds).in("status", ["pending", "approved"]);
  if (error) throw new Error(`Unable to load requests: ${error.message}`);

  const now = Date.now();
  let updated = 0;
  for (const row of (data ?? []) as InstagramSubscription[]) {
    const from = Math.max(now, row.access_until ? new Date(row.access_until).getTime() : 0);
    const accessUntil = new Date(from + ACCESS_PERIOD_DAYS * DAY_MS).toISOString();
    const { error: updateError } = await supabase
      .from("instagram_subscriptions")
      .update({ status: "approved", access_until: accessUntil, reviewed_at: new Date().toISOString(), reviewed_by: adminId, reject_reason: null })
      .eq("user_id", row.user_id);
    if (updateError) {
      console.error("Unable to approve Instagram subscription", updateError);
      continue;
    }
    updated += 1;
    // Silent monthly extensions for people who already had access; an email only when access starts or restarts.
    if (row.status === "pending" || !hasInstagramAccess(row, now)) {
      after(() => sendUserEmail(row.user_id, "approved", { ...row, access_until: accessUntil }).catch((emailError) => console.error("Approval email failed", emailError)));
    }
  }
  return updated;
}

/** Reject a pending request, or revoke an approved one (access ends immediately). */
export async function rejectInstagramSubscription(userId: string, reason: RejectReason, adminId: string) {
  const supabase = createSupabaseServiceRoleClient();
  const existing = await getInstagramSubscription(userId);
  if (!existing) return false;
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("instagram_subscriptions")
    .update({
      status: "rejected",
      reject_reason: reason,
      reviewed_at: now,
      reviewed_by: adminId,
      ...(hasInstagramAccess(existing) ? { access_until: now } : {}),
    })
    .eq("user_id", userId);
  if (error) throw new Error(`Unable to reject: ${error.message}`);
  after(() => sendUserEmail(userId, "rejected", { ...existing, reject_reason: reason }).catch((emailError) => console.error("Rejection email failed", emailError)));
  return true;
}

// ---------- Emails ----------

type UserEmailKey = "request_received" | "renewal_received" | "approved" | "rejected" | "ending_soon";

function buildUserEmail(key: UserEmailKey, row: Pick<InstagramSubscription, "ig_username" | "access_until" | "reject_reason">, greeting: string) {
  const site = siteUrl();
  const statusHref = `${site}/subscription/instagram`;
  const until = row.access_until ? formatDate(row.access_until) : "";
  const copy: Record<UserEmailKey, { subject: string; lines: string[]; cta: string; href: string }> = {
    request_received: {
      subject: "We got your Instagram request",
      lines: [
        `Thanks! We're checking that @${row.ig_username} subscribes to @${INSTAGRAM_HANDLE} and sent us your code.`,
        "We'll email you as soon as your account is unlocked, usually within a few hours.",
      ],
      cta: "Check status",
      href: statusHref,
    },
    renewal_received: {
      subject: "We got your renewal request",
      lines: [`Thanks! We're confirming @${row.ig_username} is still subscribed and will extend your access within a few hours.`],
      cta: "Check status",
      href: statusHref,
    },
    approved: {
      subject: "You're in! All printables unlocked",
      lines: [
        `Your Instagram subscription is confirmed. Every printable is unlocked until ${until}.`,
        "We renew your access every month while you stay subscribed on Instagram. Nothing to do on your side.",
      ],
      cta: "Start downloading",
      href: `${site}/browse`,
    },
    rejected: {
      subject: "We couldn't confirm your Instagram subscription",
      lines: [
        row.reject_reason ? REJECT_REASONS[row.reject_reason] : "We couldn't confirm your subscription.",
        `Make sure you subscribe to @${INSTAGRAM_HANDLE} on Instagram and DM us your code from the same account, then try again.`,
      ],
      cta: "Try again",
      href: statusHref,
    },
    ending_soon: {
      subject: "Your access ends soon",
      lines: [
        `Your printables access ends on ${until}.`,
        `Still subscribed to @${INSTAGRAM_HANDLE} on Instagram? Tap below and we'll extend it.`,
      ],
      cta: "I'm still subscribed",
      href: statusHref,
    },
  };

  const { subject, lines, cta, href } = copy[key];
  const footer = `Instagram handles billing for this subscription. To cancel or for a refund, use Instagram's settings: ${INSTAGRAM_BILLING_HELP_URL}`;
  const html = `
    <div style="font-family:Arial,sans-serif;color:#111;max-width:520px;margin:0 auto;padding:24px">
      <p>${escapeHtml(greeting)},</p>
      ${lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}
      <p style="margin:28px 0"><a href="${href}" style="background:#7c3aed;color:#fff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600">${escapeHtml(cta)}</a></p>
      <p style="color:#777;font-size:12px">${escapeHtml(footer)}</p>
      <p style="color:#777;font-size:12px">Lovely Vibes Only</p>
    </div>`;
  const text = `${greeting},\n\n${lines.join("\n\n")}\n\n${cta}: ${href}\n\n${footer}\n\nLovely Vibes Only`;
  return { subject, html, text };
}

async function sendUserEmail(userId: string, key: UserEmailKey, row: Pick<InstagramSubscription, "ig_username" | "access_until" | "reject_reason">) {
  const supabase = createSupabaseServiceRoleClient();
  const [{ data: userData }, { data: profile }] = await Promise.all([
    supabase.auth.admin.getUserById(userId),
    supabase.from("user_profiles").select("parent_name").eq("user_id", userId).maybeSingle(),
  ]);
  const email = userData.user?.email;
  if (!email) return false;
  const greeting = profile?.parent_name ? `Hi ${profile.parent_name}` : "Hi there";
  return sendBrevoEmail({ to: email, ...buildUserEmail(key, row, greeting) });
}

async function notifyAdmin(row: InstagramSubscription, renewal: boolean) {
  const to = process.env.CONTACT_TO_EMAIL;
  if (!to) return false;
  const href = `${siteUrl()}/templates/instagram`;
  const what = renewal ? "Renewal request" : "New Instagram subscriber request";
  const line = `@${row.ig_username} says they ${renewal ? "are still subscribed" : "subscribed and sent the code"} ${row.code}.`;
  return sendBrevoEmail({
    to,
    subject: `${what}: @${row.ig_username}`,
    html: `<div style="font-family:Arial,sans-serif;color:#111;padding:24px"><p>${escapeHtml(line)}</p><p>Check your Instagram DMs for the code and the subscriber badge, then <a href="${href}">approve it here</a>.</p></div>`,
    text: `${line}\n\nCheck your Instagram DMs for the code and the subscriber badge, then approve it here: ${href}`,
  });
}

/** Daily: one "ending soon" email per access period, for approved users whose access ends within a few days. */
export async function sendInstagramExpiryEmails({ dryRun = false, now = new Date() } = {}) {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase
    .from("instagram_subscriptions")
    .select("user_id, ig_username, access_until, reject_reason, expiry_reminder_for")
    .eq("status", "approved")
    .gt("access_until", now.toISOString())
    .lte("access_until", new Date(now.getTime() + REMINDER_DAYS_BEFORE * DAY_MS).toISOString())
    .limit(500);
  if (error) {
    // The table may not exist until the migration runs; don't fail the whole cron for that.
    console.error("Unable to load Instagram subscriptions for reminders", error);
    return { sent: 0 };
  }
  const due = (data ?? []).filter((row) => row.expiry_reminder_for !== row.access_until);
  if (dryRun) return { sent: 0, due: due.length, dryRun: true };

  let sent = 0;
  for (const row of due) {
    if (!(await sendUserEmail(row.user_id, "ending_soon", row))) continue;
    sent += 1;
    const { error: logError } = await supabase.from("instagram_subscriptions").update({ expiry_reminder_for: row.access_until }).eq("user_id", row.user_id);
    if (logError) console.error("Unable to record Instagram reminder", logError);
  }
  return { sent };
}
