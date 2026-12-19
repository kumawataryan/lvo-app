"use client";

import { ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { LOCALE_COOKIE, LOCALE_NAMES, isLocale, localizeHref, locales } from "@/i18n/config";

/** Remembers the chosen language in a cookie and shows the same page in it. */
function chooseLanguage(next: string, current: string) {
  if (!isLocale(next) || next === current) return;
  // A year. next.config.ts reads it to bring plain links (emails, sign-in callbacks) back in this language.
  document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  // A full load: every text on the page, and the page's own language tag, changes.
  window.location.assign(localizeHref(`${window.location.pathname}${window.location.search}${window.location.hash}`, next));
}

/** The languages as a line of small text links ("English · Español"), for places with no room for a menu, like the sign-in card. */
export function LanguageLinks({ className = "text-xs text-black/55" }: { className?: string }) {
  const locale = useLocale();
  const t = useTranslations("common");
  return (
    <p className={className} role="group" aria-label={t("language")}>
      {locales.map((option, index) => (
        <span key={option}>
          {index > 0 ? <span aria-hidden="true"> · </span> : null}
          {option === locale
            ? <span lang={option} aria-current="true" className="font-semibold text-black/80">{LOCALE_NAMES[option]}</span>
            : <button type="button" lang={option} onClick={() => chooseLanguage(option, locale)} className="underline underline-offset-2">{LOCALE_NAMES[option]}</button>}
        </span>
      ))}
    </p>
  );
}

/** The language menu. Remembers the choice in a cookie and shows the same page in the chosen language. */
export function LanguageSwitcher({ className = "bg-[#f2f2f2]" }: { /** Its background. */ className?: string }) {
  const locale = useLocale();
  const t = useTranslations("common");
  const choose = (next: string) => chooseLanguage(next, locale);

  return (
    <span className={`relative inline-flex h-9 shrink-0 items-center rounded-lg text-sm font-semibold ${className}`}>
      <select aria-label={t("language")} value={locale} onChange={(event) => choose(event.target.value)} className="h-full cursor-pointer appearance-none rounded-lg bg-transparent pl-3 pr-8 outline-none focus-visible:ring-2 focus-visible:ring-brand">
        {locales.map((option) => <option key={option} value={option} lang={option}>{LOCALE_NAMES[option]}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 h-4 w-4 text-black/55" aria-hidden="true" />
    </span>
  );
}
