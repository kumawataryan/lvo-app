"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Send, UserRound } from "lucide-react";

import { EmailPreview, MessageFields, PushFields, SITE, type Draft } from "@/components/admin/email-fields";
import { Panel } from "@/components/admin/widgets";

import { PeoplePicker, type PickedPerson } from "./person-picker";

export type AudienceOption = {
  key: string;
  label: string;
  detail: string;
  count: number;
  /** How many of them have notifications on. */
  withPush: number;
  sample: string[];
  previewAs: { name: string | null; date: string | null } | null;
};

/** A ready-to-send starting point for each group. The team can change any of it. */
const PRESETS: Record<string, Draft> = {
  person: {
    subject: "A note from Lovely",
    heading: "Hi {name}",
    message: "Write your message here.",
    ctaLabel: "Visit Lovely",
    ctaHref: SITE,
  },
  renewing_soon: {
    subject: "Your Lovely plan renews on {date}",
    heading: "Your plan renews soon",
    message: "Just a heads-up: your Lovely plan renews automatically on {date}, so the crafting carries on without a break.\n\nWant to change or cancel it? You can do that anytime from your account.",
    ctaLabel: "Manage my plan",
    ctaHref: `${SITE}/subscription`,
  },
  ending_soon: {
    subject: "Your Lovely access ends on {date}",
    heading: "Your access ends soon",
    message: "Your plan ends on {date}. After that, premium printables lock again.\n\nRestart anytime before then and everything stays just as it is: your collections, favourites and downloads.",
    ctaLabel: "Keep my access",
    ctaHref: `${SITE}/subscription`,
  },
  payment_failed: {
    subject: "Your Lovely payment didn't go through",
    heading: "Let's fix your payment",
    message: "We tried to renew your plan, but the payment was refused, so your access is paused for now.\n\nIt takes a minute to update your payment details, and nothing is lost.",
    ctaLabel: "Update payment",
    ctaHref: `${SITE}/subscription`,
  },
  checkout_abandoned: {
    subject: "Your Lovely plan is waiting",
    heading: "You were almost there",
    message: "You started signing up for a Lovely plan on {date} but didn't finish.\n\nPick up right where you left off: every premium printable, new crafts every month, ready to print at home. If the payment didn't go through, trying again usually works, or just reply and we'll help.",
    ctaLabel: "Finish signing up",
    ctaHref: `${SITE}/subscription`,
  },
  subscribers: {
    subject: "New on Lovely this month",
    heading: "Fresh printables are in",
    message: "We've just added a new batch of crafts, games and worksheets.\n\nThey're all included in your plan. Come and find your next favourite.",
    ctaLabel: "See what's new",
    ctaHref: `${SITE}/browse`,
  },
  former: {
    subject: "We've made lots of new things since you left",
    heading: "Come and see what's new",
    message: "Since your plan ended we've added plenty of new printables for little hands.\n\nCome back anytime and pick up right where you left off.",
    ctaLabel: "Come back to Lovely",
    ctaHref: `${SITE}/subscription`,
  },
  trial_active: {
    subject: "Making the most of your free month",
    heading: "Your free month runs until {date}",
    message: "Everything on Lovely is unlocked for you until {date}. Print as much as you like.\n\nNot sure where to start? Our newest printables are a good place.",
    ctaLabel: "Start printing",
    ctaHref: `${SITE}/browse`,
  },
  trial_ended: {
    subject: "Ready for more crafting?",
    heading: "Pick up where you left off",
    message: "Your free month is over, but your saved favourites are still here.\n\nChoose a plan and keep printing everything, including the new printables we add every month.",
    ctaLabel: "See plans",
    ctaHref: `${SITE}/subscription`,
  },
  free: {
    subject: "Unlock every printable on Lovely",
    heading: "There's so much more to print",
    message: "You've been enjoying our free printables. A plan unlocks every craft, game and worksheet, with new ones every month.",
    ctaLabel: "See plans",
    ctaHref: `${SITE}/subscription`,
  },
  instagram: {
    subject: "Thanks for following Lovely",
    heading: "A little thank-you",
    message: "Your Instagram access runs until {date}. Thank you for being part of our community.\n\nHere's what's new on Lovely this month.",
    ctaLabel: "See what's new",
    ctaHref: `${SITE}/browse`,
  },
  everyone: {
    subject: "News from Lovely",
    heading: "What's new at Lovely",
    message: "Write your news here.",
    ctaLabel: "Visit Lovely",
    ctaHref: SITE,
  },
};

export function EmailComposer({ options, initial, initialPerson = null, unsubscribed, maxRecipients }: { options: AudienceOption[]; initial: string; initialPerson?: PickedPerson | null; unsubscribed: number; maxRecipients: number }) {
  const router = useRouter();
  const [audience, setAudience] = useState(initialPerson ? "person" : initial);
  const [people, setPeople] = useState<PickedPerson[]>(initialPerson ? [initialPerson] : []);
  const reachable = people.filter((person) => !person.unsubscribed);
  const [draft, setDraft] = useState<Draft>(PRESETS[initialPerson ? "person" : initial]);
  const [edited, setEdited] = useState(false);
  const [busy, setBusy] = useState<"test" | "send" | null>(null);
  const [result, setResult] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  // "Specific people" behaves like a group of the people picked (those who unsubscribed don't count).
  const selected: AudienceOption = audience === "person"
    ? {
        key: "person",
        label: "Specific people",
        detail: "",
        count: reachable.length,
        withPush: reachable.filter((person) => person.hasPush).length,
        sample: reachable.map((person) => person.email),
        previewAs: reachable[0] ? { name: reachable[0].name, date: reachable[0].date } : null,
      }
    : options.find((option) => option.key === audience)!;

  function pick(key: string) {
    if (key === audience) return;
    // A fresh starting message for the new group, unless the team already wrote their own (that stays as written).
    setAudience(key);
    if (!edited) setDraft((current) => ({ ...PRESETS[key], pushTitle: current.pushTitle ? PRESETS[key].heading : "", pushBody: current.pushTitle ? PRESETS[key].message.split(/\n\s*\n/)[0] : "" }));
    setResult(null);
  }

  function change(key: keyof Draft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
    setEdited(true);
  }

  async function run(mode: "test" | "send") {
    const who = audience === "person" ? (reachable.length === 1 ? reachable[0].email : `${reachable.length} people`) : `${selected.count} ${selected.count === 1 ? "person" : "people"} in “${selected.label}”`;
    if (mode === "send" && !window.confirm(`Send “${draft.subject}” to ${who}? This can't be undone.`)) return;
    setBusy(mode);
    setResult(null);
    try {
      const response = await fetch("/api/admin/emails", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ audience, userIds: audience === "person" ? reachable.map((person) => person.userId) : undefined, draft, mode, sample: selected.previewAs }) });
      const data = (await response.json().catch(() => ({}))) as { error?: string; to?: string; sent?: number; failed?: number; pushed?: number };
      if (!response.ok) throw new Error(data.error ?? "Couldn't send. Try again.");
      if (mode === "test") setResult({ tone: "ok", text: `Test sent to ${data.to}. Check your inbox.` });
      else {
        setResult({ tone: data.failed ? "error" : "ok", text: `Sent to ${audience === "person" && reachable.length === 1 ? reachable[0].email : `${data.sent} ${data.sent === 1 ? "person" : "people"}`}.${data.pushed ? ` ${data.pushed} also got the push.` : ""}${data.failed ? ` ${data.failed} didn't send; check Brevo.` : ""}` });
        router.refresh();
      }
    } catch (caught) {
      setResult({ tone: "error", text: caught instanceof Error ? caught.message : "Couldn't send." });
    } finally {
      setBusy(null);
    }
  }

  const tooMany = selected.count > maxRecipients;

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[300px_minmax(0,1fr)_minmax(0,1fr)]">
      <Panel title="Send to" description={unsubscribed ? `${unsubscribed} unsubscribed ${unsubscribed === 1 ? "person is" : "people are"} always left out` : undefined}>
        <div className="space-y-1.5" role="radiogroup" aria-label="Customer group">
          <button
            type="button"
            role="radio"
            aria-checked={audience === "person"}
            onClick={() => pick("person")}
            className="flex w-full items-center gap-3 rounded-lg p-3 text-left transition hover:bg-white aria-checked:bg-white aria-checked:ring-2 aria-checked:ring-black"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">Specific people</span>
              <span className="block text-[13px] leading-snug text-black/55">Search, or paste a list of emails.</span>
            </span>
            <UserRound className="h-5 w-5 shrink-0 text-black/45" />
          </button>
          {audience === "person" ? <div className="pb-2"><PeoplePicker people={people} onChange={setPeople} /></div> : null}
          <p className="px-1 pt-2 text-xs font-semibold text-black/45">Groups</p>
          {options.map((option) => (
            <button
              key={option.key}
              type="button"
              role="radio"
              aria-checked={audience === option.key}
              onClick={() => pick(option.key)}
              className="flex w-full items-center gap-3 rounded-lg p-3 text-left transition hover:bg-white aria-checked:bg-white aria-checked:ring-2 aria-checked:ring-black"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{option.label}</span>
                <span className="block text-[13px] leading-snug text-black/55">{option.detail}</span>
              </span>
              <span className={`shrink-0 rounded-md px-2 text-sm font-semibold tabular-nums leading-6 ${option.count ? "bg-black text-white" : "bg-black/5 text-black/45"}`}>{option.count}</span>
            </button>
          ))}
        </div>
      </Panel>

      <Panel title="Message" description="{name} and {date} are filled in for each person">
        <div className="space-y-3">
          <MessageFields draft={draft} onChange={change} />
          <PushFields draft={draft} onChange={change} reach={{ withPush: selected.withPush, total: selected.count }} />
          {edited ? (
            <button type="button" onClick={() => { setDraft(PRESETS[audience]); setEdited(false); }} className="text-[13px] font-semibold text-black/55 underline-offset-2 hover:text-black hover:underline">
              Start again from the suggested message
            </button>
          ) : null}

          <div className="flex flex-col gap-2 pt-2 sm:flex-row">
            <button type="button" disabled={busy !== null} onClick={() => run("test")} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-50">
              {busy === "test" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
              Send me a test
            </button>
            <button type="button" disabled={busy !== null || !selected.count || tooMany} onClick={() => run("send")} className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-black px-4 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-40">
              {busy === "send" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {audience === "person" ? (selected.count ? `Send to ${selected.count === 1 ? reachable[0].email.split("@")[0] : `${selected.count} people`}` : people.length ? "Can't email them" : "Pick someone first") : selected.count ? `Send to ${selected.count} ${selected.count === 1 ? "person" : "people"}` : "No one in this group"}
            </button>
          </div>
          {tooMany ? <p className="text-[13px] text-black/55">This group is bigger than {maxRecipients}. Use a Brevo campaign for sends this large.</p> : null}
          {result ? <p role="status" className={`rounded-lg p-3 text-sm ${result.tone === "ok" ? "bg-white" : "bg-red-50 text-red-700"}`}>{result.text}</p> : null}
        </div>
      </Panel>

      <Panel title="Preview" description={selected.sample.length ? `As ${selected.sample[0]} will see it` : "Filled in with sample details"}>
        <EmailPreview draft={draft} sample={selected.previewAs} />
        {audience !== "person" && selected.sample.length > 1 ? <p className="mt-3 truncate text-[13px] text-black/55">Also going to {selected.sample.slice(1).join(", ")}{selected.count > 3 ? ` and ${selected.count - 3} more` : ""}</p> : null}
      </Panel>
    </div>
  );
}
