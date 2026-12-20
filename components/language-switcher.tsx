"use client";

import { useLocale, useTranslations } from "next-intl";

import { Flag } from "@/components/flag";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { LOCALE_COOKIE, LOCALE_NAMES, isLocale, localizeHref, locales, type Locale } from "@/i18n/config";

/** Remembers the chosen language in a cookie and shows the same page in it. */
function chooseLanguage(next: string, current: string) {
  if (!isLocale(next) || next === current) return;
  // A year. next.config.ts reads it to bring plain links (emails, sign-in callbacks) back in this language.
  document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  // A full load: every text on the page, and the page's own language tag, changes. It takes this page's place in the
  // history: left behind it, Back would ask for the old address, which sends them straight forward to this one again.
  window.location.replace(localizeHref(`${window.location.pathname}${window.location.search}${window.location.hash}`, next));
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

/** The list both menus open: every language with its flag and its own name. */
function LanguageOptions() {
  return (
    <SelectContent>
      {locales.map((option) => <SelectItem key={option} value={option} lang={option}><Flag locale={option} />{LOCALE_NAMES[option]}</SelectItem>)}
    </SelectContent>
  );
}

/** The language menu, with the flag and name of the language on screen. Remembers the choice in a cookie and shows the same page in the chosen language. */
export function LanguageSwitcher({ className = "bg-[#f2f2f2]" }: { /** Its background. */ className?: string }) {
  const locale = useLocale() as Locale;
  const t = useTranslations("common");
  return (
    <Select value={locale} onValueChange={(next) => chooseLanguage(String(next), locale)}>
      <SelectTrigger aria-label={t("language")} className={`h-9 shrink-0 ${className}`}><Flag locale={locale} />{LOCALE_NAMES[locale]}</SelectTrigger>
      <LanguageOptions />
    </Select>
  );
}

/** The language menu as a button for the top bar on wide screens: the flag of the language on screen and an arrow, the same height and shape as the buttons beside it. */
export function LanguageButton({ className = "" }: { className?: string }) {
  const locale = useLocale() as Locale;
  const t = useTranslations("common");
  return (
    <Select value={locale} onValueChange={(next) => chooseLanguage(String(next), locale)}>
      <SelectTrigger aria-label={`${t("language")}: ${LOCALE_NAMES[locale]}`} className={`h-14 shrink-0 gap-1.5 rounded-[18px] px-3 [&>svg:last-child]:size-3.5 ${className}`}><Flag locale={locale} className="h-4 w-6" /></SelectTrigger>
      <LanguageOptions />
    </Select>
  );
}

/** The language menu as a chip for the row of filters on phones, where there is no top bar: the flag and the name of the language on screen, the same size and shape as the chips beside it. */
export function LanguageChip({ className = "" }: { className?: string }) {
  const locale = useLocale() as Locale;
  const t = useTranslations("common");
  return (
    <Select value={locale} onValueChange={(next) => chooseLanguage(String(next), locale)}>
      <SelectTrigger aria-label={`${t("language")}: ${LOCALE_NAMES[locale]}`} className={`h-12 shrink-0 gap-1.5 rounded-2xl bg-[#f2f2f2] px-4 text-[15px] font-medium ${className}`}><Flag locale={locale} />{LOCALE_NAMES[locale]}</SelectTrigger>
      <LanguageOptions />
    </Select>
  );
}
