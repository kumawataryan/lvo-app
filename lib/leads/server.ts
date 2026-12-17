import "server-only";

import { createHmac, timingSafeEqual } from "crypto";

import { addBrevoContact, sendBrevoEmail } from "@/lib/email/brevo";
import { renderEmail } from "@/lib/email/layout";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PACK_SIZE = 5;

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.lovely.diy").replace(/\/$/, "");
}

export function normalizeLeadEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) return null;
  return email;
}

// Signed token so the unsubscribe link can't be forged for someone else's address.
function unsubscribeToken(email: string) {
  const secret = process.env.LEAD_UNSUBSCRIBE_SECRET ?? process.env.CRON_SECRET ?? "";
  return createHmac("sha256", secret).update(email).digest("hex");
}

export function unsubscribeUrl(email: string) {
  return `${siteUrl()}/api/leads/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubscribeToken(email)}`;
}

export function isValidUnsubscribe(email: string, token: string) {
  const expected = Buffer.from(unsubscribeToken(email));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

// Saves the address (re-subscribing it if it had opted out), then sends the free pack and adds the contact to Brevo.
export async function captureLead(email: string, source: string) {
  const supabase = createSupabaseServiceRoleClient();
  const { data: existing } = await supabase.from("email_leads").select("email").eq("email", email).maybeSingle();
  const { error } = await supabase
    .from("email_leads")
    .upsert({ email, source, unsubscribed_at: null }, { onConflict: "email" });
  if (error) throw new Error(`Unable to save email: ${error.message}`);

  // Only new addresses get the free pack, so repeat visitors aren't emailed again.
  const packSent = existing ? false : await sendFreePack(email);
  await addBrevoContact(email, source);
  return { packSent };
}

async function sendFreePack(email: string) {
  const supabase = createSupabaseServiceRoleClient();
  const { data: templates } = await supabase
    .from("templates")
    .select("title, slug")
    .eq("status", "published")
    .eq("is_free", true)
    .order("sort_order", { ascending: true })
    .order("published_at", { ascending: false })
    .limit(PACK_SIZE);

  const site = siteUrl();
  const links = (templates ?? []).map((template) => ({ label: template.title, href: `${site}/t/${template.slug}` }));
  const { html, text } = renderEmail({
    preheader: "Free printables for little hands, ready to print at home.",
    heading: "Your free printable pack 🎁",
    greeting: "Hi there",
    paragraphs: [
      links.length
        ? "Thanks for joining us! Here are a few of our favorite free printables. Tap one to open it, then print at home."
        : "Thanks for joining us! Our free printables are ready whenever you are. Print them at home, no card needed.",
    ],
    links,
    cta: { label: "See all free printables", href: `${site}/browse` },
    unsubscribeUrl: unsubscribeUrl(email),
  });
  const subject = "Your free printable pack is here";

  return sendBrevoEmail({ to: email, subject, html, text });
}

export async function unsubscribeLead(email: string) {
  const supabase = createSupabaseServiceRoleClient();
  const unsubscribedAt = new Date().toISOString();
  const { data: updated, error: updateError } = await supabase
    .from("email_leads")
    .update({ unsubscribed_at: unsubscribedAt })
    .eq("email", email)
    .select("email");
  if (updateError) throw new Error(`Unable to unsubscribe: ${updateError.message}`);
  if (updated?.length) return;
  // Customers emailed from the admin dashboard may never have joined the free-printable list; their opt-out still has
  // to stick, because the dashboard leaves out every address marked here.
  const { error } = await supabase.from("email_leads").insert({ email: email.toLowerCase(), source: "unsubscribe", unsubscribed_at: unsubscribedAt });
  if (error) throw new Error(`Unable to unsubscribe: ${error.message}`);
}
