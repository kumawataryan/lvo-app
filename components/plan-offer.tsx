"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Lock } from "lucide-react";

import { craftImage } from "@/components/craft-wall";
import { InstagramGlyph } from "@/components/instagram-glyph";
import { KidAvatar } from "@/components/kid-avatar";
import { PayPalGlyph } from "@/components/paypal-glyph";
import { ErrorNote, PrimaryButton, Title } from "@/components/step-ui";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { INSTAGRAM_HANDLE } from "@/lib/instagram/config";
import { PLAN_DETAILS, PLAN_ORDER, RAZORPAY_PLAN_DETAILS, type Gateway, type PlanId } from "@/lib/payments/plans";
import { useCheckout } from "@/lib/payments/use-checkout";
import { fetchTemplatePage } from "@/lib/templates/client";
import { templateQueryString } from "@/lib/templates/page-query";
import type { PublishedTemplate } from "@/lib/templates/types";

const PLAN_BENEFITS = ["Every premium template", "Print-ready, instant downloads", "New designs every day"];

const joinNames = (names: string[]) => (names.length <= 1 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} & ${names.at(-1)}`);
const buzz = (ms = 6) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

// The other way to pay: a small grey button, 44px tall.
const OTHER_WAY = "inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#f2f2f2] px-3.5 text-[15px] font-semibold text-black hover:bg-[#e9e9e9] transition disabled:opacity-50";

const QUIET_BUTTON = "h-12 w-full rounded-2xl bg-[#f2f2f2] text-[15px] font-semibold text-black transition hover:bg-[#e9e9e9] active:scale-[.98] disabled:opacity-50";
const INSTAGRAM_BUTTON = "flex h-12 w-full items-center justify-center gap-2 text-[15px] font-semibold rounded-2xl bg-[linear-gradient(80deg,#5b51d8_0%,#833ab4_22%,#c13584_48%,#e1306c_70%,#f56040_90%,#fcaf45_108%)] px-4 text-white transition hover:brightness-95 active:scale-[0.98] disabled:opacity-50";
// What happens on /subscription/instagram, in short.
const INSTAGRAM_STEPS = [
  { title: "Subscribe on Instagram", text: "Instagram shows the price and bills you monthly. Cancel there any time." },
  { title: "Send us your code", text: "DM us the short code we give you." },
  { title: "We unlock your account", text: "Usually a few hours. We email you." },
];

// Phones and tablets: everything should fit the screen without scrolling, so short screens leave out the extras.
const NOT_ON_SHORT = "[@media(max-width:1032px)_and_(max-height:779px)]:hidden";
const NOT_ON_TINY = "[@media(max-width:1032px)_and_(max-height:619px)]:hidden";

/**
 * The one plan screen of the app: onboarding shows it as a step, and /subscription shows it on its own page.
 * Choosing a plan pays right here: UPI and cards (Razorpay) in India, PayPal elsewhere, with the other ways to
 * pay one tap away underneath.
 */
export function PlanOffer({ kids = [], picks, inIndia, initialPlan = "monthly", notice = null, onPaid, onSignedOut, onSkip, beforeLeaving }: {
  /** The family's children: their avatars and names personalise the title. */
  kids?: Array<{ id?: string; name: string; avatar: string }>;
  /** Crafts to show as locked thumbnails. Left out, the most popular ones are loaded. */
  picks?: PublishedTemplate[];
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
  const [plan, setPlan] = useState<PlanId>(initialPlan);
  const checkout = useCheckout({ onPaid, onSignedOut });
  const kidNames = kids.map((kid) => kid.name.trim()).filter(Boolean);
  const [leaving, setLeaving] = useState(false);
  const [instagramOpen, setInstagramOpen] = useState(false);
  const busy = checkout.processing || leaving;
  // Razorpay opens over this page; PayPal and Instagram go somewhere else.
  const pay = async (gateway: Gateway | "instagram") => {
    if (gateway !== "razorpay" && beforeLeaving) {
      setLeaving(true);
      const ready = await beforeLeaving();
      setLeaving(false);
      if (!ready) { checkout.setError("Something went wrong. Please try again."); return; }
    }
    if (gateway === "instagram") router.push("/subscription/instagram");
    else void checkout.start(plan, gateway);
  };

  const [loadedPicks, setLoadedPicks] = useState<PublishedTemplate[]>([]);
  const needsPicks = picks === undefined;
  // Hold the row's space while the picks load, so the card doesn't jump when they arrive.
  const [picksSettled, setPicksSettled] = useState(false);
  useEffect(() => {
    if (!needsPicks) return;
    const controller = new AbortController();
    fetchTemplatePage(templateQueryString({ sort: "popular" }), 0, controller.signal).then((page) => { setLoadedPicks(page.data.filter(craftImage).slice(0, 4)); setPicksSettled(true); }).catch(() => { if (!controller.signal.aborted) setPicksSettled(true); });
    return () => controller.abort();
  }, [needsPicks]);
  const shown = picks ?? loadedPicks;
  const error = checkout.error ?? notice;
  const monthly = inIndia ? `₹${Math.round(RAZORPAY_PLAN_DETAILS.yearly.amount / 100 / 12)}` : `$${(PLAN_DETAILS.yearly.usdAmount / 12).toFixed(2)}`;
  const saving = inIndia ? `₹${(RAZORPAY_PLAN_DETAILS.monthly.amount * 12 - RAZORPAY_PLAN_DETAILS.yearly.amount) / 100}` : `$${(PLAN_DETAILS.monthly.usdAmount * 12 - PLAN_DETAILS.yearly.usdAmount).toFixed(0)}`;
  const noteOf = (id: PlanId) => (id === "yearly" ? `${monthly}/month · save ${saving} a year` : id === "monthly" ? "Billed monthly · cancel any time" : "Pay once, use forever");

  return (
    <section className="flex flex-1 flex-col min-[1033px]:pt-6">
      {kids.length ? <div className={`mb-3 flex -space-x-4 min-[1033px]:mb-0 ${NOT_ON_SHORT}`} aria-hidden>{kids.slice(0, 3).map((kid, index) => <span key={kid.id ?? index} className="rounded-full border-4 border-white bg-white"><KidAvatar avatar={kid.avatar} size={72} /></span>)}</div> : null}
      <div className="min-[1033px]:mt-4"><Title eyebrow="Made for parents & teachers">{kidNames.length ? `Unlock every craft for ${joinNames(kidNames.slice(0, 2))}` : "Unlock every craft"}</Title></div>
      {/* Phones and tablets get one line instead of the list, and fewer, plainer choices under the plans. */}
      <p className="mt-1 text-[15px] leading-snug text-black/65 min-[1033px]:hidden">Print any craft in one tap. New ones every day.</p>
      {shown.length ? <div className={`mt-4 grid grid-cols-4 gap-2 min-[1033px]:mt-6 ${NOT_ON_TINY}`} aria-hidden>{shown.map((craft) => <span key={craft.id} className="relative block aspect-square overflow-hidden rounded-xl bg-[#f2f2f2]"><Image src={craftImage(craft)!} alt="" fill sizes="22vw" className="object-cover" /><span className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white"><Lock className="h-2.5 w-2.5" /></span></span>)}</div> : needsPicks && !picksSettled ? <div className={`mt-4 grid grid-cols-4 gap-2 min-[1033px]:mt-6 ${NOT_ON_TINY}`} aria-hidden>{[0, 1, 2, 3].map((slot) => <span key={slot} className="block aspect-square rounded-xl bg-[#f2f2f2]" />)}</div> : null}
      <ul className="mt-5 hidden space-y-2.5 min-[1033px]:block">{PLAN_BENEFITS.map((benefit) => <li key={benefit} className="flex items-center gap-3 text-sm font-medium text-black/70"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-black text-white"><Check className="h-3 w-3" strokeWidth={3} /></span>{benefit}</li>)}</ul>

      {/* Phones and tablets: the plans side by side, so all three are in view at once. Computers: one under the other. */}
      <div className="mt-6 grid grid-cols-3 gap-2 min-[1033px]:mt-7 min-[1033px]:grid-cols-1 min-[1033px]:gap-3" role="radiogroup" aria-label="Plan">
        {PLAN_ORDER.map((id) => {
          const selected = plan === id;
          const details = PLAN_DETAILS[id];
          const price = inIndia ? RAZORPAY_PLAN_DETAILS[id].price : details.price;
          return (
            <button key={id} type="button" role="radio" aria-checked={selected} onClick={() => { buzz(); setPlan(id); checkout.setError(null); }} className={`relative flex min-h-28 w-full min-w-0 flex-col items-center justify-center rounded-2xl px-1 py-3 text-center transition active:scale-[.99] min-[1033px]:min-h-[76px] min-[1033px]:flex-row min-[1033px]:justify-start min-[1033px]:gap-3 min-[1033px]:px-4 min-[1033px]:text-left ${selected ? "bg-black text-white" : "bg-[#f2f2f2] text-black hover:bg-[#e9e9e9]"}`}>
              {id === "yearly" ? <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#ffd23f] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-black min-[1033px]:left-auto min-[1033px]:right-4 min-[1033px]:translate-x-0 min-[1033px]:px-2.5">Best value</span> : null}
              {/* A tick when chosen, so it does not depend on colour alone. */}
              <span aria-hidden className={`mb-2 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 min-[1033px]:mb-0 ${selected ? "border-white bg-white text-black" : "border-black/25"}`}>{selected ? <Check className="h-3 w-3 duration-150 animate-in zoom-in-50" strokeWidth={4} /> : null}</span>
              <span className="min-w-0 min-[1033px]:flex-1"><span className="block text-[13px] font-semibold leading-tight min-[1033px]:text-[15px]">{details.name}</span><span className={`mt-0.5 hidden text-xs min-[1033px]:block ${selected ? "text-white/90" : "text-black/60"}`}>{noteOf(id)}</span></span>
              <span className="min-[1033px]:text-right"><span className="mt-0.5 block text-lg font-bold leading-tight tracking-tight min-[1033px]:mt-0">{price}</span><span className={`block text-xs ${selected ? "text-white/90" : "text-black/60"}`}>{details.period}</span></span>
            </button>
          );
        })}
      </div>
      {/* In the row there is only room for the price, so the rest about the chosen plan is here. */}
      <p aria-live="polite" className="mt-2.5 text-center text-[13px] font-medium text-black/65 min-[1033px]:hidden">{noteOf(plan)}</p>
      <p className="mt-4 hidden px-1 text-center text-xs leading-relaxed text-black/55 min-[1033px]:block">Free crafts stay free. Upgrade whenever you like.</p>
      {error ? <ErrorNote>{error}</ErrorNote> : null}

      {/* Not fixed to the bottom of the screen: it is tall, and would cover the plans. */}
      <div className="mt-4 min-[1033px]:mt-10">
        <PrimaryButton loading={busy} onClick={() => void pay(inIndia ? "razorpay" : "paypal")}><span className="min-[1033px]:hidden">Get {PLAN_DETAILS[plan].name} for {inIndia ? RAZORPAY_PLAN_DETAILS[plan].price : PLAN_DETAILS[plan].price}</span><span className="hidden min-[1033px]:inline">Continue with {PLAN_DETAILS[plan].name}</span> <ArrowRight className="h-4 w-4" /></PrimaryButton>
        {/* Sets the main button apart from the other ways below it. */}
        <div className="my-2.5 flex items-center gap-3 text-[13px] font-medium leading-5 text-black/55 before:h-px before:flex-1 before:bg-black/10 after:h-px after:flex-1 after:bg-black/10 min-[1033px]:my-4">or</div>
        {/* Subscribing through Instagram stands out in Instagram's own colours. The label is in the middle, where they are dark enough for white text. */}
        {/* It is a subscription of its own, not a way to pay for the plan chosen above, so it first opens a sheet with how it works. */}
        <button type="button" disabled={busy} aria-haspopup="dialog" onClick={() => setInstagramOpen(true)} className={INSTAGRAM_BUTTON}>
          <InstagramGlyph className="h-5 w-5 shrink-0" />Unlock with Instagram
        </button>
        <Drawer open={instagramOpen} onOpenChange={setInstagramOpen}>
          <DrawerContent overPopup>
            <DrawerTitle className="text-xl font-semibold tracking-tight">Unlock with Instagram</DrawerTitle>
            <DrawerDescription className="mt-1.5 text-sm leading-5 text-black/60">Subscribe to <span className="font-semibold text-black">@{INSTAGRAM_HANDLE}</span> on Instagram and every craft here is unlocked too. No other plan needed.</DrawerDescription>
            <ol className="mt-4 space-y-3">
              {INSTAGRAM_STEPS.map(({ title, text }, index) => (
                <li key={title} className="flex gap-3">
                  <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black text-xs font-semibold text-white">{index + 1}</span>
                  <span className="min-w-0"><span className="block text-[15px] font-semibold leading-7">{title}</span><span className="block text-[13px] leading-5 text-black/60">{text}</span></span>
                </li>
              ))}
            </ol>
            {/* Always in view, also where the steps are taller than the sheet. */}
            <div className="sticky -bottom-6 -mx-5 -mb-6 bg-white px-5 pb-3 pt-4 md:-mx-6 md:px-6">
            <button type="button" disabled={busy} onClick={() => { setInstagramOpen(false); void pay("instagram"); }} className={INSTAGRAM_BUTTON}>Continue with Instagram <ArrowRight className="h-4 w-4" /></button>
            <button type="button" onClick={() => setInstagramOpen(false)} className="mt-1 h-12 w-full text-sm font-semibold text-black/65 transition hover:text-black">Back to plans</button>
            </div>
          </DrawerContent>
        </Drawer>
        {/* A full-height button (44px), with room around it, so it is easy to hit with a thumb. Elsewhere PayPal is the main button. */}
        {inIndia ? (
          <div className="mb-3 mt-3 hidden items-center justify-center gap-2.5 text-sm text-black/60 min-[1033px]:flex">
            <span>Pay with</span>
            <button type="button" disabled={busy} onClick={() => void pay("paypal")} className={OTHER_WAY}><PayPalGlyph className="h-4 w-4 shrink-0" />PayPal</button>
          </div>
        ) : null}
        {inIndia || onSkip ? (
          <div className="mt-2.5 grid auto-cols-fr grid-flow-col gap-2.5 min-[1033px]:hidden">
            {inIndia ? <button type="button" disabled={busy} onClick={() => void pay("paypal")} className={`${QUIET_BUTTON} flex items-center justify-center gap-1.5`}><PayPalGlyph className="h-4 w-4 shrink-0" />Use PayPal</button> : null}
            {onSkip ? <button type="button" disabled={busy} onClick={onSkip} className={QUIET_BUTTON}>Maybe later</button> : null}
          </div>
        ) : null}
        <p className={`mx-auto mt-3 ${inIndia ? "min-[1033px]:mt-1" : ""} max-w-sm text-center text-xs leading-snug text-black/55`}>
          <span className="min-[1033px]:hidden">{plan === "lifetime" ? "One payment, no renewals." : "Renews until you cancel. Cancel any time."}</span><span className="hidden min-[1033px]:inline">{plan === "lifetime" ? "Secure one-time payment." : "Secure payment. Renews until you cancel, which you can do any time in your account."}</span>{" "}
          By continuing, you agree to our <Link prefetch={false} href="/terms-and-conditions" className="underline underline-offset-2">Terms</Link> and <Link prefetch={false} href="/privacy-policy" className="underline underline-offset-2">Privacy Policy</Link>.
        </p>
        {onSkip ? <button type="button" disabled={busy} onClick={onSkip} className={`${QUIET_BUTTON} mt-3 hidden min-[1033px]:block`}>Maybe later</button> : null}
      </div>
    </section>
  );
}
