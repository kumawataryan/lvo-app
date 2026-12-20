"use client";

import { useLocale, useTranslations } from "next-intl";

import { localizeHref, type Locale } from "@/i18n/config";
import { countShare } from "@/lib/templates/counts-client";

/**
 * On a phone, Share opens the phone's own share sheet at once, the one people know from every other app. The function
 * returned says whether it did: where the browser has none (some in-app browsers on Android), it returns false and the
 * caller shows our own sheet instead (components/share-options.tsx). It must be called straight from the tap, or
 * browsers refuse it. Kept apart from that file, which is loaded only when our own sheet opens.
 */
export function useNativeShare(craft: { slug: string; name: string }) {
  const t = useTranslations("sharing");
  // In the sharer's language, so the friend lands on the same page they saw.
  const path = localizeHref(`/t/${craft.slug}`, useLocale() as Locale);
  const text = t("craftText", { name: craft.name });
  return () => {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") return false;
    // Closing the menu without choosing anything is not a share.
    void navigator.share({ title: craft.name, text, url: `${window.location.origin}${path}` }).then(() => countShare(craft.slug), () => undefined);
    return true;
  };
}
