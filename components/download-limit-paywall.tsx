"use client";

import { useEffect, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { Clock3, Gift, Lock, X } from "lucide-react";
import { useTranslations } from "next-intl";

import { CrownIcon } from "@/components/app-icons";
import { InvitePanel } from "@/components/invite-friend";
import { useSignedInHint, useUnderReviewHint } from "@/components/phone-hint";
import { PlanLimitSheet } from "@/components/plan-limit-sheet";
import { PlanOffer } from "@/components/plan-offer";
import { PrimaryButton, TextButton, Title } from "@/components/step-ui";
import { closeDownloadLimit, getPlanDay, setDownloadQuota, useDownloadLimitOpen, useDownloadQuota, type PaywallReason } from "@/lib/downloads/quota-client";
import { INVITE_BONUS } from "@/lib/invites/shared";
import { FREE_DAILY_DOWNLOADS } from "@/lib/downloads/quota-shared";

type Offer = { inIndia: boolean; kids: Array<{ id: string; name: string; avatar: string }> };

/** Hours and minutes until the next day's free downloads arrive ("5 hours 12 minutes"), or null when not known. */
function waitParts(iso: string | undefined) {
  if (!iso) return null;
  const minutes = Math.max(1, Math.ceil((Date.parse(iso) - Date.now()) / 60_000));
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 };
}

/**
 * The app's plan screen, as a sheet from the bottom on phones and a centred popup on desktop. It opens by itself
 * when a free account uses the last of today's free downloads (and when they try another free craft after), and
 * when they tap download on a paid craft. They can subscribe, or close it (and wait for tomorrow's free ones).
 */
export function DownloadLimitPaywall() {
  const reason = useDownloadLimitOpen();
  const underReview = useUnderReviewHint();
  // Someone who already has a plan is told when more arrive, not offered one.
  const day = getPlanDay();
  if (reason === "limit" && day) return <PlanLimitSheet day={day} onClose={closeDownloadLimit} />;
  if (reason && underReview) return <ReviewSheet reason={reason} />;
  return reason ? <LimitSheet reason={reason} /> : null;
}

/** For someone whose Instagram subscription we are still checking: where it stands, in place of the plans. */
function ReviewSheet({ reason }: { reason: PaywallReason }) {
  const router = useRouter();
  const t = useTranslations("subscription");
  const tCommon = useTranslations("common");
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") closeDownloadLimit(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="fixed inset-0 z-[2300] flex flex-col min-[1033px]:items-center min-[1033px]:justify-center min-[1033px]:p-6">
      <button type="button" aria-label={tCommon("close")} onClick={closeDownloadLimit} className="absolute inset-0 cursor-default bg-black/50 backdrop-blur-sm duration-200 animate-in fade-in" />
      <div role="dialog" aria-modal="true" aria-label={t("paywall.reviewTitle")} className="relative mt-auto w-full rounded-t-[28px] bg-white px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-6 duration-300 animate-in slide-in-from-bottom min-[1033px]:mt-0 min-[1033px]:max-w-[420px] min-[1033px]:rounded-[28px] min-[1033px]:px-7">
        <Title>{t("paywall.reviewTitle")}</Title>
        <p className="mt-2 text-[15px] leading-relaxed text-black/60">
          {reason === "limit" ? t("paywall.reviewBodyLimit") : t("paywall.reviewBody")}
        </p>
        <PrimaryButton onClick={() => { closeDownloadLimit(); router.push("/subscription/instagram"); }} className="mt-5">{t("paywall.viewStatus")}</PrimaryButton>
        <TextButton onClick={closeDownloadLimit}>{t("paywall.keepBrowsing")}</TextButton>
      </div>
    </div>
  );
}

function LimitSheet({ reason }: { reason: PaywallReason }) {
  const router = useRouter();
  const t = useTranslations("subscription");
  const tCommon = useTranslations("common");
  const quota = useDownloadQuota(true);
  const [offer, setOffer] = useState<Offer | null>(null);
  const limit = quota?.limit ?? FREE_DAILY_DOWNLOADS;
  const paid = reason !== "limit";
  // Extra downloads work on free crafts only, so inviting is offered when the limit is the problem, not on paid crafts.
  const signedIn = useSignedInHint();
  // INVITE FEATURE HIDDEN (see docs/invite-discount-plan.md): uncomment to bring it back.
  // const canInvite = signedIn && !paid;
  const canInvite = false;
  const [inviting, setInviting] = useState(false);
  const wait = waitParts(quota?.resetsAt);
  const limitBody = wait
    ? t("paywall.limitBodyIn", { limit, duration: [wait.hours ? t("paywall.hours", { count: wait.hours }) : "", wait.minutes ? t("paywall.minutes", { count: wait.minutes }) : ""].filter(Boolean).join(" ") })
    : t("paywall.limitBodyTomorrow", { limit });

  // For the admin's funnel: a signed-in person ran out of free downloads (kept the first time only).
  useEffect(() => {
    if (reason !== "limit" || !signedIn) return;
    void fetch("/api/milestones", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ milestone: "paywall_seen" }) }).catch(() => undefined);
  }, [reason, signedIn]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/downloads/quota?offer=1", { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => { setDownloadQuota(data.quota); setOffer({ inIndia: data.inIndia !== false, kids: Array.isArray(data.kids) ? data.kids : [] }); })
      .catch(() => { if (!controller.signal.aborted) setOffer({ inIndia: true, kids: [] }); });
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") closeDownloadLimit(); };
    window.addEventListener("keydown", onKey);
    return () => { controller.abort(); window.removeEventListener("keydown", onKey); };
  }, []);

  return (
    <div className="fixed inset-0 z-[2300] flex flex-col min-[1033px]:items-center min-[1033px]:justify-center min-[1033px]:p-6">
      <button type="button" aria-label={tCommon("close")} onClick={closeDownloadLimit} className="absolute inset-0 cursor-default bg-black/50 backdrop-blur-sm duration-200 animate-in fade-in" />
      {/* The plan screen's buttons (its last block) stay in view at the bottom of the popup on desktop too. */}
      <div role="dialog" aria-modal="true" aria-labelledby="download-limit-title" className="relative mt-auto flex max-h-[92dvh] w-full flex-col overflow-y-auto overscroll-contain rounded-t-[28px] bg-white px-5 pt-3 [&>section]:mt-4 min-[1033px]:[&>section]:mt-5 shadow-[0_-12px_40px_rgba(0,0,0,0.25)] duration-300 animate-in slide-in-from-bottom min-[1033px]:mt-0 min-[1033px]:max-h-[min(92vh,860px)] min-[1033px]:max-w-[460px] min-[1033px]:rounded-[28px] min-[1033px]:px-7 min-[1033px]:pt-6 min-[1033px]:zoom-in-95 min-[1033px]:slide-in-from-bottom-4 min-[1033px]:[&>section>div:last-child]:sticky min-[1033px]:[&>section>div:last-child]:mt-4 min-[1033px]:[&>section>div:last-child]:bg-white min-[1033px]:[&>section>div:last-child]:pb-6 min-[1033px]:[&>section>div:last-child]:pt-3">
        <span aria-hidden className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-black/15 min-[1033px]:hidden" />
        <div className="flex shrink-0 items-start gap-3 rounded-2xl bg-[#fff1e0] p-3.5 text-[#7c3d06]">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#b45309] text-white">{reason === "ticket" ? <CrownIcon className="h-4.5 w-4.5" /> : paid ? <Lock className="h-4 w-4" strokeWidth={2.4} /> : <Clock3 className="h-4.5 w-4.5" strokeWidth={2.2} />}</span>
          <p className="min-w-0 flex-1 text-[13px] leading-5">
            <span id="download-limit-title" className="block text-sm font-semibold text-[#5c2d04]">{reason === "ticket" ? t("paywall.ticketTitle") : reason === "set" ? t("paywall.setTitle") : paid ? t("paywall.paidTitle") : t("paywall.limitTitle", { limit })}</span>
            {reason === "ticket" ? t("paywall.ticketBody") : reason === "set" ? t("paywall.setBody") : paid ? t("paywall.paidBody", { limit }) : limitBody}
          </p>
          <button type="button" aria-label={tCommon("close")} onClick={closeDownloadLimit} className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#7c3d06] transition hover:bg-black/5 active:scale-90"><X className="h-4.5 w-4.5" /></button>
        </div>
        {paid && !signedIn ? (
          <p className="mt-3 shrink-0 text-center text-[13px] text-black/65">
            {t("paywall.alreadyHavePlan")}{" "}
            <button type="button" onClick={() => { const here = `${window.location.pathname}${window.location.search}`; closeDownloadLimit(); router.push(`/login?next=${encodeURIComponent(here)}`); }} className="-my-3 inline-flex h-11 items-center px-1 font-semibold text-brand">{tCommon("signIn")}</button>
          </p>
        ) : null}
        {canInvite ? (
          <button type="button" onClick={() => setInviting((value) => !value)} className="mt-2 flex min-h-12 shrink-0 items-center gap-3 rounded-2xl bg-[#f2f2f2] px-3.5 py-3 text-left text-sm font-semibold transition active:scale-[0.98]">
            <Gift className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">{inviting ? t("paywall.backToPlans") : t("paywall.inviteFriend", { count: INVITE_BONUS })}</span>
          </button>
        ) : null}
        {inviting ? <div className="shrink-0 pb-6 pt-5"><InvitePanel onClose={closeDownloadLimit} /></div> : offer ? (
          <PlanOffer
            kids={offer.kids}
            inIndia={offer.inIndia}
            // Paying lifts the limit: the page reloads its data so every download button opens up.
            onPaid={() => { setDownloadQuota(null); closeDownloadLimit(); router.refresh(); }}
            onSignedOut={(planId) => { closeDownloadLimit(); router.push(`/login?next=${encodeURIComponent(`/subscription?plan=${planId}`)}`); }}
            onSkip={closeDownloadLimit}
          />
        ) : <div aria-busy="true" className="h-[420px]" />}
      </div>
    </div>
  );
}
