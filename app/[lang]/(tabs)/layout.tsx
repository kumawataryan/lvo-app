import { localized } from "@/lib/content/server";
import { headers } from "next/headers";
import type { ReactNode } from "react";

import AppShell from "@/components/craft-app";
import { getSessionUser } from "@/lib/auth/session";
import { canUserAddTemplates, isTemplateAdmin } from "@/lib/auth/permissions";
import { getInstagramForPage } from "@/lib/instagram/server";
import { getFamilyOnboarding } from "@/lib/onboarding/server";
import { getAccess } from "@/lib/payments/repository";
import { isTrialOfferEligible } from "@/lib/trials/server";
import { nextHoliday } from "@/lib/holidays";
import { getCachedSets } from "@/lib/sets/server";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCachedCategories, getColorOnline, getFirstPage } from "@/lib/templates/cached";
import { getCraftMonth, getHomeHighlights, getSavedNotPrinted } from "@/lib/templates/highlights";
import { DEFAULT_TEMPLATE_CATEGORIES } from "@/lib/templates/types";

export default async function TabsLayout({ children }: { children: ReactNode }) {
  if (!isSupabaseConfigured()) {
    return <AppShell initialCategories={DEFAULT_TEMPLATE_CATEGORIES}>{children}</AppShell>;
  }

  const supabase = await createSupabaseAuthServerClient();
  // Everything below runs in parallel: public data is cached, user data is fetched concurrently.
  const userPromise = getSessionUser(supabase);
  // Access comes from a paid plan, an active free-month trial or Instagram access: checked together.
  const accessPromise = userPromise.then((user) => (user ? getAccess(supabase, user.id).catch(() => null) : null));
  const onboardingPromise = userPromise.then((user) => (user ? getFamilyOnboarding(supabase, user.id).catch(() => null) : undefined));
  const trialPromise = userPromise.then((user) => (user ? isTrialOfferEligible(user.id).catch(() => false) : false));
  const savedNotPrintedPromise = userPromise.then((user) => (user ? localized(getSavedNotPrinted(supabase, user.id)).catch(() => []) : []));
  const craftMonthPromise = userPromise.then((user) => (user ? getCraftMonth(supabase, user.id).catch(() => null) : null));
  // Shown in the profile and on home while an Instagram request is being checked.
  const instagramPromise = userPromise.then((user) => (user ? getInstagramForPage(user.id) : null));
  const headersPromise = headers();
  const [initialPage, initialCategories, sets, user, access, onboarding, trialOffer, headerStore, highlights, savedNotPrinted, craftMonth, instagram, colorOnline] = await Promise.all([
    localized(getFirstPage()).catch(() => null),
    localized(getCachedCategories()),
    // The home feed shows a few sets between the crafts. Sent with the page, so they don't pop in afterwards and push the cards down.
    localized(getCachedSets()).catch(() => []),
    userPromise,
    accessPromise,
    onboardingPromise,
    trialPromise,
    headersPromise,
    localized(getHomeHighlights()).catch(() => null),
    savedNotPrintedPromise,
    craftMonthPromise,
    instagramPromise,
    getColorOnline(),
  ]);
  const purchase = access?.purchase ?? null;
  const subscribed = access?.subscribed ?? false;
  // Rupees for India (and when the country is unknown); dollars elsewhere. Vercel sets this header on each request.
  const country = headerStore.get("x-vercel-ip-country");
  const currency: "INR" | "USD" = country && country !== "IN" ? "USD" : "INR";

  // Today in India, where most visitors are. The countdown corrects itself to the visitor's own day in the browser.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const holiday = nextHoliday(sets, today, currency === "INR");

  let parentName = "";
  let profileKids: Array<{ id: string; name: string; birthYear: number; avatar: string; gender: string | null }> = [];
  // An account without a profile yet (no role, no children) uses the app like any other: the profile is asked for later.
  if (user && onboarding) {
    parentName = onboarding.parentName;
    profileKids = onboarding.kids.map(({ id, name, birthYear, avatar, gender }) => ({ id, name, birthYear, avatar, gender }));
  }

  return (
    <AppShell
      initialPage={initialPage}
      initialCategories={initialCategories}
      // The holiday's set has a tile of its own.
      initialSets={sets.filter((set) => set.id !== holiday?.set.id).slice(0, 3)}
      holiday={holiday}
      highlights={highlights}
      colorOnline={colorOnline.everywhere}
      savedNotPrinted={savedNotPrinted}
      craftMonth={craftMonth}
      canAddTemplates={canUserAddTemplates(user)}
      isAdmin={isTemplateAdmin(user)}
      trialOffer={trialOffer}
      currency={currency}
      subscribed={subscribed}
      parentName={parentName}
      subscription={purchase ? {
        planId: purchase.plan_id,
        billingType: purchase.billing_type,
        status: purchase.status,
        gateway: purchase.gateway,
        amount: purchase.amount,
        currency: purchase.currency,
        currentPeriodEnd: purchase.current_period_end,
        cancelAtPeriodEnd: purchase.cancel_at_period_end,
      } : null}
      // A paid plan already covers everything, so the Instagram request no longer matters then.
      instagram={instagram && !purchase ? { status: instagram.status, username: instagram.ig_username } : null}
      profileKids={profileKids}
    >
      {children}
    </AppShell>
  );
}
