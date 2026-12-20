"use client";

import { forgetSignUp, forgetSource, rememberSource, reportPendingPurchase, reportPendingSignUp } from "@/lib/analytics/client";
import { useEffect, useSyncExternalStore } from "react";
import { Link } from "@/i18n/navigation";
import Script from "next/script";
import { useTranslations } from "next-intl";

const GTM_ID = "GTM-MHBK24TX";
// The Google Analytics property inside that container. Needed here only to switch it off.
const GA_ID = "G-H3EKQ9B1B1";

// The visitor's answer, kept on this device. Nothing is loaded from Google until it is "accepted".
const CONSENT_KEY = "lovely:analytics-consent";
type Consent = "accepted" | "declined" | "unanswered";

let consent: Consent | null = null;
const listeners = new Set<() => void>();

function readConsent(): Consent {
  if (consent === null) {
    try {
      const saved = window.localStorage.getItem(CONSENT_KEY);
      consent = saved === "accepted" || saved === "declined" ? saved : "unanswered";
    } catch { consent = "unanswered"; }
  }
  return consent;
}

function subscribe(listener: () => void) {
  // An answer given in another tab counts here too.
  const onStorage = (event: StorageEvent) => {
    if (event.key !== CONSENT_KEY && event.key !== null) return;
    consent = null;
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}

function saveConsent(next: "accepted" | "declined") {
  consent = next;
  try { window.localStorage.setItem(CONSENT_KEY, next); } catch { /* Remembered for this visit only. */ }
  listeners.forEach((listener) => listener());
}

/** Removes the cookies Google Analytics set. They can sit on the domain or any parent of it, so each is tried. */
function clearAnalyticsCookies() {
  const names = document.cookie.split(";").map((cookie) => cookie.split("=")[0].trim()).filter((name) => /^_ga(?:_|$)/.test(name));
  const parts = window.location.hostname.split(".");
  const domains = ["", ...parts.map((_, index) => `; domain=${parts.slice(index).join(".")}`)];
  for (const name of names) {
    for (const domain of domains) document.cookie = `${name}=; path=/; max-age=0${domain}`;
  }
}

/** Sits in the layout: asks once, and loads Google Analytics (through Tag Manager) only after a yes. */
export function AnalyticsConsent() {
  const t = useTranslations("consent");
  // The server cannot know the answer, so the first HTML has neither the question nor the scripts.
  const answer = useSyncExternalStore(subscribe, readConsent, () => null);

  useEffect(() => {
    if (answer === null) return;
    // Google's own off switch. It also stops a tag that is already running, after someone changes their mind.
    (window as unknown as Record<string, boolean>)[`ga-disable-${GA_ID}`] = answer !== "accepted";
    if (answer === "declined") {
      clearAnalyticsCookies();
      forgetSource();
      forgetSignUp();
    }
    if (answer === "accepted") {
      rememberSource();
      reportPendingPurchase();
      reportPendingSignUp();
    }
  }, [answer]);

  if (answer === "accepted") {
    return (
      <>
        {/* Only visitor statistics are allowed, never advertising. The "gtm.js" event is what page view triggers listen for. */}
        <Script id="google-tag-manager-init">{`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
          gtag('js', new Date());
          dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
        `}</Script>
        <Script id="google-tag-manager" src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`} />
      </>
    );
  }

  if (answer !== "unanswered") return null;
  const button = "h-11 flex-1 touch-manipulation rounded-full text-sm font-semibold";
  return (
    <section aria-label={t("label")} className="cookie-banner rounded-3xl bg-white p-5 text-black shadow-[0_0_0_1px_rgba(0,0,0,0.06),0_18px_50px_-12px_rgba(0,0,0,0.45)]">
      <p className="text-base font-semibold">{t("title")}</p>
      <p className="mt-1 text-sm leading-6 text-black/70">
        {t.rich("body", { link: (chunks) => <Link prefetch={false} href="/privacy-policy" className="underline">{chunks}</Link> })}
      </p>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={() => saveConsent("declined")} className={`${button} bg-black text-white`}>{t("decline")}</button>
        <button type="button" onClick={() => saveConsent("accepted")} className={`${button} bg-black text-white`}>{t("accept")}</button>
      </div>
    </section>
  );
}

/** The current choice and a way to change it, for the Privacy Policy. */
export function AnalyticsChoice() {
  const t = useTranslations("consent");
  const answer = useSyncExternalStore(subscribe, readConsent, () => null);
  const accepted = answer === "accepted";
  return (
    <span role="status">
      {t.rich("status", { state: accepted ? "on" : "off", b: (chunks) => <span className="font-medium text-black">{chunks}</span> })}{" "}
      <button type="button" onClick={() => saveConsent(accepted ? "declined" : "accepted")} className="underline">{accepted ? t("turnOff") : t("turnOn")}</button>
    </span>
  );
}
