"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle, Send } from "lucide-react";

/** Emails one payment's invoice to the customer (issuing it first if needed). Asks first, since it reaches a customer. */
export function SendInvoiceButton({ source, email, sentBefore }: { source: string; email: string | null; sentBefore: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");

  async function send() {
    if (!window.confirm(`${sentBefore ? "Send this invoice again" : "Email this invoice"} to ${email ?? "the customer"}?`)) return;
    setState("busy");
    setError("");
    try {
      const response = await fetch("/api/admin/invoices/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ source }) });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Couldn't send.");
      setState("sent");
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn't send.");
      setState("idle");
    }
  }

  return (
    <button
      type="button"
      onClick={send}
      disabled={state === "busy" || !email}
      title={error || (email ? (sentBefore ? "Send again" : "Email invoice") : "No email address")}
      aria-label={sentBefore ? "Send invoice again" : "Email invoice"}
      className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition active:scale-95 disabled:opacity-40 ${error ? "bg-red-100 text-red-700" : "bg-[#f2f2f2] text-black hover:bg-black/10"}`}
    >
      {state === "busy" ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : state === "sent" ? <Check className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}
      {error ? "Retry" : state === "sent" ? "Sent" : sentBefore ? "Resend" : "Send"}
    </button>
  );
}
