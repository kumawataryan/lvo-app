"use client";

import Image from "next/image";
import { ArrowLeft, Check, Clock, Heart, LoaderCircle, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { InstagramGlyph } from "@/components/instagram-glyph";
import { INSTAGRAM_HANDLE } from "@/lib/instagram/config";
import { loadRazorpayCheckout, type RazorpaySuccessResponse } from "@/lib/razorpay/checkout";
import { GATEWAYS, PLAN_DETAILS, PLAN_ORDER, RAZORPAY_PLAN_DETAILS, faviconUrl, type Gateway, type PlanId } from "@/lib/payments/plans";


type PayMethod = "instagram" | Gateway;

const GATEWAY_HINTS: Partial<Record<Gateway, string>> = {
  razorpay: "UPI, cards and netbanking (India)",
  paypal: "International cards and PayPal",
};

const PAY_METHODS: Array<{ id: PayMethod; label: string; hint: string; badge?: string; timing: string; instant: boolean; iconDomain: string }> = [
  { id: "instagram", label: "Instagram", hint: `Subscribe to @${INSTAGRAM_HANDLE} and pay in Instagram`, badge: "Easiest", timing: "Unlocked within a few hours", instant: false, iconDomain: "instagram.com" },
  ...GATEWAYS.map((gateway) => ({ id: gateway.id, label: gateway.label, hint: GATEWAY_HINTS[gateway.id] ?? "", timing: "Instant access", instant: true, iconDomain: gateway.iconDomain })),
];

function joinNames(names: string[]) {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length > 3) return "your little ones";
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

function planDisplay(planId: PlanId, gateway: Gateway | null) {
  const base = PLAN_DETAILS[planId];
  const inr = gateway === "razorpay";
  const price = inr ? RAZORPAY_PLAN_DETAILS[planId].price : base.price;
  const badge = inr ? RAZORPAY_PLAN_DETAILS[planId].badge : base.badge;
  // Yearly reads cheaper as a monthly figure; lifetime is clearer as "pay once".
  const yearlyPerMonth = inr
    ? `₹${Math.floor(RAZORPAY_PLAN_DETAILS.yearly.amount / 100 / 12)}`
    : `$${(PLAN_DETAILS.yearly.usdAmount / 12).toFixed(2)}`;
  const period = planId === "yearly" ? `${yearlyPerMonth}/mo, billed yearly` : planId === "lifetime" ? "pay once" : base.period;
  return { name: base.name, period, price, badge };
}

export function SubscriptionScreen({ initialPlan, initialGateway = null, inIndia = true, kidNames = [] }: { initialPlan?: PlanId; initialGateway?: Gateway | null; inIndia?: boolean; kidNames?: string[] } = {}) {
  const forKids = joinNames(kidNames);
  const payMethods = inIndia ? PAY_METHODS : PAY_METHODS.filter((method) => method.id !== "razorpay");
  const benefits = [
    "Access to Premium Templates",
    "Instant Downloads",
    "New Designs Every Day",
    "Print-Ready Files",
    "Cancel Anytime",
  ];
  const router = useRouter();
  const [selectedPlan, setSelectedPlan] = useState<PlanId>(initialPlan ?? "monthly");
  const [selectedMethod, setSelectedMethod] = useState<PayMethod>(initialGateway ?? "instagram");
  // Plans and checkout only apply to card/UPI gateways; Instagram has its own flow.
  const selectedGateway: Gateway | null = selectedMethod !== "instagram" ? selectedMethod : null;
  const ctaLabel = selectedGateway
    ? `Get ${PLAN_DETAILS[selectedPlan].name} · ${planDisplay(selectedPlan, selectedGateway).price}`
    : "Continue with Instagram";
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const html = document.documentElement;
    const previousHtmlOverflow = html.style.overflow;
    const previousBodyOverflow = document.body.style.overflow;
    const previousOverscroll = document.body.style.overscrollBehavior;
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";

    return () => {
      html.style.overflow = previousHtmlOverflow;
      document.body.style.overflow = previousBodyOverflow;
      document.body.style.overscrollBehavior = previousOverscroll;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const provider = params.has("stripe") ? "stripe" : "paypal";
    const result = params.get(provider);
    if (result !== "cancelled" && result !== "error") return;
    const timeout = window.setTimeout(() => {
      setErrorMessage(result === "cancelled" ? "Checkout was cancelled." : "We couldn't confirm your payment. Contact support if you were charged.");
    }, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  // Signed-out users log in first, then return here with the chosen plan and gateway preselected.
  const goToLoginThenSubscribe = () => {
    const back = `/subscription?plan=${selectedPlan}${selectedGateway ? `&gateway=${selectedGateway}` : ""}`;
    router.push(`/login?next=${encodeURIComponent(back)}`);
  };

  const startRazorpayCheckout = async () => {
    await loadRazorpayCheckout();
    const plan = PLAN_DETAILS[selectedPlan];
    const endpoint = plan.billingType === "one_time" ? "/api/payments/razorpay/order" : "/api/payments/razorpay/subscription";
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: plan.billingType === "subscription" ? JSON.stringify({ planId: selectedPlan }) : undefined,
    });

    if (response.status === 401) {
      goToLoginThenSubscribe();
      return;
    }

    const data = await response.json();
    if (!response.ok) {
      setErrorMessage(data.error || "Unable to start checkout. Please try again.");
      setIsProcessing(false);
      return;
    }

    const handleSuccess = async (razorpayResponse: RazorpaySuccessResponse) => {
      try {
        const verifyResponse = await fetch("/api/payments/razorpay/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(razorpayResponse),
        });
        if (!verifyResponse.ok) {
          setErrorMessage("We couldn't confirm your payment. Contact support if you were charged.");
          return;
        }
        router.push("/");
      } finally {
        setIsProcessing(false);
      }
    };

    const razorpay = new window.Razorpay!({
      key: data.keyId,
      name: "Lovely.diy",
      description: `${plan.name} plan`,
      theme: { color: "#000000" },
      ...(plan.billingType === "one_time"
        ? { order_id: data.orderId, amount: data.amount, currency: data.currency }
        : { subscription_id: data.subscriptionId }),
      handler: handleSuccess,
      modal: { ondismiss: () => setIsProcessing(false) },
    });

    razorpay.on("payment.failed", (failure) => {
      setErrorMessage(failure.error.description || "Payment failed. Please try again.");
      setIsProcessing(false);
    });

    razorpay.open();
  };

  const startPaypalCheckout = async () => {
    const plan = PLAN_DETAILS[selectedPlan];
    const endpoint = plan.billingType === "one_time" ? "/api/payments/paypal/order" : "/api/payments/paypal/subscription";
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: plan.billingType === "subscription" ? JSON.stringify({ planId: selectedPlan }) : undefined,
    });

    if (response.status === 401) {
      goToLoginThenSubscribe();
      return;
    }

    const data = await response.json();
    if (!response.ok || !data.approveUrl) {
      setErrorMessage(data.error || "Unable to start checkout. Please try again.");
      setIsProcessing(false);
      return;
    }

    window.location.href = data.approveUrl;
  };

  const startCheckout = async () => {
    if (!selectedGateway) return;
    setErrorMessage(null);
    setIsProcessing(true);

    try {
      if (selectedGateway === "razorpay") await startRazorpayCheckout();
      else if (selectedGateway === "paypal") await startPaypalCheckout();
    } catch {
      setErrorMessage("Unable to start checkout. Please try again.");
      setIsProcessing(false);
    }
  };

  return (
    <main className="fixed inset-0 h-[100dvh] w-screen overflow-y-auto overscroll-contain bg-white text-black">
      <div className="flex min-h-full w-full flex-col bg-white">
        <div className="px-4 pt-4 md:px-6 md:pt-6 lg:px-8">
          <button type="button" aria-label="Back" onClick={() => { if (window.history.length > 1) router.back(); else router.push("/"); }} className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f2f2f2] text-black transition active:scale-95">
            <ArrowLeft className="h-5 w-5" />
          </button>
        </div>

        <div className="mx-auto w-full max-w-none flex-1 min-[1033px]:max-w-2xl">
        <section className="px-5 pb-6 pt-3 md:px-6 lg:px-8">
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-black/[0.05] px-3 py-1 text-xs font-semibold text-black/70">
            <Heart className="h-3.5 w-3.5" fill="currentColor" />Made for parents &amp; teachers
          </span>
          <h1 className="text-3xl font-semibold tracking-tight">{forKids ? `Unlock all premium templates for ${forKids}` : "Unlock all premium templates"}</h1>
          <p className="mt-2 text-sm leading-5 text-black/50">Easy crafts with step-by-step videos. Just print and start making, at home or in class.</p>

          <div className="mt-6 grid w-full grid-cols-1 gap-2.5">
            {benefits.map((benefit) => (
              <div key={benefit} className="flex items-center gap-3 text-sm font-medium text-black/72">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black text-white"><Check className="h-3.5 w-3.5" strokeWidth={2.5} /></span>
                {benefit}
              </div>
            ))}
          </div>

          <p className="mb-2 mt-8 text-sm font-semibold">How would you like to pay?</p>
          <div role="radiogroup" aria-label="Payment method" className="space-y-2.5">
            {payMethods.map((method) => {
              const isSelected = method.id === selectedMethod;
              return (
                <button
                  key={method.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => {
                    setSelectedMethod(method.id);
                    setErrorMessage(null);
                  }}
                  className={`flex w-full items-center gap-3 rounded-2xl border-[3px] px-4 py-3.5 text-left transition active:scale-[0.99] ${
                    isSelected ? "border-black bg-black/3" : "border-black/12 bg-white"
                  }`}
                >
                  {method.id === "instagram" ? (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#feda75] via-[#d62976] to-[#4f5bd5] text-white"><InstagramGlyph className="h-5 w-5" /></span>
                  ) : (
                    <Image src={faviconUrl(method.iconDomain)} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-xl" unoptimized />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      {method.label}
                      {method.badge ? <span className="rounded-md bg-black px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white">{method.badge}</span> : null}
                    </span>
                    <span className="mt-0.5 block text-xs text-black/50">{method.hint}</span>
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-md bg-black/[0.05] px-1.5 py-0.5 text-[11px] font-semibold text-black/60">
                      {method.instant ? <Zap className="h-3 w-3" fill="currentColor" /> : <Clock className="h-3 w-3" />}{method.timing}
                    </span>
                  </span>
                  <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${isSelected ? "border-black bg-black" : "border-black/20"}`}>
                    {isSelected ? <Check className="h-3 w-3 text-white" strokeWidth={3.5} /> : null}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedGateway ? (
            <>
              <p className="mb-2 mt-7 text-sm font-semibold">Choose a plan</p>
              <div className="grid grid-cols-3 gap-2.5">
                {PLAN_ORDER.map((planId) => {
                  const plan = planDisplay(planId, selectedGateway);
                  const isSelected = planId === selectedPlan;
                  return (
                    <button
                      key={planId}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedPlan(planId)}
                      className={`relative flex flex-col items-center gap-1 rounded-2xl border-[3px] px-2 pb-4 pt-6 text-center transition active:scale-[0.97] ${
                        isSelected
                          ? "border-black bg-black/3 shadow-[0_4px_16px_rgba(0,0,0,0.08)]"
                          : "border-black/20 bg-white"
                      }`}
                    >
                      {plan.badge ? (
                        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black px-2 py-0.5 text-[9px] font-semibold text-white">
                          {plan.badge}
                        </span>
                      ) : null}
                      <span
                        aria-hidden="true"
                        className={`absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded-full border-2 transition ${
                          isSelected ? "border-black bg-black" : "border-black/15 bg-transparent"
                        }`}
                      >
                        {isSelected ? <Check className="h-2.5 w-2.5 text-white" strokeWidth={3.5} /> : null}
                      </span>
                      <p className="text-sm font-semibold">{plan.name}</p>
                      <p className="text-lg font-semibold tracking-tight">{plan.price}</p>
                      <p className="text-[10px] text-black/42">{plan.period}</p>
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}

        </section>
        </div>

        <div className="sticky bottom-0 bg-white/95 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur">
          <div className="mx-auto w-full max-w-none px-5 md:px-6 lg:px-8 min-[1033px]:max-w-2xl">
            {errorMessage ? <p role="alert" className="mb-2 text-center text-xs font-medium text-red-600">{errorMessage}</p> : null}
            <button
              type="button"
              onClick={selectedMethod === "instagram" ? () => router.push("/subscription/instagram") : startCheckout}
              disabled={isProcessing}
              className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl bg-black text-lg font-semibold text-white shadow-[0_8px_24px_rgba(0,0,0,0.16)] transition active:scale-[0.99] disabled:opacity-40"
            >
              {isProcessing ? <LoaderCircle className="h-5 w-5 animate-spin" /> : null}
              {isProcessing ? "Processing…" : ctaLabel}
            </button>
            <p className="mx-auto mt-3 max-w-md text-center text-[10px] leading-snug text-black/40">
              <span className="font-semibold text-black/60">{selectedGateway && selectedPlan === "lifetime" ? "Secure payment · One-time payment." : "Secure payment · Cancel anytime."}</span>{" "}
              {selectedGateway
                ? "Monthly and yearly plans auto-renew until canceled; manage or cancel anytime in your account settings."
                : "Instagram bills your subscription and renews it monthly until you cancel in Instagram. Refunds are handled by Instagram."}{" "}
              By continuing, you agree to our{" "}
              <Link href="/terms-and-conditions" className="font-medium text-black/60 underline underline-offset-2">Terms</Link> and{" "}
              <Link href="/privacy-policy" className="font-medium text-black/60 underline underline-offset-2">Privacy Policy</Link>.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
