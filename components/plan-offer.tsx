"use client";

import { useState, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { useRouter } from "@/i18n/navigation";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";

import { BenefitGlyph } from "@/components/benefit-icons";
import { InstagramGlyph } from "@/components/instagram-glyph";
import { INSTAGRAM_HANDLE } from "@/lib/instagram/config";
import { CardPaymentMarks, IndianPaymentMarks } from "@/components/payment-marks";
import { PayPalGlyph } from "@/components/paypal-glyph";
import { KidAvatar } from "@/components/kid-avatar";
import { ErrorNote, PrimaryButton, Title } from "@/components/step-ui";
import { PLAN_DETAILS, PLAN_ORDER, RAZORPAY_PLAN_DETAILS, type Gateway, type PlanId } from "@/lib/payments/plans";
import { planBenefits, yearlyPerMonth, yearlySavingPercent } from "@/lib/payments/offer";
import { useCheckout } from "@/lib/payments/use-checkout";

const buzz = (ms = 6) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };
// A button for another way to pay: logo and name.
const OTHER_WAY = "flex h-14 w-full min-w-0 items-center justify-center gap-2 rounded-2xl bg-[#f2f2f2] px-3 text-[15px] max-[380px]:gap-1.5 max-[380px]:px-2 max-[380px]:text-sm font-semibold text-black transition hover:bg-[#e9e9e9] active:scale-[.99] disabled:opacity-50";


// "Maybe later": outlined, as tall as the main button.
const SECONDARY = "flex h-14 w-full items-center justify-center rounded-2xl text-[15px] font-semibold text-black ring-1 ring-inset ring-black/15 transition hover:bg-black/[0.03] active:scale-[.99] disabled:opacity-50";

// Phones and tablets: everything should fit the screen without scrolling, so short screens leave out the extras.
const NOT_ON_SHORT = "[@media(max-width:1032px)_and_(max-height:779px)]:hidden";

/**
 * The one plan screen of the app: onboarding shows it as a step, and /subscription shows it on its own page.
 * Made to be simple: choose a plan, tap one button. The button pays with Razorpay: UPI, cards and netbanking in
 * India, in rupees; cards everywhere else, in dollars. Other ways to pay sit right under it: PayPal outside India
 * (PayPal blocks payments between Indian accounts), and Instagram everywhere.
 */
export function PlanOffer({ kids = [], inIndia, initialPlan = "yearly", notice = null, onPaid, onSignedOut, onSkip, beforeLeaving }: {
  /** The family's children: their avatars and names personalise the title. */
  kids?: Array<{ id?: string; name: string; avatar: string }>;
  inIndia: boolean;
  initialPlan?: PlanId;
  /** A message to show at first, e.g. after coming back from a cancelled payment. */
  notice?: string | null;
  onPaid: () => void;
  onSignedOut: (planId: PlanId, gateway: Gateway) => void;
  /** Shows "Maybe later". Left out, there is nothing to skip to. */
  onSkip?: () => void;
  /** Runs before a way of paying that leaves this page (PayPal, Instagram). Resolving false stays here. */
  beforeLeaving?: () => Promise<boolean>;
}) {
  const router = useRouter();
  const t = useTranslations("plans");
  const tCommon = useTranslations("common");
  const [plan, setPlan] = useState<PlanId>(initialPlan);
  const checkout = useCheckout({ onPaid, onSignedOut });
  const kidNames = kids.map((kid) => kid.name.trim()).filter(Boolean);
  const [leaving, setLeaving] = useState(false);
  const busy = checkout.processing || leaving;
  // Rupees in India, US dollars everywhere else (Razorpay and PayPal charge the same dollar prices).
  const priceOf = (id: PlanId) => (inIndia ? RAZORPAY_PLAN_DETAILS[id].price : PLAN_DETAILS[id].price);
  // Razorpay opens over this page; PayPal and Instagram go somewhere else.
  const pay = async (way: Gateway | "instagram") => {
    if (way !== "razorpay" && beforeLeaving) {
      setLeaving(true);
      const ready = await beforeLeaving();
      setLeaving(false);
      if (!ready) { checkout.setError(tCommon("somethingWentWrong")); return; }
    }
    if (way === "instagram") router.push("/subscription/instagram");
    else void checkout.start(plan, way);
  };

  const saving = yearlySavingPercent(inIndia);
  // What each card shows: the price per month where there is one, and how it is billed.
  const cardOf = (id: PlanId) =>
    id === "monthly" ? { price: priceOf("monthly"), unit: t("offer.unitMonth"), billed: t("offer.billedMonthly") }
    : id === "yearly" ? { price: yearlyPerMonth(inIndia), unit: t("offer.unitMonth"), billed: t("offer.billedYearly", { price: priceOf("yearly") }) }
    : { price: priceOf("lifetime"), unit: t("offer.unitOnce"), billed: t("offer.billedOnce") };
  const error = checkout.error ?? notice;
  // Up to two names in the title: "Aarav & Mia".
  const shownNames = kidNames.length > 1 ? t("offer.twoNames", { first: kidNames[0], last: kidNames[1] }) : kidNames[0];
  const legalLinks = {
    terms: (chunks: ReactNode) => <Link prefetch={false} href="/terms-and-conditions" className="underline underline-offset-2">{chunks}</Link>,
    privacy: (chunks: ReactNode) => <Link prefetch={false} href="/privacy-policy" className="underline underline-offset-2">{chunks}</Link>,
  };

  return (
    <section className="flex flex-col max-[1032px]:flex-1">
      {kids.length ? <div className={`mb-3 flex -space-x-4 min-[1033px]:mb-0 ${NOT_ON_SHORT}`} aria-hidden>{kids.slice(0, 3).map((kid, index) => <span key={kid.id ?? index} className="rounded-full border-4 border-white bg-white"><KidAvatar avatar={kid.avatar} size={72} /></span>)}</div> : null}
      <div><Title>{kidNames.length ? t("offer.titleFor", { names: shownNames }) : t("offer.title")}</Title></div>
      {/* What a plan gives, each point with its icon. Smaller on phones. */}
      <ul className="mt-3 space-y-2 [@media(max-width:1032px)_and_(max-height:799px)]:mt-2 [@media(max-width:1032px)_and_(max-height:799px)]:space-y-1.5 min-[1033px]:mt-5 min-[1033px]:space-y-2.5 [@media(min-width:1033px)_and_(max-height:759px)]:mt-3 [@media(min-width:1033px)_and_(max-height:759px)]:space-y-1.5">
        {planBenefits(priceOf("monthly")).map((benefit) => (
          <li key={benefit.icon} className="flex items-start gap-3 text-sm font-medium leading-5 text-black min-[1033px]:gap-3.5 min-[1033px]:text-base min-[1033px]:leading-6">
            {/* Lined up with the first line of text, since the longer points wrap. */}
            <BenefitGlyph icon={benefit.icon} className="-mt-1 h-7 w-7 rounded-[9px] min-[1033px]:h-8 min-[1033px]:w-8 min-[1033px]:rounded-[10px]" glyphClassName="h-4 w-4 min-[1033px]:h-[18px] min-[1033px]:w-[18px]" />
            {t(`benefits.${benefit.icon}`, { price: priceOf("monthly") })}
          </li>
        ))}
      </ul>

      {/* The plans: the only choice on the screen. */}
      <div className={`grid grid-cols-3 mt-4 min-[1033px]:mt-6 [@media(max-width:1032px)_and_(max-height:799px)]:mt-3 [@media(min-width:1033px)_and_(max-height:759px)]:mt-3 gap-2 min-[1033px]:gap-2.5`} role="radiogroup" aria-label={t("offer.planGroup")}>
        {PLAN_ORDER.map((id) => {
          const selected = plan === id;
          return (
            <button key={id} type="button" role="radio" aria-checked={selected} onClick={() => { buzz(); setPlan(id); checkout.setError(null); }} className={`relative flex min-h-[104px] [@media(max-width:1032px)_and_(max-height:799px)]:min-h-[96px] w-full min-w-0 flex-col items-start justify-center rounded-2xl px-3 py-3 text-left [@media(max-width:1032px)_and_(max-height:799px)]:py-2 min-[1033px]:px-4 transition active:scale-[.99] min-[1033px]:min-h-[108px] [@media(min-width:1033px)_and_(max-height:759px)]:min-h-[88px] min-[1033px]:rounded-[20px] min-[1033px]:py-3.5 ${selected ? "bg-black text-white min-[1033px]:shadow-[0_12px_28px_-12px_rgba(0,0,0,.6)]" : "bg-[#f2f2f2] text-black hover:bg-[#e9e9e9] min-[1033px]:bg-[#f6f6f6] min-[1033px]:ring-1 min-[1033px]:ring-inset min-[1033px]:ring-black/[0.06]"}`}>
              {id === "yearly" && saving > 0 ? <span className="absolute -top-2.5 right-2 whitespace-nowrap rounded-full bg-[#ffd23f] px-2 py-0.5 text-[11px] font-bold text-black min-[1033px]:right-3 min-[1033px]:px-2.5">{t("saveBadge", { percent: saving })}</span> : null}
              {/* A tick when chosen, so it does not depend on colour alone. */}
              <span aria-hidden className={`mb-2 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 min-[1033px]:mb-1.5 ${selected ? "border-white bg-white text-black" : "border-black/25"}`}>{selected ? <Check className="h-3 w-3 duration-150 animate-in zoom-in-50" strokeWidth={4} /> : null}</span>
              <span className="block text-[13px] font-semibold leading-tight min-[1033px]:text-[15px]">{t(`names.${id}`)}</span>
              <span className="mt-1 flex items-baseline gap-0.5 whitespace-nowrap">
                <span className="text-base font-bold leading-tight tracking-tight max-[380px]:text-[15px] min-[1033px]:text-[22px]">{cardOf(id).price}</span>
                <span className={`text-[11px] font-medium min-[1033px]:text-[13px] ${selected ? "text-white/80" : "text-black/55"}`}>{cardOf(id).unit}</span>
              </span>
              <span className={`mt-0.5 block text-[11px] leading-tight min-[1033px]:text-[13px] ${selected ? "text-white/80" : "text-black/55"}`}>{cardOf(id).billed}</span>
            </button>
          );
        })}
      </div>
      {error ? <ErrorNote>{error}</ErrorNote> : null}

      {/* The usual way to pay first; the other ways sit right under it. */}
      <div className="mt-4 min-[1033px]:mt-6 [@media(max-width:1032px)_and_(max-height:799px)]:mt-3 [@media(min-width:1033px)_and_(max-height:759px)]:mt-3">
        {/* The main button is always Razorpay: rupees in India, US dollars by card everywhere else. */}
        <PrimaryButton loading={busy} onClick={() => void pay("razorpay")}>
          {t("offer.cta", { plan, price: priceOf(plan) })}
        </PrimaryButton>
        {/* What the main button takes, shown by its marks. */}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-[13px] text-black/55">
          {inIndia ? <><IndianPaymentMarks /><span>{t("offer.netbanking")}</span></> : <><CardPaymentMarks /><span>{t("offer.otherCards")}</span></>}
        </div>
        {/* No PayPal in India: PayPal blocks payments between Indian accounts, so it always fails there. */}
        {/* One per row, so the Instagram label is never cut short on phones. */}
        <div className="mt-2 grid grid-cols-1 gap-2">
          {inIndia ? null : (
            <button type="button" disabled={busy} onClick={() => void pay("paypal")} className={OTHER_WAY}>
              <PayPalGlyph className="h-5 w-5 shrink-0" />
              <span className="min-w-0 truncate">PayPal</span>
            </button>
          )}
          <button type="button" disabled={busy} onClick={() => void pay("instagram")} className={OTHER_WAY}>
            <InstagramGlyph className="h-5 w-5 shrink-0" />
            {/* "Or," says it is another way to get the same plan. The exact account, so nobody searches Instagram for "Lovely" and finds nothing. */}
            <span className="min-w-0 text-balance text-[13px] leading-tight min-[430px]:text-[15px]">{t("offer.instagram", { handle: INSTAGRAM_HANDLE })}</span>
          </button>
        </div>
        {onSkip ? <button type="button" disabled={busy} onClick={onSkip} className={`mt-2 ${SECONDARY}`}>{t("offer.maybeLater")}</button> : null}
        <Link prefetch={false} href="/contact" className="mx-auto mt-1.5 flex w-fit items-center gap-1 py-0.5 text-[13px] [@media(max-width:1032px)_and_(max-height:799px)]:mt-1 [@media(max-width:1032px)_and_(max-height:799px)]:py-0 [@media(min-width:1033px)_and_(max-height:759px)]:mt-1 [@media(min-width:1033px)_and_(max-height:759px)]:py-0 font-semibold text-black/70 underline-offset-2 transition hover:text-black hover:underline">{t("offer.needHelp")}</Link>
        <p className="mx-auto mt-1 max-w-sm text-center text-[11px] leading-snug text-black/45">
          {t.rich(plan === "lifetime" ? "offer.legalOnce" : "offer.legalRenews", legalLinks)}
        </p>
      </div>
    </section>
  );
}
