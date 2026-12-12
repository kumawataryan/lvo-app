"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Lock } from "lucide-react";

import { craftImage } from "@/components/craft-wall";
import { KidAvatar } from "@/components/kid-avatar";
import { ErrorNote, Footer, PrimaryButton, TextButton, Title } from "@/components/step-ui";
import { PLAN_DETAILS, RAZORPAY_PLAN_DETAILS, type Gateway, type PlanId } from "@/lib/payments/plans";
import { useCheckout } from "@/lib/payments/use-checkout";
import { fetchTemplatePage } from "@/lib/templates/client";
import { templateQueryString } from "@/lib/templates/page-query";
import type { PublishedTemplate } from "@/lib/templates/types";

const PLAN_ORDER_OFFER: PlanId[] = ["yearly", "monthly", "lifetime"];
const PLAN_BENEFITS = ["Every premium template", "Print-ready, instant downloads", "New designs every day"];

const joinNames = (names: string[]) => (names.length <= 1 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} & ${names.at(-1)}`);
const buzz = (ms = 6) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

// One of the other ways to pay: text that is a real button, 44px tall with padding either side.
const OTHER_WAY = "inline-flex h-11 items-center rounded-lg px-2.5 font-semibold text-black underline underline-offset-2 transition active:bg-black/5 disabled:opacity-50";

/**
 * The one plan screen of the app: onboarding shows it as a step, and /subscription shows it on its own page.
 * Choosing a plan pays right here: UPI and cards (Razorpay) in India, PayPal elsewhere, with the other ways to
 * pay one tap away underneath.
 */
export function PlanOffer({ kids = [], picks, inIndia, initialPlan = "yearly", notice = null, onPaid, onSignedOut, onSkip, beforeLeaving }: {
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

  return (
    <section className="flex flex-1 flex-col pt-3 min-[1033px]:pt-6">
      {kids.length ? <div className="flex -space-x-4" aria-hidden>{kids.slice(0, 3).map((kid, index) => <span key={kid.id ?? index} className="rounded-full border-4 border-white bg-white"><KidAvatar avatar={kid.avatar} size={72} /></span>)}</div> : null}
      <div className="mt-4"><Title eyebrow="Made for parents & teachers">{kidNames.length ? `Unlock every craft for ${joinNames(kidNames.slice(0, 2))}` : "Unlock every craft"}</Title></div>
      {shown.length ? <div className="mt-6 grid grid-cols-4 gap-2" aria-hidden>{shown.map((craft) => <span key={craft.id} className="relative block aspect-square overflow-hidden rounded-xl bg-[#f2f2f2]"><Image src={craftImage(craft)!} alt="" fill sizes="22vw" className="object-cover" /><span className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white"><Lock className="h-2.5 w-2.5" /></span></span>)}</div> : needsPicks && !picksSettled ? <div className="mt-6 grid grid-cols-4 gap-2" aria-hidden>{[0, 1, 2, 3].map((slot) => <span key={slot} className="block aspect-square rounded-xl bg-[#f2f2f2]" />)}</div> : null}
      <ul className="mt-5 space-y-2.5">{PLAN_BENEFITS.map((benefit) => <li key={benefit} className="flex items-center gap-3 text-sm font-medium text-black/70"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-black text-white"><Check className="h-3 w-3" strokeWidth={3} /></span>{benefit}</li>)}</ul>

      <div className="mt-7 space-y-3" role="radiogroup" aria-label="Plan">
        {PLAN_ORDER_OFFER.map((id) => {
          const selected = plan === id;
          const details = PLAN_DETAILS[id];
          const price = inIndia ? RAZORPAY_PLAN_DETAILS[id].price : details.price;
          const monthly = inIndia ? `₹${Math.round(RAZORPAY_PLAN_DETAILS.yearly.amount / 100 / 12)}` : `$${(PLAN_DETAILS.yearly.usdAmount / 12).toFixed(2)}`;
          const saving = inIndia ? `₹${(RAZORPAY_PLAN_DETAILS.monthly.amount * 12 - RAZORPAY_PLAN_DETAILS.yearly.amount) / 100}` : `$${(PLAN_DETAILS.monthly.usdAmount * 12 - PLAN_DETAILS.yearly.usdAmount).toFixed(0)}`;
          const note = id === "yearly" ? `${monthly}/month · save ${saving} a year` : id === "monthly" ? "Billed monthly" : "Pay once, use forever";
          return (
            <button key={id} type="button" role="radio" aria-checked={selected} onClick={() => { buzz(); setPlan(id); checkout.setError(null); }} className={`relative flex min-h-[68px] w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition active:scale-[.99] ${selected ? "bg-black text-white" : "bg-[#f2f2f2]"}`}>
              {id === "yearly" ? <span className="absolute -top-2 right-4 rounded-full bg-[#ffd23f] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-black">Best value</span> : null}
              <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${selected ? "border-white" : "border-black/25"}`}>{selected ? <span className="h-2.5 w-2.5 rounded-full bg-white duration-150 animate-in zoom-in-50" /> : null}</span>
              <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{details.name}</span><span className={`mt-0.5 block text-xs ${selected ? "text-white/90" : "text-black/55"}`}>{note}</span></span>
              <span className="text-right"><span className="block text-[15px] font-semibold">{price}</span><span className={`block text-xs ${selected ? "text-white/90" : "text-black/55"}`}>{details.period}</span></span>
            </button>
          );
        })}
      </div>
      <p className="mt-4 px-1 text-center text-xs leading-relaxed text-black/55 max-[1032px]:hidden">Free crafts stay free. Upgrade whenever you like.</p>
      {error ? <ErrorNote>{error}</ErrorNote> : null}

      <Footer>
        <PrimaryButton loading={busy} onClick={() => void pay(inIndia ? "razorpay" : "paypal")}>Continue with {PLAN_DETAILS[plan].name} <ArrowRight className="h-4 w-4" /></PrimaryButton>
        {/* The other ways to pay. Each is a full-height button (44px), with room around it, so it is easy to hit with a thumb. */}
        <div className="mt-1 flex flex-wrap items-center justify-center text-sm text-black/60">
          <span className="mr-1">Or pay with</span>
          {inIndia ? <><button type="button" disabled={busy} onClick={() => void pay("paypal")} className={OTHER_WAY}>PayPal</button><span className="mx-0.5">or</span></> : null}
          <button type="button" disabled={busy} onClick={() => void pay("instagram")} className={OTHER_WAY}>Instagram</button>
        </div>
        <p className="mx-auto mt-1 max-w-sm text-center text-xs leading-snug text-black/55">
          {plan === "lifetime" ? "Secure one-time payment." : "Secure payment. Renews until you cancel, which you can do any time in your account."}{" "}
          By continuing, you agree to our <Link prefetch={false} href="/terms-and-conditions" className="underline underline-offset-2">Terms</Link> and <Link prefetch={false} href="/privacy-policy" className="underline underline-offset-2">Privacy Policy</Link>.
        </p>
        {onSkip ? <TextButton disabled={busy} onClick={onSkip}>Maybe later</TextButton> : null}
      </Footer>
    </section>
  );
}
