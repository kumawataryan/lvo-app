"use client";

import { useEffect, useState } from "react";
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
    <div className="flex min-h-[52px] items-center justify-between gap-6 py-3">
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{t("title")}</span>
        <span className="mt-0.5 block text-xs text-black/55">{t("description")}</span>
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
