"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Gift, LoaderCircle } from "lucide-react";

import { Avatar, EmptyState, Panel, shortDate, StateBadge } from "@/components/admin/widgets";

export type GivenRow = { userId: string; email: string; until: string; note: string | null; givenBy: string | null; givenOn: string; active: boolean };

// The same lengths the server accepts (GRANT_MONTHS in lib/access/granted.ts), plus a day picked by hand.
const LENGTHS = [
  { value: "1", label: "1 month" },
  { value: "3", label: "3 months" },
  { value: "6", label: "6 months" },
  { value: "12", label: "1 year" },
  { value: "date", label: "Until a day" },
] as const;
type Length = (typeof LENGTHS)[number]["value"];

const inputClass = "h-12 w-full rounded-lg bg-white px-4 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2";

type Result = { email: string | null; until: string; emailed: boolean | null };

async function send(method: "POST" | "DELETE", body: Record<string, unknown>) {
  const response = await fetch("/api/admin/access", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const result = (await response.json().catch(() => ({}))) as { error?: string } & Partial<Result>;
  if (!response.ok) throw new Error(result.error ?? "Could not save. Try again.");
  return result as Result;
}

const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

export function GivenAccessScreen({ rows, prefillEmail }: { rows: GivenRow[]; prefillEmail: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(prefillEmail);
  const [length, setLength] = useState<Length>("1");
  const [day, setDay] = useState("");
  const [note, setNote] = useState("");
  const [notify, setNotify] = useState(true);
  const [giving, setGiving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const said = (result: Result, who: string) =>
    `${who} has full access until ${shortDate.format(new Date(result.until))}.${result.emailed === true ? " We emailed them." : result.emailed === false ? " The email could not be sent, so tell them yourself." : ""}`;

  async function give(event: FormEvent) {
    event.preventDefault();
    setGiving(true);
    setError("");
    setNotice("");
    try {
      const result = await send("POST", { email, ...(length === "date" ? { until: day } : { months: Number(length) }), note, notify });
      setNotice(said(result, result.email ?? email.trim()));
      setEmail("");
      setNote("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not give access.");
    } finally {
      setGiving(false);
    }
  }

  async function addMonth(row: GivenRow) {
    setBusyId(row.userId);
    setError("");
    setNotice("");
    try {
      setNotice(said(await send("POST", { userId: row.userId, months: 1, extend: true }), row.email));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save.");
    } finally {
      setBusyId(null);
    }
  }

  async function end(row: GivenRow) {
    if (!window.confirm(row.active ? `End ${row.email}'s free access now? They keep their account, and any plan they pay for.` : `Remove ${row.email} from this list?`)) return;
    setBusyId(row.userId);
    setError("");
    setNotice("");
    try {
      await send("DELETE", { userId: row.userId });
      setNotice(row.active ? `${row.email}'s free access has ended.` : `${row.email} removed from the list.`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Panel title="People" description={`${rows.length} ${rows.length === 1 ? "person" : "people"}`}>
        {rows.length ? (
          <ul className="space-y-2">
            {rows.map((row) => {
              const busy = busyId === row.userId;
              return (
                <li key={row.userId} className="flex flex-wrap items-center gap-3 rounded-lg bg-white p-3">
                  <Avatar userId={row.userId} size={36} />
                  <span className="min-w-0 flex-1 basis-56">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-sm font-semibold">{row.email}</span>
                      <StateBadge state={row.active ? "active" : "ended"} />
                    </span>
                    <span className="block text-[13px] text-black/55">
                      {row.active ? "Until" : "Ended"} {shortDate.format(new Date(row.until))}, given {shortDate.format(new Date(row.givenOn))}{row.givenBy ? ` by ${row.givenBy}` : ""}
                    </span>
                    {row.note ? <span className="block truncate text-[13px] text-black/55">{row.note}</span> : null}
                  </span>
                  <span className="flex items-center gap-2">
                    {busy ? <LoaderCircle className="h-4 w-4 animate-spin text-black/45" /> : null}
                    <button type="button" disabled={busy} onClick={() => addMonth(row)} className="h-10 rounded-lg bg-[#f2f2f2] px-3 text-[13px] font-semibold transition hover:bg-black/10 disabled:opacity-50">
                      {row.active ? "Add 1 month" : "Give 1 month"}
                    </button>
                    <button type="button" disabled={busy} onClick={() => end(row)} className="h-10 rounded-lg px-3 text-[13px] font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50">
                      {row.active ? "End now" : "Remove"}
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : <EmptyState onPanel>No one has been given free access yet.</EmptyState>}
      </Panel>

      <div className="space-y-4">
        <Panel title="Give access" description="They need a Lovely account first.">
          <form onSubmit={give} className="space-y-3">
            <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email they sign in with" aria-label="Email they sign in with" className={inputClass} />
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="How long">
              {LENGTHS.map((option) => (
                <label key={option.value} className={`flex h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-semibold transition last:col-span-2 ${length === option.value ? "bg-white ring-2 ring-black" : "bg-white/60"}`}>
                  <input type="radio" name="length" value={option.value} checked={length === option.value} onChange={() => setLength(option.value)} className="accent-black" />
                  {option.label}
                </label>
              ))}
            </div>
            {length === "date" ? <input type="date" required min={tomorrow()} value={day} onChange={(event) => setDay(event.target.value)} aria-label="Last day of access" className={inputClass} /> : null}
            <input type="text" maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Note for the team (optional)" aria-label="Note for the team" className={inputClass} />
            <label className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input type="checkbox" checked={notify} onChange={(event) => setNotify(event.target.checked)} className="h-4 w-4 accent-black" />
              Email them that Lovely is unlocked
            </label>
            <p className="text-[13px] text-black/55">A length counts from today. If they already have free access, this sets a new end day.</p>
            <button type="submit" disabled={giving || !email.trim() || (length === "date" && !day)} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-black text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-40">
              {giving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}
              Give access
            </button>
          </form>
        </Panel>
        {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
        {notice ? <p role="status" className="rounded-lg bg-[#f2f2f2] p-3 text-sm">{notice}</p> : null}
      </div>
    </div>
  );
}
