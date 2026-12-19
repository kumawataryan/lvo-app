"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { AlertTriangle, Check, Languages, LoaderCircle, X } from "lucide-react";

import { LOCALE_NAMES } from "@/i18n/config";
import { dismissSyncStatus, getSyncStatus, subscribeSyncStatus } from "@/lib/content/browser-translator";
import { CONTENT_LOCALES } from "@/lib/content/translatable";

const LANGUAGES = new Intl.ListFormat("en", { type: "conjunction" }).format(CONTENT_LOCALES.map((locale) => LOCALE_NAMES[locale]));
const texts = (count: number) => `${count} text${count === 1 ? "" : "s"}`;

const WHY = {
  browser: "This browser can't translate by itself. Open Translations in Chrome on a computer.",
  download: "Chrome has to download a language first, which needs one click.",
  failed: "Some could not be translated.",
};

/**
 * Says what happened to translations after a save in the admin: translating, translated, or waiting for someone.
 * It sits in the corner of every admin page, so it is still there after the form has moved on to the list.
 */
export function TranslationNotice() {
  const status = useSyncExternalStore(subscribeSyncStatus, getSyncStatus, () => null);
  const quiet = status?.phase === "done" && !status.review;

  // Good news goes away by itself. Anything that needs someone stays until it is closed.
  useEffect(() => {
    if (!quiet) return;
    const timer = window.setTimeout(dismissSyncStatus, 8000);
    return () => window.clearTimeout(timer);
  }, [quiet, status]);

  if (!status) return null;
  const review = status.phase === "working" ? 0 : status.review;
  return (
    <div role="status" className="fixed bottom-4 right-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] items-start gap-3 rounded-2xl border border-black/10 bg-white p-4 text-sm text-black shadow-lg">
      <span className="mt-0.5 shrink-0">
        {status.phase === "working" ? <LoaderCircle className="h-5 w-5 animate-spin text-black/60" /> : status.phase === "todo" ? <AlertTriangle className="h-5 w-5 text-amber-600" /> : review ? <Languages className="h-5 w-5 text-amber-600" /> : <Check className="h-5 w-5 text-emerald-600" />}
      </span>
      <div className="min-w-0 flex-1">
        {status.phase === "working" ? (
          <>
            <p className="font-semibold">Translating into {LANGUAGES}</p>
            <p className="mt-0.5 text-black/60">{status.done} of {status.total}. You can keep working.</p>
          </>
        ) : status.phase === "todo" ? (
          <>
            <p className="font-semibold">{texts(status.pending)} still in English</p>
            <p className="mt-0.5 text-black/60">{WHY[status.reason]} Visitors see the English until then.</p>
          </>
        ) : (
          <p className="font-semibold">{status.translated ? `Translated ${texts(status.translated)} into ${LANGUAGES}` : "Translations are up to date"}</p>
        )}
        {review ? <p className="mt-1 text-black/60">{review} translation{review === 1 ? "" : "s"} you corrected by hand may no longer fit: the English changed.</p> : null}
        {status.phase === "todo" || review ? (
          <Link href="/admin/translations" onClick={dismissSyncStatus} className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg bg-black px-3 text-xs font-semibold text-white transition active:scale-95">
            <Languages className="h-3.5 w-3.5" />{status.phase === "todo" ? "Translate now" : "Check them"}
          </Link>
        ) : null}
      </div>
      {status.phase === "working" ? null : (
        <button type="button" aria-label="Close" onClick={dismissSyncStatus} className="-mr-1 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-black/55 transition hover:bg-[#f2f2f2] hover:text-black">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
