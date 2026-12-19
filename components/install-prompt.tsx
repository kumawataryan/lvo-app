"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

// A homepage grid tile that offers to install the app. It shows nothing unless installing is possible.
export function InstallTile() {
  const t = useTranslations("install");
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);

    if (window.matchMedia("(display-mode: standalone)").matches) return;

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferred(event as InstallPromptEvent);
      setHidden(false);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    // iOS has no install prompt, so the tile explains the Share menu instead.
    if (/iPhone|iPad|iPod/.test(navigator.userAgent)) {
      setIosHint(true);
      setHidden(false);
    }
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    if (outcome === "accepted") setHidden(true);
  };

  if (hidden) return null;

  return (
    <div className="overflow-hidden rounded-[22px] bg-[#f2eee8]">
      <div className="flex aspect-square items-center justify-center">
        <img src="/icons/icon-192.png" alt="" className="h-20 w-20 rounded-2xl shadow-md" />
      </div>
      <div className="px-4 pb-4">
        {iosHint ? (
          <p className="text-center text-xs text-black/60">{t("iosHint")}</p>
        ) : (
          <button type="button" onClick={install} className="h-10 w-full rounded-xl bg-brand text-sm font-semibold text-white transition active:scale-[0.98]">{t("install")}</button>
        )}
      </div>
    </div>
  );
}
