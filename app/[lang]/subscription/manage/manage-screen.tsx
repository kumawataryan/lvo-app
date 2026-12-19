"use client";

import { LoaderCircle } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import type { Gateway, PlanId } from "@/lib/payments/plans";
import { BackButton } from "@/components/back-button";

type Purchase = {
  id: string;
  plan_id: PlanId;
  billing_type: "subscription" | "one_time";
  gateway: Gateway;
  status: string;
  amount: number;
  currency: string;
  razorpay_subscription_id: string | null;
  paypal_subscription_id: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
};

function formatDate(value: string | null, locale: string) {
  if (!value) return null;
  return new Intl.DateTimeFormat(locale === "en" ? "en-IN" : locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(value));
}

function formatAmount(amountInMinorUnits: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: 2 }).format(amountInMinorUnits / 100);
}

export function ManageSubscriptionScreen({ purchase }: { purchase: Purchase }) {
  const router = useRouter();
  const t = useTranslations("subscription");
  const tPlans = useTranslations("plans");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  const planId = purchase.plan_id;
  const renewsOn = formatDate(purchase.current_period_end, locale);
  const purchasedOn = formatDate(purchase.created_at, locale);
  const cancelIsImmediate = purchase.gateway === "paypal";

  const runAction = async (endpoint: string) => {
    setErrorMessage(null);
    setIsProcessing(true);
    try {
      const response = await fetch(endpoint, { method: "POST" });
      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data.error || tCommon("somethingWentWrong"));
        return;
      }
      setConfirmingCancel(false);
      router.refresh();
    } catch {
      setErrorMessage(tCommon("somethingWentWrong"));
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <main className="fixed inset-0 overflow-y-auto bg-[#f4f3f0] text-black">
      <div className="min-h-dvh w-screen max-w-none bg-white px-5 pb-8 pt-5">
      <BackButton onClick={() => { if (window.history.length > 1) router.back(); else router.push("/profile"); }} />
      <div className="mx-auto w-full max-w-none min-[1033px]:max-w-2xl">
        <h1 className="mt-4 text-xl font-semibold tracking-tight">{t("manage.title")}</h1>

        <section className="mt-8 rounded-2xl bg-black p-5 text-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-white/50">{t("manage.currentPlan")}</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight">{tPlans(`names.${planId}`)}</h2>
            </div>
            <span className={`rounded-md px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${purchase.cancel_at_period_end ? "bg-red-500/20 text-red-200" : purchase.billing_type === "one_time" ? "bg-blue-400/20 text-blue-200" : "bg-emerald-400/20 text-emerald-200"}`}>{purchase.cancel_at_period_end ? t("manage.statusEnding") : purchase.billing_type === "one_time" ? t("manage.statusLifetime") : t("manage.statusActive")}</span>
          </div>
          <p className="mt-6 text-2xl font-semibold tracking-tight">{formatAmount(purchase.amount, purchase.currency)} <span className="text-sm font-normal text-white/50">{purchase.billing_type === "one_time" ? tPlans("periods.lifetime") : tPlans(`periods.${planId}`)}</span></p>
          <p className="mt-2 text-xs text-white/50">{purchase.billing_type === "one_time" ? t("manage.noteLifetime") : purchase.cancel_at_period_end ? (renewsOn ? t("manage.accessUntil", { date: renewsOn }) : t("manage.accessUntilPeriodEnd")) : renewsOn ? t("manage.renewsOn", { date: renewsOn }) : t("manage.renewsAuto")}</p>
        </section>

        <section className="mt-8" aria-label={t("manage.detailsLabel")}>
          <h2 className="text-sm font-semibold">{t("manage.planDetails")}</h2>
          <dl className="mt-3 divide-y divide-black/[0.07] rounded-2xl bg-[#f2f2f2] px-4">
            <div className="flex items-center justify-between gap-6 py-4"><dt className="text-sm text-black/55">{t("manage.billingCycle")}</dt><dd className="text-right text-sm font-medium">{purchase.billing_type === "one_time" ? tPlans("cycles.lifetime") : tPlans(`cycles.${planId}`)}</dd></div>
            <div className="flex items-center justify-between gap-6 py-4"><dt className="text-sm text-black/55">{purchase.cancel_at_period_end ? t("manage.accessEnds") : purchase.billing_type === "one_time" ? t("manage.expires") : t("manage.nextRenewal")}</dt><dd className="text-right text-sm font-medium">{purchase.billing_type === "one_time" ? t("manage.never") : renewsOn ?? t("manage.notAvailable")}</dd></div>
            <div className="flex items-center justify-between gap-6 py-4"><dt className="text-sm text-black/55">{t("manage.memberSince")}</dt><dd className="text-right text-sm font-medium">{purchasedOn ?? t("manage.notAvailable")}</dd></div>
            <div className="flex items-center justify-between gap-6 py-4"><dt className="text-sm text-black/55">{t("manage.paymentProvider")}</dt><dd className="text-right text-sm font-medium capitalize">{purchase.gateway}</dd></div>
          </dl>
        </section>

          {errorMessage ? <p className="mt-4 text-center text-xs font-medium text-red-600">{errorMessage}</p> : null}

          {purchase.billing_type === "subscription" && purchase.gateway === "etsy" ? (
            <p className="mt-6 rounded-2xl bg-[#f2f2f2] px-4 py-4 text-sm leading-6 text-black/55">
              {t("manage.legacy")}
            </p>
          ) : purchase.billing_type === "subscription" && purchase.cancel_at_period_end ? (
            <div className="mt-6 rounded-2xl bg-red-50 px-4 py-4 text-sm leading-6 text-red-800">{renewsOn ? t("manage.endingNote", { date: renewsOn }) : t("manage.endingNotePeriodEnd")}</div>
          ) : purchase.billing_type === "subscription" ? (
            confirmingCancel ? (
              <div className="mt-6 rounded-2xl bg-[#f2f2f2] p-4">
                <p className="text-sm font-medium text-black/70">
                  {cancelIsImmediate
                    ? t("manage.cancelImmediate", { plan: planId })
                    : renewsOn ? t("manage.cancelAtDate", { plan: planId, date: renewsOn }) : t("manage.cancelAtPeriodEnd", { plan: planId })}
                </p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => setConfirmingCancel(false)} className="h-11 flex-1 rounded-xl bg-white text-sm font-semibold text-black transition active:scale-[0.98]">
                    {t("manage.keep")}
                  </button>
                  <button
                    type="button"
                    onClick={() => runAction("/api/payments/cancel")}
                    disabled={isProcessing}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-red-600 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60"
                  >
                    {isProcessing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
                    {t("manage.confirmCancel")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingCancel(true)}
                className="mt-6 flex h-14 w-full items-center justify-center rounded-2xl bg-[#f2f2f2] text-sm font-semibold text-red-600 transition active:scale-[0.98]"
              >
                {t("manage.cancel")}
              </button>
            )
          ) : null}
      </div>
      </div>
    </main>
  );
}
