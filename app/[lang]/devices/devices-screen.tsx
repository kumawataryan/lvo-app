"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { browserHref } from "@/i18n/config";
import { useRouter } from "@/i18n/navigation";
import { LoaderCircle, Monitor, Smartphone } from "lucide-react";

import { AccountPage } from "@/components/account-page";
import { Notice } from "@/components/auth-shell";
import { loadSupabase } from "@/lib/supabase/lazy";

export type Device = { id: string; userAgent: string; lastActiveAt: string; current: boolean; hasSlot: boolean };

/** "Chrome on Windows" from a browser's user agent; the order matters, since most browsers also claim to be others. */
function describeDevice(userAgent: string) {
  const system = /iPhone|iPod/.test(userAgent) ? "iPhone" : /iPad/.test(userAgent) ? "iPad" : /Android/.test(userAgent) ? "Android" : /Windows/.test(userAgent) ? "Windows" : /Mac OS X|Macintosh/.test(userAgent) ? "Mac" : /CrOS/.test(userAgent) ? "Chromebook" : /Linux/.test(userAgent) ? "Linux" : null;
  const browser = /Edg(e|A|iOS)?\//.test(userAgent) ? "Edge" : /OPR\/|Opera/.test(userAgent) ? "Opera" : /SamsungBrowser/.test(userAgent) ? "Samsung Internet" : /Firefox|FxiOS/.test(userAgent) ? "Firefox" : /Chrome|CriOS/.test(userAgent) ? "Chrome" : /Safari/.test(userAgent) ? "Safari" : null;
  return { browser, system, phone: /iPhone|iPod|Android|Mobile/.test(userAgent) };
}

/** "Active now", "Active 2 hours ago" or a date, for when a device was last used. */
function lastActive(iso: string, t: ReturnType<typeof useTranslations<"devices">>, locale: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 5) return t("activeNow");
  if (minutes < 60) return t("activeMinutes", { count: minutes });
  if (minutes < 60 * 24) return t("activeHours", { count: Math.round(minutes / 60) });
  return t("activeOn", { date: new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short" }) });
}

export function DevicesScreen({ devices, next }: { devices: Device[]; next: string }) {
  const router = useRouter();
  const t = useTranslations("devices");
  const tCommon = useTranslations("common");
  const locale = useLocale();

  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const current = devices.find((device) => device.current);
  // This device is signed in but both of the account's slots are taken by other devices.
  const waiting = current ? !current.hasSlot : false;

  const signOutDevice = async (device: Device) => {
    if (busy) return;
    setBusy(device.id);
    setMessage(null);
    const supabase = await loadSupabase();
    const { error } = await supabase.rpc("sign_out_device", { p_session_id: device.id });
    if (error) {
      setBusy(null);
      setMessage(t("failed"));
      return;
    }
    if (waiting) {
      const { data: status } = await supabase.rpc("device_status");
      // A full page load, so everything starts fresh with this device now allowed in.
      if (status === "ok") return window.location.assign(browserHref(next));
    }
    router.refresh();
    setBusy(null);
  };

  const signOutHere = async () => {
    if (busy) return;
    setBusy("here");
    await (await loadSupabase()).auth.signOut({ scope: "local" });
    router.replace("/login");
    router.refresh();
  };

  const body = (
    <>
      {/* One grey block with a line between the devices, like the lists of the other profile pages. */}
      <ul className="divide-y divide-black/[0.07] rounded-2xl bg-[#f2f2f2] px-4">
        {devices.map((device) => {
          const { browser, system, phone } = describeDevice(device.userAgent);
          const name = browser && system ? t("browserOnSystem", { browser, system }) : browser ?? system ?? t("unknownDevice");
          const Icon = phone ? Smartphone : Monitor;
          return (
            <li key={device.id} className="flex min-h-[60px] items-center gap-3 py-3">
              <Icon className="h-5 w-5 shrink-0 text-black/55" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{name}</p>
                <p className="mt-0.5 text-xs text-black/55">{device.current ? t("thisDevice") : lastActive(device.lastActiveAt, t, locale)}</p>
              </div>
              {device.current ? null : (
                <button type="button" onClick={() => signOutDevice(device)} disabled={busy !== null} className={`flex h-9 min-w-[76px] shrink-0 items-center justify-center rounded-lg px-3 text-sm font-semibold transition active:scale-[.97] disabled:opacity-40 ${waiting ? "bg-black text-white enabled:hover:bg-neutral-800" : "bg-white text-black enabled:hover:bg-black enabled:hover:text-white"}`}>
                  {busy === device.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : tCommon("signOut")}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {message ? <Notice>{message}</Notice> : null}

      <button type="button" onClick={signOutHere} disabled={busy !== null} className="mt-3 h-10 w-full px-1 text-left text-sm font-semibold text-black/55 transition hover:text-black disabled:opacity-40">
        {waiting ? t("signOutHereInstead") : t("signOutHere")}
      </button>
    </>
  );

  // Over the limit, this device can do nothing else yet: the same page, with the reason as its title. Every other page
  // sends it back here until a slot is free, so its back button only helps someone who came from another site.
  if (waiting) return <AccountPage backLabel={tCommon("back")} backHref="/" phoneTitle title={t("waitingTitle")} intro={t("waitingSub")}>{body}</AccountPage>;
  return <AccountPage backLabel={tCommon("back")} backHref={next === "/" ? "/profile" : next} title={t("title")} intro={t("sub")}>{body}</AccountPage>;
}
