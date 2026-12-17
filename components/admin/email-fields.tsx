"use client";

import { useEffect, useState } from "react";

export type Draft = { subject: string; heading: string; message: string; ctaLabel: string; ctaHref: string; pushTitle?: string; pushBody?: string };
export type Sample = { name: string | null; date: string | null } | null;

export const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.lovely.diy").replace(/\/$/, "");

const field = "w-full rounded-lg bg-white px-4 text-sm outline-none ring-black/10 transition placeholder:text-black/45 focus:ring-2";
const label = "mb-1 block text-xs font-semibold text-black/55";

/** An on/off switch in the app's black-and-white style. */
export function Switch({ checked, onChange, disabled, label: name }: { checked: boolean; onChange: (next: boolean) => void; disabled?: boolean; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={name}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full bg-black/15 transition-colors aria-checked:bg-black disabled:opacity-50"
    >
      <span className={`inline-block size-5 rounded-full bg-white shadow-sm transition-transform ${checked ? "translate-x-6" : "translate-x-1"}`} />
    </button>
  );
}

/** Subject, heading, message and button: the parts of an email the team writes. */
export function MessageFields({ draft, onChange }: { draft: Draft; onChange: (key: keyof Draft, value: string) => void }) {
  return (
    <div className="space-y-3">
      <label className="block">
        <span className={label}>Subject</span>
        <input value={draft.subject} onChange={(event) => onChange("subject", event.target.value)} className={`${field} h-12`} maxLength={150} />
      </label>
      <label className="block">
        <span className={label}>Heading</span>
        <input value={draft.heading} onChange={(event) => onChange("heading", event.target.value)} className={`${field} h-12`} maxLength={150} />
      </label>
      <label className="block">
        <span className={label}>Message. Leave a blank line between paragraphs.</span>
        <textarea value={draft.message} onChange={(event) => onChange("message", event.target.value)} rows={8} className={`${field} resize-y py-3 leading-relaxed`} maxLength={5000} />
      </label>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <label className="block">
          <span className={label}>Button</span>
          <input value={draft.ctaLabel} onChange={(event) => onChange("ctaLabel", event.target.value)} placeholder="No button" className={`${field} h-12`} maxLength={60} />
        </label>
        <label className="block">
          <span className={label}>Button link</span>
          <input value={draft.ctaHref} onChange={(event) => onChange("ctaHref", event.target.value)} placeholder="https://" className={`${field} h-12`} maxLength={500} />
        </label>
      </div>
    </div>
  );
}

/**
 * The optional push notification sent with the email. Off clears it; on starts from the email's own words.
 * `reach` says how many of the people it would go to have notifications on (unknown for automatic emails).
 */
export function PushFields({ draft, onChange, reach }: { draft: Draft; onChange: (key: keyof Draft, value: string) => void; reach?: { withPush: number; total: number } }) {
  const on = Boolean(draft.pushTitle);
  function toggle(next: boolean) {
    if (next) {
      onChange("pushTitle", (draft.heading || draft.subject || "Lovely").slice(0, 60));
      onChange("pushBody", (draft.message.split(/\n\s*\n/)[0] ?? "").slice(0, 160));
    } else {
      onChange("pushTitle", "");
      onChange("pushBody", "");
    }
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-lg bg-white p-3">
        <span className="min-w-0">
          <span className="block text-sm font-semibold">Also send a push notification</span>
          <span className="block text-[13px] text-black/55">
            {reach ? `${reach.withPush} of ${reach.total} ${reach.total === 1 ? "person has" : "people have"} notifications on` : "Goes to people who turned notifications on"}. Tapping it opens the button link.
          </span>
        </span>
        <Switch checked={on} onChange={toggle} label="Also send a push notification" />
      </div>
      {on ? (
        <>
          <label className="block">
            <span className={label}>Notification title</span>
            <input value={draft.pushTitle ?? ""} onChange={(event) => onChange("pushTitle", event.target.value)} className={`${field} h-12`} maxLength={60} />
          </label>
          <label className="block">
            <span className={label}>Notification text ({160 - (draft.pushBody ?? "").length} left)</span>
            <textarea value={draft.pushBody ?? ""} onChange={(event) => onChange("pushBody", event.target.value)} rows={2} className={`${field} resize-none py-3`} maxLength={160} />
          </label>
          {/* Roughly how it shows on a phone's lock screen. */}
          <div className="flex gap-3 rounded-2xl bg-black/[0.06] p-3" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/icon-192.png" alt="" className="size-9 shrink-0 rounded-lg" />
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-semibold">{example(draft.pushTitle) || "Title"}</span>
              <span className="line-clamp-2 text-[13px] text-black/70">{example(draft.pushBody)}</span>
            </span>
          </div>
        </>
      ) : null}
    </div>
  );
}

/** {name} and {date} filled in with example details, for the notification mock. */
function example(text = "") {
  return text.replaceAll("{name}", "Priya").replaceAll("{date}", "22 December 2026");
}

export const inputClass = field;
export const labelClass = label;

/** The real email, drawn by the server a moment after typing stops. */
export function EmailPreview({ draft, sample }: { draft: Draft; sample: Sample }) {
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch("/api/admin/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft, mode: "preview", sample }),
        signal: controller.signal,
      })
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => data && setPreview(data))
        .catch(() => {});
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [draft, sample]);

  return (
    <div className="overflow-hidden rounded-lg bg-white">
      <div className="border-b border-black/[0.06] px-4 py-3">
        <p className="text-xs text-black/45">Subject</p>
        <p className="truncate text-sm font-semibold">{preview?.subject ?? draft.subject}</p>
      </div>
      {preview ? <iframe title="Email preview" srcDoc={preview.html} sandbox="" className="block h-[560px] w-full" /> : <div className="h-[560px] animate-pulse bg-[#fafafa]" />}
    </div>
  );
}

/** Sends the draft only to the admin who pressed it. Returns a line to show. */
export async function sendTestEmail(draft: Draft, sample: Sample) {
  const response = await fetch("/api/admin/emails", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ draft, mode: "test", sample }) });
  const data = (await response.json().catch(() => ({}))) as { error?: string; to?: string };
  if (!response.ok) throw new Error(data.error ?? "Couldn't send the test.");
  return `Test sent to ${data.to}. Check your inbox.`;
}
