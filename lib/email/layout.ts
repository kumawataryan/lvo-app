// The one look every Lovely email shares: plain white, no card or boxes. Logo, words, one purple button, a quiet footer.
// No imports, so scripts/build-auth-emails.ts can render the Supabase auth templates from it too.

export const BRAND = {
  name: "Lovely",
  site: "https://www.lovely.diy",
  logo: "https://www.lovely.diy/lovely-logo.png",
  email: "hi@lovely.diy",
  purple: "#992BF1",
  ink: "#18181B",
  body: "#3F3F46",
  muted: "#71717A",
  page: "#F6F1FD",
  line: "#ECE4F7",
} as const;

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type EmailContent = {
  /** Shown after the subject in the inbox list. */
  preheader: string;
  heading: string;
  /** "Hi Priya" — a comma is added. */
  greeting?: string;
  paragraphs: string[];
  /** Ticked rows, e.g. what they get. */
  list?: string[];
  /** Plain links, e.g. the templates in the free pack. */
  links?: { label: string; href: string }[];
  cta?: { label: string; href: string };
  /** A large code to type in, e.g. a one-time code. */
  code?: string;
  /** Small text under the button. */
  note?: string;
  /** Adds "Button not working? Paste this link" with the button's address. */
  showLinkFallback?: boolean;
  /** Small print above the footer, e.g. who bills a subscription. */
  smallPrint?: string;
  unsubscribeUrl?: string;
  /** Turns off the "reply to this email" line, e.g. in emails to the team. */
  hideHelp?: boolean;
};

const p = (text: string, style = "") =>
  `<p style="margin:0 0 16px;font-size:16px;line-height:26px;color:${BRAND.body};${style}">${text}</p>`;

export function renderEmail(content: EmailContent) {
  const e = escapeHtml;
  const { cta } = content;

  const list = content.list?.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px">${content.list
        .map(
          (item) => `<tr>
              <td valign="top" style="padding:0 10px 8px 0;font-size:16px;line-height:24px;color:${BRAND.purple};font-weight:700">&#10003;</td>
              <td valign="top" style="padding:0 0 8px;font-size:16px;line-height:24px;color:${BRAND.body}">${e(item)}</td>
            </tr>`,
        )
        .join("")}</table>`
    : "";

  const links = content.links?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px">${content.links
        .map(
          (link) => `<tr><td style="padding:0 0 10px"><a href="${e(link.href)}" style="color:${BRAND.purple};font-size:16px;line-height:24px;font-weight:600;text-decoration:underline">${e(link.label)}</a></td></tr>`,
        )
        .join("")}</table>`
    : "";

  const code = content.code
    ? `<p style="margin:8px 0 24px;font-size:34px;line-height:40px;letter-spacing:8px;font-weight:700;color:${BRAND.ink};font-family:'SF Mono',Menlo,Consolas,monospace">${e(content.code)}</p>`
    : "";

  const button = cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="btn-cell" style="margin:8px 0 24px"><tr><td class="btn-cell" align="center" style="border-radius:12px;background:${BRAND.purple}">
        <a class="btn" href="${e(cta.href)}" style="display:inline-block;padding:14px 28px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px">${e(cta.label)}</a>
      </td></tr></table>`
    : "";

  const note = content.note ? p(e(content.note), `font-size:14px;line-height:22px;color:${BRAND.muted}`) : "";
  const fallback =
    cta && content.showLinkFallback
      ? `<p style="margin:0 0 16px;font-size:13px;line-height:20px;color:${BRAND.muted}">Button not working? Paste this link into your browser:<br><a href="${e(cta.href)}" style="color:${BRAND.purple};word-break:break-all">${e(cta.href)}</a></p>`
      : "";
  const help = content.hideHelp
    ? ""
    : `<p style="margin:24px 0 0;font-size:14px;line-height:22px;color:${BRAND.muted}">Questions? Just reply to this email or write to <a href="mailto:${BRAND.email}" style="color:${BRAND.purple};text-decoration:none">${BRAND.email}</a>.</p>`;
  const smallPrint = content.smallPrint
    ? `<p style="margin:16px 0 0;font-size:12px;line-height:18px;color:${BRAND.muted}">${e(content.smallPrint)}</p>`
    : "";
  const unsubscribe = content.unsubscribeUrl
    ? ` &middot; <a href="${e(content.unsubscribeUrl)}" style="color:${BRAND.muted};text-decoration:underline">Unsubscribe</a>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${e(content.heading)}</title>
<style>
  @media only screen and (max-width:600px) {
    .outer { padding:28px 20px !important; }
    .h1 { font-size:24px !important; line-height:30px !important; }
    .btn-cell, .btn { display:block !important; width:100% !important; box-sizing:border-box; text-align:center !important; }
  }
  a[x-apple-data-detectors] { color:inherit !important; text-decoration:none !important; }
</style>
</head>
<body style="margin:0;padding:0;background:#ffffff;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${e(content.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff">
  <tr><td class="outer" align="center" style="padding:40px 24px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;font-family:${FONT}">
      <tr><td style="padding:0 0 32px">
        <a href="${BRAND.site}" style="text-decoration:none"><img src="${BRAND.logo}" width="96" height="30" alt="${BRAND.name}" style="display:block;border:0;outline:none;width:96px;max-width:96px;height:auto;color:${BRAND.purple};font-size:22px;font-weight:800"></a>
      </td></tr>
      <tr><td>
        <h1 class="h1" style="margin:0 0 16px;font-size:26px;line-height:32px;font-weight:800;color:${BRAND.ink};letter-spacing:-0.3px">${e(content.heading)}</h1>
        ${content.greeting ? p(`${e(content.greeting)},`) : ""}
        ${content.paragraphs.map((text) => p(e(text))).join("\n        ")}
        ${list}${links}${code}${button}${note}${fallback}${help}${smallPrint}
      </td></tr>
      <tr><td style="padding:32px 0 0;font-size:12px;line-height:18px;color:${BRAND.muted}">
        ${BRAND.name} &middot; Printable activities made for little hands<br>
        <a href="${BRAND.site}" style="color:${BRAND.muted};text-decoration:none">lovely.diy</a> &middot; <a href="mailto:${BRAND.email}" style="color:${BRAND.muted};text-decoration:none">${BRAND.email}</a>${unsubscribe}
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;

  const text = [
    content.heading,
    content.greeting ? `${content.greeting},` : "",
    ...content.paragraphs,
    content.list?.map((item) => `- ${item}`).join("\n") ?? "",
    content.links?.map((link) => `- ${link.label}: ${link.href}`).join("\n") ?? "",
    content.code ?? "",
    cta ? `${cta.label}: ${cta.href}` : "",
    content.note ?? "",
    content.hideHelp ? "" : `Questions? Just reply to this email or write to ${BRAND.email}.`,
    content.smallPrint ?? "",
    `— ${BRAND.name} · lovely.diy`,
    content.unsubscribeUrl ? `Unsubscribe: ${content.unsubscribeUrl}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  return { html, text };
}
