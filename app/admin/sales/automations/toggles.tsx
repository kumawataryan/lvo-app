"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Switch } from "@/components/admin/email-fields";

/**
 * The on/off switch on each automatic email row. Flips at once, then saves; flips back with a message if saving fails.
 * Built-in emails save by key, the team's own by id.
 */
export function AutomationToggle({ enabled, builtInKey, automationId, name }: { enabled: boolean; builtInKey?: string; automationId?: string; name: string }) {
  const router = useRouter();
  const [on, setOn] = useState(enabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function change(next: boolean) {
    setOn(next);
    setBusy(true);
    setError("");
    try {
      const response = builtInKey
        ? await fetch("/api/admin/emails/automations/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: builtInKey, enabled: next }) })
        : await fetch(`/api/admin/emails/automations/custom/${automationId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: next }) });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Couldn't save.");
      router.refresh();
    } catch (caught) {
      setOn(!next);
      setError(caught instanceof Error ? caught.message : "Couldn't save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="flex items-center justify-end gap-2">
      {error ? <span role="alert" className="max-w-56 text-right text-xs text-red-600">{error}</span> : null}
      <span className="w-6 text-right text-xs font-semibold text-black/55">{on ? "On" : "Off"}</span>
      <Switch checked={on} onChange={change} disabled={busy} label={`${name}: ${on ? "on" : "off"}`} />
    </span>
  );
}
