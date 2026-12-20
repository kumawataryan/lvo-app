"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle, UserPlus } from "lucide-react";

import { Panel } from "@/components/admin/widgets";

/** Makes an account for someone from the dashboard, with or without our invitation email. */
export function AddUser() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [invite, setInvite] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [added, setAdded] = useState<{ email: string; invited: boolean } | null>(null);

  async function add(event: FormEvent) {
    event.preventDefault();
    setAdding(true);
    setError("");
    setAdded(null);
    try {
      const response = await fetch("/api/admin/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, invite }) });
      const result = (await response.json().catch(() => ({}))) as { error?: string; email?: string; invited?: boolean };
      if (!response.ok) throw new Error(result.error ?? "Could not create the account. Try again.");
      setAdded({ email: result.email ?? email.trim(), invited: result.invited === true });
      setEmail("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the account.");
    } finally {
      setAdding(false);
    }
  }

  return (
    <Panel title="Add a user" description="Makes a Lovely account for someone. With the invitation, they get an email with a link that signs them in. Without it, nothing is sent: they sign in with Google using this address, or set a password with “Forgot password”." className="mb-6">
      <form onSubmit={add} className="flex flex-wrap items-center gap-3">
        <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Their email" aria-label="Their email" className="h-12 min-w-0 flex-1 basis-64 rounded-lg bg-white px-4 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2" />
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" checked={invite} onChange={(event) => setInvite(event.target.checked)} className="h-4 w-4 accent-black" />
          Email them an invitation
        </label>
        <button type="submit" disabled={adding || !email.trim()} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-black px-5 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-40">
          {adding ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          Add user
        </button>
      </form>
      {error ? <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      {added ? (
        <p role="status" className="mt-3 rounded-lg bg-white p-3 text-sm">
          {added.invited ? `Invitation sent to ${added.email}. The account is theirs once they open the link.` : `Account made for ${added.email}. No email was sent, so tell them how to sign in.`}{" "}
          <Link href={`/admin/subscriptions/given?email=${encodeURIComponent(added.email)}`} className="font-semibold underline underline-offset-2">Give them free access</Link>
        </p>
      ) : null}
    </Panel>
  );
}
