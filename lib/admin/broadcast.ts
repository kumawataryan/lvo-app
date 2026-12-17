import "server-only";

import type { AudienceKey, Recipient } from "@/lib/admin/audiences";
import { sendBrevoEmail } from "@/lib/email/brevo";
import { devicesFor, sendToDevices } from "@/lib/push/send";
import { renderEmail } from "@/lib/email/layout";
import { unsubscribeUrl } from "@/lib/leads/server";
import { isMissingColumn } from "@/lib/supabase/missing-column";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export type BroadcastDraft = {
  subject: string;
  heading: string;
  /** Blank lines split paragraphs. {name} and {date} are filled in per person. */
  message: string;
  ctaLabel: string;
  ctaHref: string;
  /** A push notification sent at the same moment, to people who turned notifications on. Empty title: no push. */
  pushTitle: string;
  pushBody: string;
};

/** The most one send may reach; more than this should go through Brevo campaigns instead. */
export const MAX_RECIPIENTS = 2000;
const PARALLEL = 5;

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

function fill(text: string, recipient: Pick<Recipient, "name" | "date">) {
  return text
    .replaceAll("{name}", recipient.name?.trim() || "there")
    .replaceAll("{date}", recipient.date ? dateFormat.format(new Date(recipient.date)) : "soon");
}

/** Checks a draft from the browser; returns an error to show, or the cleaned draft. */
export function cleanDraft(input: unknown): { draft: BroadcastDraft } | { error: string } {
  const value = (input ?? {}) as Record<string, unknown>;
  const text = (key: string, max: number) => (typeof value[key] === "string" ? (value[key] as string).trim().slice(0, max) : "");
  const draft = { subject: text("subject", 150), heading: text("heading", 150), message: text("message", 5000), ctaLabel: text("ctaLabel", 60), ctaHref: text("ctaHref", 500), pushTitle: text("pushTitle", 60), pushBody: text("pushBody", 160) };
  if (!draft.subject) return { error: "Add a subject line." };
  if (!draft.message) return { error: "Write the message." };
  if (draft.ctaLabel && !/^https:\/\//.test(draft.ctaHref)) return { error: "The button needs a link starting with https://" };
  if (draft.pushBody && !draft.pushTitle) return { error: "Give the push notification a title." };
  return { draft };
}

export function renderBroadcast(draft: BroadcastDraft, recipient: Pick<Recipient, "email" | "name" | "date">) {
  const paragraphs = fill(draft.message, recipient).split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const { html, text } = renderEmail({
    preheader: paragraphs[0]?.slice(0, 120) ?? "",
    heading: fill(draft.heading || draft.subject, recipient),
    greeting: `Hi ${recipient.name?.trim() || "there"}`,
    paragraphs,
    ...(draft.ctaLabel && draft.ctaHref ? { cta: { label: fill(draft.ctaLabel, recipient), href: draft.ctaHref } } : {}),
    unsubscribeUrl: unsubscribeUrl(recipient.email),
  });
  return { subject: fill(draft.subject, recipient), html, text };
}

/** The push that goes with an email, filled in for one person; it opens the email's button link. Null: no push. */
export function renderPush(draft: BroadcastDraft, recipient: Pick<Recipient, "name" | "date">) {
  if (!draft.pushTitle) return null;
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.lovely.diy").replace(/\/$/, "");
  return { title: fill(draft.pushTitle, recipient), body: fill(draft.pushBody, recipient), url: draft.ctaHref || site };
}

/** Sends the draft's push to these people's devices (those who turned notifications on). Returns how many people got it. */
export async function pushToRecipients(draft: BroadcastDraft, recipients: Recipient[]) {
  if (!draft.pushTitle || !recipients.length) return 0;
  const devices = await devicesFor(recipients.map((recipient) => recipient.userId)).catch((error) => {
    console.error("Unable to load devices for push", error);
    return new Map();
  });
  let reached = 0;
  for (const recipient of recipients) {
    const own = devices.get(recipient.userId);
    if (own?.length && (await sendToDevices(own, renderPush(draft, recipient)!))) reached += 1;
  }
  return reached;
}

/** Sends to everyone given, a few at a time. Each person gets their own copy (no shared To line), plus the push if there is one. */
export async function sendBroadcast(draft: BroadcastDraft, recipients: Recipient[]) {
  let sent = 0;
  let failed = 0;
  for (let index = 0; index < recipients.length; index += PARALLEL) {
    const results = await Promise.all(
      recipients.slice(index, index + PARALLEL).map((recipient) => sendBrevoEmail({ to: recipient.email, ...renderBroadcast(draft, recipient) })),
    );
    for (const ok of results) {
      if (ok) sent += 1;
      else failed += 1;
    }
  }
  const pushed = await pushToRecipients(draft, recipients);
  return { sent, failed, pushed };
}

export type CampaignRow = { id: string; audience: string; subject: string; sent_by_email: string | null; recipients: number; sent: number; failed: number; pushed: number; created_at: string };

/** Keeps a record of each send. Quietly does nothing if the history table hasn't been created yet. */
/** audience is a group key, or "person:<email>" for an email to one person. */
/**
 * Saves a send in the history, and who it went to (so the Email results page can see who bought afterwards).
 * Never throws: the emails have already gone.
 */
export async function recordCampaign(row: Omit<CampaignRow, "id" | "created_at"> & { audience: AudienceKey | `person:${string}`; sent_by: string }, userIds: string[] = []) {
  const supabase = createSupabaseServiceRoleClient();
  let { data, error } = await supabase.from("admin_email_campaigns").insert(row).select("id").single();
  // Before migration 202612170004 there is no "pushed" column: keep the rest of the record.
  if (isMissingColumn(error)) {
    const { pushed: _pushed, ...rest } = row;
    void _pushed;
    ({ data, error } = await supabase.from("admin_email_campaigns").insert(rest).select("id").single());
  }
  if (error || !data) {
    console.error("Unable to record email send", error?.message);
    return;
  }
  const unique = [...new Set(userIds)];
  for (let from = 0; from < unique.length; from += 500) {
    const { error: listError } = await supabase.from("email_campaign_recipients").insert(unique.slice(from, from + 500).map((user_id) => ({ campaign_id: data.id, user_id })));
    // Before migration 202612170008 there is no such table: the send is still in the history, without its list.
    if (listError) break;
  }
}

/** Past sends, newest first; null when the history table doesn't exist yet. */
export async function listCampaigns(limit = 20): Promise<CampaignRow[] | null> {
  const columns = "id, audience, subject, sent_by_email, recipients, sent, failed, created_at";
  const read = (withPush: boolean) => createSupabaseServiceRoleClient()
    .from("admin_email_campaigns")
    .select(withPush ? `${columns}, pushed` : columns)
    .order("created_at", { ascending: false })
    .limit(limit);
  let { data, error } = await read(true);
  if (isMissingColumn(error)) ({ data, error } = await read(false));
  if (error) return null;
  return ((data ?? []) as unknown as Partial<CampaignRow>[]).map((row) => ({ pushed: 0, ...row }) as CampaignRow);
}
