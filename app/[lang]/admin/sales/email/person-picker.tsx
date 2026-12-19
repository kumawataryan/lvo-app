"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { LoaderCircle, Plus, Search, X } from "lucide-react";

import { Avatar } from "@/components/admin/widgets";

export type PickedPerson = { userId: string; email: string; name: string | null; date: string | null; unsubscribed: boolean; hasPush: boolean; status: string };

/** Every email in some pasted or typed text (commas, spaces, semicolons or new lines between them). */
function emailsIn(text: string) {
  return [...new Set(text.split(/[\s,;]+/).map((part) => part.trim().toLowerCase()).filter((part) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(part)))];
}

/**
 * Pick the people to email: search one by one, or paste a list of emails. Shows each person with what matters
 * before emailing them (their plan, unsubscribed), and lists pasted emails that have no account.
 */
export function PeoplePicker({ people, onChange }: { people: PickedPerson[]; onChange: (people: PickedPerson[]) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ id: string; email: string }[]>([]);
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState(false);
  const [notFound, setNotFound] = useState<string[]>([]);
  const [error, setError] = useState("");

  const pasted = emailsIn(query);
  // Two or more emails, or one typed out with a separator after it: add them as a list instead of searching.
  const isList = pasted.length > 1 || (pasted.length === 1 && /[\s,;]$/.test(query));
  const picked = new Set(people.map((person) => person.userId));

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || isList) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(`/api/admin/users/search?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        const data = (await response.json().catch(() => ({}))) as { people?: { id: string; email: string }[] };
        setResults(data.people ?? []);
      } catch {
        // A newer search replaced this one.
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, isList]);

  async function add(emails: string[]) {
    setAdding(true);
    setError("");
    try {
      const response = await fetch("/api/admin/users/resolve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emails }) });
      const data = (await response.json().catch(() => ({}))) as { people?: PickedPerson[]; notFound?: string[]; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Couldn't look those up.");
      onChange([...people, ...(data.people ?? []).filter((person) => !picked.has(person.userId))]);
      setNotFound(data.notFound ?? []);
      setQuery("");
      setResults([]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Couldn't look those up.");
    } finally {
      setAdding(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (pasted.length) void add(pasted);
  }

  const q = query.trim();
  const reachable = people.filter((person) => !person.unsubscribed).length;

  return (
    <div className="space-y-2">
      {people.length ? (
        <ul className="space-y-1.5">
          {people.map((person) => (
            <li key={person.userId} className="flex items-center gap-2.5 rounded-lg bg-white p-2">
              <Avatar userId={person.userId} size={30} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{person.email}</span>
                <span className={`block truncate text-xs ${person.unsubscribed ? "text-red-600" : "text-black/55"}`}>
                  {person.unsubscribed ? "Unsubscribed, won't be emailed" : `${person.name ? `${person.name}, ` : ""}${person.status}${person.hasPush ? ", notifications on" : ""}`}
                </span>
              </span>
              <button type="button" onClick={() => onChange(people.filter((other) => other.userId !== person.userId))} aria-label={`Remove ${person.email}`} className="flex size-8 shrink-0 items-center justify-center rounded-md text-black/45 transition hover:bg-black/5 hover:text-black">
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <label className="flex h-11 items-center gap-2 rounded-lg bg-white px-3 ring-black/10 focus-within:ring-2">
        {searching || adding ? <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-black/45" /> : <Search className="h-4 w-4 shrink-0 text-black/45" />}
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={people.length ? "Add someone else" : "Search, or paste emails"}
          className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-black/45"
        />
      </label>
      <p className="px-1 text-xs text-black/45">Paste several emails separated by commas, spaces or new lines.</p>

      {isList ? (
        <button type="button" onClick={() => add(pasted)} disabled={adding} className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-black p-2.5 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50">
          <Plus className="h-4 w-4" />Add {pasted.length} {pasted.length === 1 ? "email" : "emails"}
        </button>
      ) : q.length >= 2 ? (
        <>
          {!searching && !results.length ? <p className="px-1 text-[13px] text-black/55">No account email contains “{q}”.</p> : null}
          {results.map((result) => {
            const already = picked.has(result.id);
            return (
              <button key={result.id} type="button" onClick={() => add([result.email])} disabled={adding || already} className="flex w-full items-center gap-2.5 rounded-lg bg-white/60 p-2 text-left transition hover:bg-white disabled:opacity-50">
                <Avatar userId={result.id} size={28} />
                <span className="min-w-0 flex-1 truncate text-sm">{result.email}</span>
                {already ? <span className="text-xs text-black/45">Added</span> : null}
              </button>
            );
          })}
        </>
      ) : null}

      {notFound.length ? (
        <p className="rounded-md bg-amber-50 p-2 text-[13px] text-amber-800">
          No account for {notFound.join(", ")}. They need to sign up on Lovely first.
        </p>
      ) : null}
      {error ? <p role="alert" className="px-1 text-[13px] text-red-600">{error}</p> : null}
      {people.length ? <p className="px-1 text-[13px] font-semibold">{reachable} of {people.length} will get it</p> : null}
    </div>
  );
}
