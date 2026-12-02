"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, LoaderCircle } from "lucide-react";

import { adminPushEnabled, adminPushSupported, disableAdminPush, enableAdminPush } from "@/lib/push/admin-client";

type State = "loading" | "unsupported" | "off" | "on" | "denied";

/** Lets an admin get a push on this device for new subscribers and Instagram requests. */
export function AdminNotifications() {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const check = async () => {
      if (!adminPushSupported()) return "unsupported" as const;
      if (Notification.permission === "denied") return "denied" as const;
      return (await adminPushEnabled().catch(() => false)) ? "on" as const : "off" as const;
    };
    void check().then((next) => { if (active) setState(next); });
    return () => { active = false; };
  }, []);

  const toggle = async () => {
    setBusy(true);
    setError("");
    if (state === "on") {
      if (await disableAdminPush()) setState("off");
      else setError("Couldn't turn notifications off. Try again.");
    } else {
      const result = await enableAdminPush();
      if (result === "on") setState("on");
      else if (result === "denied") setState("denied");
      else setError("Couldn't turn on notifications. Try again.");
    }
    setBusy(false);
  };

  if (state === "loading") return null;

  const text = {
    unsupported: "This browser can't show notifications. On iPhone, add Lovely.diy to your Home Screen first, then open it from there.",
    denied: "Notifications are blocked for this site. Allow them in your browser settings, then reload.",
    off: "Get a notification on this device when someone subscribes or sends an Instagram request.",
    on: "You'll get a notification on this device when someone subscribes or sends an Instagram request.",
  }[state];

  return (
    <div className="mt-5 flex items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white">
        {state === "on" ? <Bell className="h-5 w-5" fill="currentColor" /> : state === "off" ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5 text-black/40" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{state === "on" ? "Notifications on" : "Notifications"}</p>
        <p className="mt-0.5 text-xs leading-5 text-black/50">{error || text}</p>
      </div>
      {state === "on" || state === "off" ? (
        <button type="button" disabled={busy} onClick={() => void toggle()} className={`flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition active:scale-95 disabled:opacity-50 ${state === "on" ? "bg-white text-black" : "bg-black text-white"}`}>
          {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}{state === "on" ? "Turn off" : "Turn on"}
        </button>
      ) : null}
    </div>
  );
}
