"use client";

import { useRouter } from "@/i18n/navigation";
import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";

import { AuthShell } from "@/components/auth-shell";
import { PlanOffer } from "@/components/plan-offer";
import type { PlanId } from "@/lib/payments/plans";

type Kid = { id: string; name: string; avatar: string };

const noSubscribe = () => () => {};

/** What a payment page said on the way back here (?paypal=cancelled, ?stripe=error): the message to show is picked from it. */
function readReturnResult() {
  const params = new URLSearchParams(window.location.search);
  const result = params.get(params.has("stripe") ? "stripe" : "paypal");
  return result === "cancelled" || result === "pending" || result === "error" ? result : null;
}

/**
 * The plans on their own page, opened from the Subscribe button and from locked crafts. It is the same plan screen
 * onboarding shows (components/plan-offer), in the same frame as the sign-in pages.
 */
export function SubscriptionScreen({ initialPlan, inIndia = true, kids = [] }: { initialPlan?: PlanId; inIndia?: boolean; kids?: Kid[] } = {}) {
  const router = useRouter();
  const t = useTranslations("plans");
  const tCommon = useTranslations("common");
  const result = useSyncExternalStore(noSubscribe, readReturnResult, () => null);
  const notice = result === "cancelled" ? t("checkout.cancelled") : result === "pending" ? t("checkout.paypalPending") : result === "error" ? t("checkout.notConfirmed") : null;

  // Leaving without paying goes back to where they came from, or home when this page was opened directly.
  const leave = () => { if (window.history.length > 1) router.back(); else router.push("/"); };

  return (
    <AuthShell back={{ label: tCommon("back"), onClick: leave, phoneOnly: true }}>
      <PlanOffer
        kids={kids}
        inIndia={inIndia}
        initialPlan={initialPlan}
        notice={notice}
        onPaid={() => { router.push("/"); router.refresh(); }}
        // Signed-out people log in first, then come back here with the plan they picked.
        onSkip={leave}
        onSignedOut={(planId) => router.push(`/login?next=${encodeURIComponent(`/subscription?plan=${planId}`)}`)}
      />
    </AuthShell>
  );
}
