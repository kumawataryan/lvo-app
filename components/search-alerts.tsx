"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Bell, BellRing, LoaderCircle } from "lucide-react";

import { currentPushSubscription, disablePush, enablePush, pushSupported } from "@/lib/search/client";

type State = "loading" | "unsupported" | "off" | "on" | "denied" | "failed";

/** With a term: "notify me" for that search. Without one: the on/off setting in the profile. */
export function SearchAlerts({ term }: { term?: string }) {
  const t = useTranslations("search.alerts");
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const next: State = !pushSupported() ? "unsupported" : Notification.permission === "denied" ? "denied" : (await currentPushSubscription().catch(() => null)) ? "on" : "off";
      if (active) setState(next);
    })();
    return () => { active = false; };
  }, []);

  // iPhones only allow notifications once the site is added to the Home Screen, so nothing shows there before that.
  if (state === "loading" || state === "unsupported") return null;

  const run = async (action: () => Promise<State>) => {
    setBusy(true);
    setState(await action());
    setBusy(false);
  };
  const isOn = state === "on";
  if (isOn && term) return <p className="flex items-center gap-2 px-1 py-2 text-xs text-black/60"><BellRing className="h-4 w-4 shrink-0" />{t("onNote")}</p>;

  return (
    <button
      type="button"
      aria-pressed={isOn}
      disabled={busy || state === "denied"}
      onClick={() => run(async () => (isOn ? ((await disablePush()) ? "off" : "on") : enablePush(term)))}
      className="flex w-full items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 text-left transition active:scale-[0.99] disabled:opacity-60"
    >
      {busy ? <LoaderCircle className="h-5 w-5 shrink-0 animate-spin" /> : isOn ? <BellRing className="h-5 w-5 shrink-0" /> : <Bell className="h-5 w-5 shrink-0" />}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{term ? t("notifyAbout", { term }) : isOn ? t("settingOn") : t("settingOff")}</span>
        <span className="mt-0.5 block text-xs text-black/60">
          {state === "denied" ? t("blocked")
            : state === "failed" ? t("failed")
              : isOn ? t("turnOff")
                : t("explain")}
        </span>
      </span>
    </button>
  );
}
