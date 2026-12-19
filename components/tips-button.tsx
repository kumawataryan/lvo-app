"use client";

import { useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "@/i18n/navigation";
import { Lightbulb } from "lucide-react";
import { useTranslations } from "next-intl";

// The tips themselves are loaded on the first tap: most visits never open them.
const TipsSheet = dynamic(() => import("@/components/tips-sheet").then((module) => module.TipsSheet), { ssr: false });

/** The pages where people look for crafts. Sign-in, setup, stories, games, forms and the admin pages stay clear. */
const SHOWN_ON = /^\/(?:$|(?:browse|search|categories|sets|saved|liked|collections|c|t|tags|profile)(?:\/|$))/;

// A dot marks the button until the tips have been opened once on this device.
const SEEN_KEY = "lovely:tips-seen";
let seen: boolean | null = null;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

function wasSeen() {
  if (seen === null) {
    // Without storage it could not be remembered, so the dot is left out.
    try { seen = window.localStorage.getItem(SEEN_KEY) !== null; } catch { seen = true; }
  }
  return seen;
}

function markSeen() {
  if (seen) return;
  seen = true;
  try { window.localStorage.setItem(SEEN_KEY, "1"); } catch { /* Remembered for this visit only. */ }
  listeners.forEach((listener) => listener());
}

/** Sits in the layout. Where it floats, and when it steps aside, is in app/globals.css (.tips-button). */
export function TipsButton() {
  const t = useTranslations("tips");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isSeen = useSyncExternalStore(subscribe, wasSeen, () => true);
  if (!SHOWN_ON.test(pathname)) return null;
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => { markSeen(); setOpen(true); }} data-craft={pathname.startsWith("/t/") ? "" : undefined} className="tips-button flex h-12 touch-manipulation items-center gap-1.5 rounded-full bg-black pl-3.5 pr-4 text-sm font-semibold text-white shadow-[0_10px_28px_-6px_rgba(0,0,0,0.45)]">
        <Lightbulb className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        {t("button")}
        {isSeen ? null : <span aria-hidden="true" className="absolute right-0.5 top-0.5 h-3 w-3 rounded-full bg-brand ring-2 ring-white" />}
      </button>
      {open ? <TipsSheet onClose={() => setOpen(false)} /> : null}
    </>
  );
}
