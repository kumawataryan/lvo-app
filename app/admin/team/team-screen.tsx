"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Plus } from "lucide-react";

import { Avatar, Panel, shortDate } from "@/components/admin/widgets";

export type TeamRole = "admin" | "template_editor";
export type TeamMember = { id: string; email: string; role: TeamRole; lastSeen: string | null };

const ROLES: { value: TeamRole; label: string; detail: string }[] = [
  { value: "admin", label: "Admin", detail: "Everything: revenue, users, team, all templates and site settings." },
  { value: "template_editor", label: "Editor", detail: "Adds templates and edits their own, and manages categories." },
];

const inputClass = "h-12 w-full rounded-lg bg-[#f2f2f2] px-4 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2";

async function saveRole(body: { email?: string; userId?: string; role: TeamRole | null }) {
  const response = await fetch("/api/admin/team", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const result = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Error(result.error ?? "Could not save. Try again.");
}

/** Two-option switch in the app's segmented style. */
function RolePicker({ value, onChange, disabled }: { value: TeamRole; onChange: (role: TeamRole) => void; disabled?: boolean }) {
  return (
    <div className="inline-flex rounded-lg bg-[#f2f2f2] p-1" role="radiogroup" aria-label="Role">
      {ROLES.map((role) => (
        <button
          key={role.value}
          type="button"
          role="radio"
          aria-checked={value === role.value}
          disabled={disabled}
          onClick={() => onChange(role.value)}
          className="h-8 rounded-md px-3 text-[13px] font-semibold text-black/55 transition aria-checked:bg-white aria-checked:text-black aria-checked:shadow-sm disabled:opacity-50"
        >
          {role.label}
        </button>
      ))}
    </div>
  );
}

export function TeamScreen({ members, viewerId }: { members: TeamMember[]; viewerId: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TeamRole>("template_editor");
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function add(event: FormEvent) {
    event.preventDefault();
    setAdding(true);
    setError("");
    setNotice("");
    try {
      await saveRole({ email, role });
      setNotice(`${email.trim()} added as ${role === "admin" ? "an admin" : "an editor"}. They'll see the dashboard next time they sign in.`);
      setEmail("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not add them.");
    } finally {
      setAdding(false);
    }
  }

  async function change(member: TeamMember, next: TeamRole | null) {
    if (next === null && !window.confirm(`Remove ${member.email} from the team? They keep their Lovely account but lose dashboard access.`)) return;
    setBusyId(member.id);
    setError("");
    setNotice("");
    try {
      await saveRole({ userId: member.id, role: next });
      setNotice(next ? `${member.email} is now ${next === "admin" ? "an admin" : "an editor"}.` : `${member.email} removed from the team.`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Panel title="Members" description={`${members.length} ${members.length === 1 ? "person" : "people"}`}>
        <ul className="space-y-2">
          {members.map((member) => {
            const isYou = member.id === viewerId;
            const busy = busyId === member.id;
            return (
              <li key={member.id} className="flex flex-wrap items-center gap-3 rounded-lg bg-white p-3">
                <Avatar userId={member.id} size={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{member.email}{isYou ? <span className="font-normal text-black/45"> (you)</span> : null}</span>
                  <span className="block text-[13px] text-black/55">{member.lastSeen ? `Last signed in ${shortDate.format(new Date(member.lastSeen))}` : "Hasn't signed in yet"}</span>
                </span>
                <span className="flex items-center gap-2">
                  {busy ? <LoaderCircle className="h-4 w-4 animate-spin text-black/45" /> : null}
                  <RolePicker value={member.role} disabled={busy || isYou} onChange={(next) => next !== member.role && change(member, next)} />
                  {isYou ? null : (
                    <button type="button" disabled={busy} onClick={() => change(member, null)} className="h-10 rounded-lg px-3 text-[13px] font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50">
                      Remove
                    </button>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>

      <div className="space-y-4">
        <Panel title="Add someone">
          <form onSubmit={add} className="space-y-3">
            <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Email they sign in with" className={`${inputClass} bg-white`} />
            <div className="space-y-2">
              {ROLES.map((option) => (
                <label key={option.value} className={`flex cursor-pointer gap-3 rounded-lg p-3 transition ${role === option.value ? "bg-white ring-2 ring-black" : "bg-white/60"}`}>
                  <input type="radio" name="role" value={option.value} checked={role === option.value} onChange={() => setRole(option.value)} className="mt-0.5 accent-black" />
                  <span>
                    <span className="block text-sm font-semibold">{option.label}</span>
                    <span className="block text-[13px] text-black/55">{option.detail}</span>
                  </span>
                </label>
              ))}
            </div>
            <button type="submit" disabled={adding || !email.trim()} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-black text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-40">
              {adding ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add to team
            </button>
          </form>
        </Panel>
        {error ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
        {notice ? <p role="status" className="rounded-lg bg-[#f2f2f2] p-3 text-sm">{notice}</p> : null}
      </div>
    </div>
  );
}
