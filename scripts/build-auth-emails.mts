// Builds the Supabase Auth emails (confirm signup, reset password, ...) from the shared Lovely layout.
//
//   node scripts/build-auth-emails.mts          writes supabase/templates/*.html
//   node scripts/build-auth-emails.mts --push   also uploads subjects and templates to the hosted project
//
// --push needs SUPABASE_ACCESS_TOKEN: a personal access token from https://supabase.com/dashboard/account/tokens

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { renderEmail, type EmailContent } from "../lib/email/layout.ts";

const PROJECT_REF = "tacbyydzixzydvzpkryp";
const OUT_DIR = join(import.meta.dirname, "..", "supabase", "templates");
const IGNORE = "If you didn't ask for this, you can safely ignore this email.";

// Supabase fills in the {{ .Placeholders }} when it sends each email.
const templates: Record<string, { subject: string } & EmailContent> = {
  confirmation: {
    subject: "Confirm your email for Lovely",
    preheader: "One tap and you're in. Your printables are waiting.",
    heading: "One quick step ✨",
    greeting: "Hi there",
    paragraphs: ["Thanks for joining Lovely! Tap the button below to confirm your email, and you'll be ready to start printing."],
    cta: { label: "Confirm my email", href: "{{ .ConfirmationURL }}" },
    note: `This link works once. If you didn't sign up for Lovely, you can safely ignore this email.`,
    showLinkFallback: true,
  },
  recovery: {
    subject: "Reset your Lovely password",
    preheader: "Choose a new password in a few seconds.",
    heading: "Reset your password",
    greeting: "Hi there",
    paragraphs: ["We got a request to reset the password for your Lovely account ({{ .Email }}). Tap below to choose a new one."],
    cta: { label: "Choose a new password", href: "{{ .ConfirmationURL }}" },
    note: `This link works once and expires soon. ${IGNORE} Your password won't change.`,
    showLinkFallback: true,
  },
  magic_link: {
    subject: "Your Lovely sign-in link",
    preheader: "Tap to sign in. No password needed.",
    heading: "Sign in to Lovely",
    greeting: "Hi there",
    paragraphs: ["Tap the button below to sign in to your Lovely account. No password needed."],
    cta: { label: "Sign me in", href: "{{ .ConfirmationURL }}" },
    note: `This link works once and expires soon. ${IGNORE}`,
    showLinkFallback: true,
  },
  email_change: {
    subject: "Confirm your new email for Lovely",
    preheader: "Confirm the change to your Lovely account email.",
    heading: "Confirm your new email",
    greeting: "Hi there",
    paragraphs: ["You asked to change the email on your Lovely account from {{ .Email }} to {{ .NewEmail }}. Tap below to confirm."],
    cta: { label: "Confirm new email", href: "{{ .ConfirmationURL }}" },
    note: `If you didn't ask for this, ignore this email and your account stays as it is.`,
    showLinkFallback: true,
  },
  invite: {
    subject: "You're invited to Lovely 🎉",
    preheader: "Printable crafts and activities for little hands.",
    heading: "You're invited!",
    greeting: "Hi there",
    paragraphs: [
      "You've been invited to join Lovely, home of printable crafts, games and activities made for little hands.",
      "Tap below to accept and set up your account.",
    ],
    cta: { label: "Accept invite", href: "{{ .ConfirmationURL }}" },
    showLinkFallback: true,
  },
  reauthentication: {
    subject: "Your Lovely verification code",
    preheader: "Use this code to confirm it's you.",
    heading: "Confirm it's you",
    greeting: "Hi there",
    paragraphs: ["Enter this code in Lovely to confirm it's really you:"],
    code: "{{ .Token }}",
    note: `This code expires soon. ${IGNORE}`,
  },
};

mkdirSync(OUT_DIR, { recursive: true });
// Templates and subjects only. The sender name lives with the SMTP settings, which need project admin access:
// set it in the dashboard (Authentication → Emails → SMTP settings) instead.
const config: Record<string, string> = {};
for (const [name, { subject, ...content }] of Object.entries(templates)) {
  const { html } = renderEmail(content);
  writeFileSync(join(OUT_DIR, `${name}.html`), html);
  config[`mailer_subjects_${name}`] = subject;
  config[`mailer_templates_${name}_content`] = html;
  console.log(`wrote supabase/templates/${name}.html`);
}

if (process.argv.includes("--push")) {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  if (!token) {
    console.error("Set SUPABASE_ACCESS_TOKEN to push (https://supabase.com/dashboard/account/tokens).");
    process.exit(1);
  }
  const response = await fetch(`https://api.supabase.com/v1/projects/${PROJECT_REF}/config/auth`, {
    method: "PATCH",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(config),
  });
  if (!response.ok) {
    console.error("Push failed:", response.status, await response.text());
    process.exit(1);
  }
  console.log(`Pushed ${Object.keys(templates).length} templates and the sender name to Supabase.`);
}
