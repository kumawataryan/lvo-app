import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { isEmailOn } from "@/lib/email/automation-switches";
import { sendBrevoEmail } from "@/lib/email/brevo";
import { renderEmail } from "@/lib/email/layout";

// Only brand-new accounts get the welcome email. This stops existing users getting it on their next login.
const NEW_ACCOUNT_WINDOW_MS = 24 * 60 * 60 * 1000;

function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.lovely.diy").replace(/\/$/, "");
}

export async function sendWelcomeEmailIfNew(user: { id: string; email?: string | null; created_at?: string }) {
  if (!user.email) return false;
  if (!user.created_at || Date.now() - new Date(user.created_at).getTime() > NEW_ACCOUNT_WINDOW_MS) return false;
  // Switched off on the admin's Automatic emails page.
  if (!(await isEmailOn("welcome"))) return false;

  const supabase = createSupabaseServiceRoleClient();
  const { data: already } = await supabase
    .from("user_email_log")
    .select("email_key")
    .eq("user_id", user.id)
    .eq("email_key", "welcome")
    .maybeSingle();
  if (already) return false;

  const { data: profile } = await supabase.from("user_profiles").select("parent_name").eq("user_id", user.id).maybeSingle();
  const greeting = profile?.parent_name ? `Hi ${profile.parent_name}` : "Hi there";
  const { html, text } = renderEmail({
    preheader: "Your first printable is one click away. Here's how to get started.",
    heading: "Welcome to Lovely ✨",
    greeting,
    paragraphs: [
      "We're so happy you're here. Lovely is full of printable crafts, games and activities made for little hands, ready to print at home in minutes.",
      "Here's the quickest way to get going:",
    ],
    list: [
      "Grab any free template, no card needed",
      "Add your kids to see activities matched to their age",
      "Save favorites into a collection for each child",
    ],
    cta: { label: "Find your first printable", href: `${siteUrl()}/browse` },
    note: "Tip: printing on thicker paper makes crafts last longer.",
  });
  const subject = "Welcome to Lovely, let's make something";

  const ok = await sendBrevoEmail({ to: user.email, subject, html, text });
  if (!ok) return false;

  const { error } = await supabase.from("user_email_log").insert({ user_id: user.id, email_key: "welcome" });
  if (error) console.error("Unable to record welcome email", error);
  return true;
}
