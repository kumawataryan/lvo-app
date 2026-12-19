"use client";

import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";

import { customerPushEnabled, customerPushSupported, disableCustomerPush, turnOnNotifications } from "@/lib/push/customer-client";

/** The Notifications row on the profile: one switch for this device. Hidden where the browser can't do push. */
export function NotificationsSetting() {
  const t = useTranslations("notifications");
  const [state, setState] = useState<"unknown" | "unsupported" | "on" | "off">("unknown");
  const [busy, setBusy] = useState(false);

  // Asked after the page loads: the server can't know what this browser supports or allows.
  useEffect(() => {
    let alive = true;
    (async () => {
      const next = !customerPushSupported() ? "unsupported" : (await customerPushEnabled().catch(() => false)) ? "on" : "off";
      if (alive) setState(next);
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (state === "unsupported" || state === "unknown") return null;
  const on = state === "on";

  async function toggle() {
    setBusy(true);
    try {
      if (on) setState((await disableCustomerPush()) ? "off" : "on");
      else setState((await turnOnNotifications()) === "on" ? "on" : "off");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-2 flex w-full items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><Bell className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{t("title")}</span>
        <span className="mt-1 block text-xs text-black/55">{t("description")}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={t("title")}
        disabled={busy}
        onClick={toggle}
        className="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full bg-black/15 transition-colors aria-checked:bg-black disabled:opacity-50"
      >
        <span className={`inline-block size-5 rounded-full bg-white shadow-sm transition-transform ${on ? "translate-x-6" : "translate-x-1"}`} />
      </button>
    </div>
  );
}
