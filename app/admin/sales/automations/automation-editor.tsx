"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Trash2 } from "lucide-react";

import { EmailPreview, inputClass, labelClass, MessageFields, PushFields, sendTestEmail, SITE, Switch, type Draft } from "@/components/admin/email-fields";
import { Panel } from "@/components/admin/widgets";

export type TriggerOption = { key: string; label: string; days: string; hint: string };
export type EditableAutomation = { id?: string; name: string; trigger: string; days: number; enabled: boolean; draft: Draft };

/** A sensible first email for each trigger, used when the trigger is picked on a new automatic email. */
const STARTERS: Record<string, { name: string; days: number; draft: Draft }> = {
  before_renewal: { name: "Renewal reminder", days: 7, draft: { subject: "Your Lovely plan renews on {date}", heading: "Your plan renews soon", message: "Just a heads-up: your Lovely plan renews automatically on {date}, so the crafting carries on without a break.\n\nWant to change or cancel it? You can do that anytime from your account.", ctaLabel: "Manage my plan", ctaHref: `${SITE}/subscription` } },
  after_signup_no_plan: { name: "Nudge after sign-up", days: 3, draft: { subject: "Have you found your favourite printable yet?", heading: "There's so much to make", message: "Thanks for joining Lovely, {name}! Here are a few of our most-loved crafts to get you started.\n\nWhen you're ready, a plan unlocks every printable, with new ones every month.", ctaLabel: "Browse printables", ctaHref: `${SITE}/browse` } },
  after_purchase: { name: "Tips after buying", days: 2, draft: { subject: "Getting the most out of Lovely", heading: "Welcome to the full collection", message: "Thank you for choosing Lovely! Everything is unlocked for you now.\n\nTip: save printables to a collection for each child, so the right activity is always one tap away.", ctaLabel: "Start printing", ctaHref: `${SITE}/browse` } },
  trial_day: { name: "Halfway through the trial", days: 14, draft: { subject: "Two weeks into your free month", heading: "How's the crafting going?", message: "You're halfway through your free month, which runs until {date}.\n\nHave you tried our newest printables yet?", ctaLabel: "See what's new", ctaHref: `${SITE}/browse` } },
  inactive_subscriber: { name: "Paying customer gone quiet", days: 14, draft: { subject: "New printables are waiting for you", heading: "We've added lots since your last visit", message: "It's been a little while, {name}. We've added new crafts, games and worksheets, all included in your plan.", ctaLabel: "See what's new", ctaHref: `${SITE}/browse` } },
  inactive_free: { name: "Free user gone quiet", days: 30, draft: { subject: "Fresh printables for rainy days", heading: "Come and see what's new", message: "We've been busy making new printables, {name}. There are free ones too, ready to print today.", ctaLabel: "Browse printables", ctaHref: `${SITE}/browse` } },
};

function newAutomation(trigger = "before_renewal"): EditableAutomation {
  const starter = STARTERS[trigger];
  return { name: starter.name, trigger, days: starter.days, enabled: false, draft: starter.draft };
}

/** Edits an automatic email; with no initial one, starts a new email from the renewal-reminder starter. */
export function AutomationEditor({ initial, triggers }: { initial?: EditableAutomation; triggers: TriggerOption[] }) {
  const router = useRouter();
  const [value, setValue] = useState(() => initial ?? newAutomation());
  const [edited, setEdited] = useState(Boolean(initial?.id));
  const [busy, setBusy] = useState<"save" | "test" | "delete" | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const trigger = triggers.find((item) => item.key === value.trigger) ?? triggers[0];
  // Example details for the preview, about a week out.
  const [sample] = useState(() => ({ name: "Priya", date: new Date(Date.now() + 7 * 86_400_000).toISOString() }));

  function pickTrigger(key: string) {
    // On a new, untouched email, swap in the matching starter message too.
    setValue((current) => (edited ? { ...current, trigger: key } : { ...newAutomation(key), enabled: current.enabled }));
  }

  function changeDraft(key: keyof Draft, text: string) {
    setValue((current) => ({ ...current, draft: { ...current.draft, [key]: text } }));
    setEdited(true);
  }

  async function save() {
    setBusy("save");
    setMessage(null);
    try {
      const response = await fetch(value.id ? `/api/admin/emails/automations/custom/${value.id}` : "/api/admin/emails/automations/custom", {
        method: value.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: value.name, trigger: value.trigger, days: value.days, enabled: value.enabled, draft: value.draft }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Couldn't save.");
      router.push("/admin/sales/automations");
      router.refresh();
    } catch (caught) {
      setMessage({ tone: "error", text: caught instanceof Error ? caught.message : "Couldn't save." });
      setBusy(null);
    }
  }

  async function test() {
    setBusy("test");
    setMessage(null);
    try {
      setMessage({ tone: "ok", text: await sendTestEmail(value.draft, sample) });
    } catch (caught) {
      setMessage({ tone: "error", text: caught instanceof Error ? caught.message : "Couldn't send the test." });
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!value.id || !window.confirm(`Delete “${value.name}”? It stops sending, and its send history is removed.`)) return;
    setBusy("delete");
    const response = await fetch(`/api/admin/emails/automations/custom/${value.id}`, { method: "DELETE" });
    if (!response.ok) {
      setMessage({ tone: "error", text: "Couldn't delete. Try again." });
      setBusy(null);
      return;
    }
    router.push("/admin/sales/automations");
    router.refresh();
  }

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <Panel title="When it's sent">
          <div className="space-y-3">
            <label className="block">
              <span className={labelClass}>Name, for the team</span>
              <input value={value.name} onChange={(event) => setValue((current) => ({ ...current, name: event.target.value }))} className={`${inputClass} h-12`} maxLength={120} />
            </label>
            <div className="space-y-1.5" role="radiogroup" aria-label="Trigger">
              {triggers.map((option) => (
                <button key={option.key} type="button" role="radio" aria-checked={value.trigger === option.key} onClick={() => pickTrigger(option.key)} className="flex w-full flex-col rounded-lg bg-white/60 p-3 text-left transition hover:bg-white aria-checked:bg-white aria-checked:ring-2 aria-checked:ring-black">
                  <span className="text-sm font-semibold">{option.label}</span>
                  <span className="text-[13px] text-black/55">{option.hint}</span>
                </button>
              ))}
            </div>
            <label className="flex flex-wrap items-center gap-3 rounded-lg bg-white p-3">
              <input
                type="number"
                min={0}
                max={365}
                value={value.days}
                onChange={(event) => setValue((current) => ({ ...current, days: Math.max(0, Math.min(365, Math.round(Number(event.target.value) || 0))) }))}
                className="h-11 w-20 rounded-md bg-[#f2f2f2] px-3 text-center text-base font-semibold tabular-nums outline-none ring-black/10 focus:ring-2"
              />
              <span className="text-sm font-medium">{trigger.days}</span>
            </label>
          </div>
        </Panel>

        <Panel title="Message" description="{name} and {date} are filled in for each person">
          <MessageFields draft={value.draft} onChange={changeDraft} />
        </Panel>

        <Panel title="Push notification" description="Sent at the same moment as the email">
          <PushFields draft={value.draft} onChange={changeDraft} />
        </Panel>

        <div className="flex flex-col gap-3 rounded-xl bg-[#f2f2f2] p-4">
          <div className="flex items-center justify-between gap-3">
            <span>
              <span className="block text-sm font-semibold">{value.enabled ? "Switched on" : "Switched off"}</span>
              <span className="block text-[13px] text-black/55">{value.enabled ? "Sends from the next daily run after you save." : "Saved, but nothing sends until you switch it on."}</span>
            </span>
            <Switch checked={value.enabled} onChange={(enabled) => setValue((current) => ({ ...current, enabled }))} label="Send automatically" />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            {value.id ? (
              <button type="button" onClick={remove} disabled={busy !== null} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50">
                <Trash2 className="h-4 w-4" />Delete
              </button>
            ) : null}
            <button type="button" onClick={test} disabled={busy !== null} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-50">
              {busy === "test" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}Send me a test
            </button>
            <button type="button" onClick={save} disabled={busy !== null} className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-black px-4 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-40">
              {busy === "save" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}{value.id ? "Save changes" : "Save automatic email"}
            </button>
          </div>
          {message ? <p role="status" className={`rounded-lg p-3 text-sm ${message.tone === "ok" ? "bg-white" : "bg-red-50 text-red-700"}`}>{message.text}</p> : null}
        </div>
      </div>

      <Panel title="Preview" description="Filled in with example details" className="xl:sticky xl:top-2">
        <EmailPreview draft={value.draft} sample={sample} />
      </Panel>
    </div>
  );
}
