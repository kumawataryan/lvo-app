import { apiTranslator } from "@/i18n/api";
import { sendBrevoEmail } from "@/lib/email/brevo";
import { renderEmail } from "@/lib/email/layout";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NAME = 100;
const MAX_EMAIL = 254;
const MAX_MESSAGE = 2000;

type ContactBody = {
  name?: unknown;
  email?: unknown;
  message?: unknown;
  website?: unknown; // honeypot: real users leave this empty
};

export async function POST(request: Request) {
  const t = apiTranslator(request, "apiAccount");
  const apiKey = process.env.BREVO_API_KEY;
  const toEmail = process.env.CONTACT_TO_EMAIL ?? "hi@lovely.diy";
  if (!apiKey) return Response.json({ error: t("contactNotConfigured") }, { status: 500 });

  let body: ContactBody;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: t("invalidRequest") }, { status: 400 });
  }

  // Silently accept bot submissions that fill the hidden field.
  if (typeof body.website === "string" && body.website.trim()) {
    return Response.json({ ok: true });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!name || name.length > MAX_NAME) return Response.json({ error: t("enterName") }, { status: 400 });
  if (!email || email.length > MAX_EMAIL || !EMAIL_PATTERN.test(email)) {
    return Response.json({ error: t("invalidEmail") }, { status: 400 });
  }
  if (!message || message.length > MAX_MESSAGE) {
    return Response.json({ error: t("writeMessage", { max: MAX_MESSAGE }) }, { status: 400 });
  }

  const { html, text } = renderEmail({
    preheader: message.slice(0, 120),
    heading: `New message from ${name}`,
    paragraphs: [`From ${name} (${email}):`, ...message.split(/\n+/)],
    note: "Reply to this email to answer them directly.",
    hideHelp: true,
  });

  const sent = await sendBrevoEmail({
    to: toEmail,
    subject: `New contact message from ${name}`,
    html,
    text,
    senderName: "Lovely contact form",
    replyTo: { email, name },
  });
  if (!sent) return Response.json({ error: t("messageSendFailed") }, { status: 502 });

  return Response.json({ ok: true });
}
