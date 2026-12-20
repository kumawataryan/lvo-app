import "server-only";

import { sendBrevoEmail } from "@/lib/email/brevo";
import { renderEmail } from "@/lib/email/layout";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

// Full access given by hand from the admin (Subscriptions > Given free). One row a person in granted_access, holding the
// day it ends. It counts as subscribed next to paid plans, trials and Instagram access: see lib/payments/repository.ts.

export type GrantedAccess = { userId: string; until: string; note: string | null; grantedBy: string | null; givenOn: string; changedOn: string };

/** How long can be given in one go, in months. */
export const GRANT_MONTHS = [1, 3, 6, 12] as const;
const MAX_YEARS = 10;

type Row = { user_id: string; access_until: string; note: string | null; granted_by: string | null; created_at: string; updated_at: string };
const COLUMNS = "user_id, access_until, note, granted_by, created_at, updated_at";
const fromRow = (row: Row): GrantedAccess => ({ userId: row.user_id, until: row.access_until, note: row.note, grantedBy: row.granted_by, givenOn: row.created_at, changedOn: row.updated_at });

/** Everyone who was given access, those whose access ends last first. */
export async function listGrantedAccess() {
  const { data, error } = await createSupabaseServiceRoleClient().from("granted_access").select(COLUMNS).order("access_until", { ascending: false }).limit(2000);
  if (error) throw new Error(`Unable to load given access: ${error.message}`);
  return (data as Row[]).map(fromRow);
}

export async function findGrantedAccess(userId: string) {
  const { data, error } = await createSupabaseServiceRoleClient().from("granted_access").select(COLUMNS).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(`Unable to load given access: ${error.message}`);
  return data ? fromRow(data as Row) : null;
}

/** The day access ends when `months` are added: from today, or on top of access that is still running. */
export function grantEnd(months: number, runningUntil: string | null, now = new Date()) {
  const running = runningUntil ? new Date(runningUntil) : null;
  const end = new Date(running && running > now ? running : now);
  end.setUTCMonth(end.getUTCMonth() + months);
  return end;
}

/** Whether a day can be the end of given access: after now, and not absurdly far away. */
export function isGrantEnd(until: Date, now = new Date()) {
  const latest = new Date(now);
  latest.setUTCFullYear(latest.getUTCFullYear() + MAX_YEARS);
  return !Number.isNaN(until.getTime()) && until > now && until <= latest;
}

/** Gives access until the given day, or moves the day for someone who already has it. A note left out keeps the old one. */
export async function grantAccess({ userId, until, note, grantedBy }: { userId: string; until: Date; note?: string | null; grantedBy: string }) {
  const { data, error } = await createSupabaseServiceRoleClient()
    .from("granted_access")
    .upsert({ user_id: userId, access_until: until.toISOString(), granted_by: grantedBy, updated_at: new Date().toISOString(), ...(note === undefined ? {} : { note }) }, { onConflict: "user_id" })
    .select(COLUMNS)
    .single();
  if (error) throw new Error(`Unable to give access: ${error.message}`);
  return fromRow(data as Row);
}

/** Takes given access away at once. A paid plan, trial or Instagram access of theirs is not touched. */
export async function endGrantedAccess(userId: string) {
  const { error } = await createSupabaseServiceRoleClient().from("granted_access").delete().eq("user_id", userId);
  if (error) throw new Error(`Unable to end access: ${error.message}`);
}

const longDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Tells someone their access was given, and until when. Returns whether the email was sent. */
export async function sendAccessGivenEmail(userId: string, until: string) {
  const supabase = createSupabaseServiceRoleClient();
  const [{ data: account }, { data: profile }] = await Promise.all([
    supabase.auth.admin.getUserById(userId),
    supabase.from("user_profiles").select("parent_name").eq("user_id", userId).maybeSingle(),
  ]);
  const email = account.user?.email;
  if (!email) return false;

  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.lovely.diy").replace(/\/$/, "");
  const endDate = longDate.format(new Date(until));
  const { html, text } = renderEmail({
    preheader: `Every printable is unlocked until ${endDate}.`,
    heading: "Lovely is unlocked for you",
    greeting: profile?.parent_name ? `Hi ${profile.parent_name}` : "Hi there",
    paragraphs: [`We've given you full access to Lovely, on us, until ${endDate}. Print as much as you like, as often as you like.`],
    list: ["Every premium craft, game and worksheet", "New printables added every month", "Nothing to pay and nothing to cancel"],
    cta: { label: "Start printing", href: `${site}/browse` },
  });
  return sendBrevoEmail({ to: email, subject: "Lovely is unlocked for you 🎉", html, text });
}
