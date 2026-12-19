"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Send } from "lucide-react";

/** Sends whatever the daily run would send, right now. Safe to press twice: nothing is sent to anyone twice. */
export function RunNowButton({ due }: { due: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function run() {
    if (!window.confirm(`Send the ${due} due ${due === 1 ? "email" : "emails"} now instead of waiting for the daily run?`)) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/emails/automations", { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as { error?: string; sent?: number; failed?: number };
      if (!response.ok) throw new Error(data.error ?? "Couldn't send.");
      setMessage(`Sent ${data.sent}.${data.failed ? ` ${data.failed} didn't send.` : ""}`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Couldn't send.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      {message ? <span role="status" className="text-sm text-black/55">{message}</span> : null}
      <button type="button" onClick={run} disabled={busy || !due} className="inline-flex h-11 items-center gap-2 rounded-lg bg-black px-4 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-40">
        {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        {due ? `Send ${due} due now` : "Nothing due"}
      </button>
    </div>
  );
}
