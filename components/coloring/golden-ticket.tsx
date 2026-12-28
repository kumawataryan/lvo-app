"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { useCurrencyHint, useUnderReviewHint } from "@/components/phone-hint";
import { playTap } from "@/lib/coloring/sound";
import { openDownloadLimit } from "@/lib/downloads/quota-client";
import { PLAN_DETAILS, RAZORPAY_PLAN_DETAILS } from "@/lib/payments/plans";

import { GrownUpCheck } from "./grown-up-check";

/** The way to the plans, for those without one, with the monthly price on it. Something can be bought there, so a grown-up is asked for first. */
export function GoldenTicket({ onOpen }: { /** Before the check opens. */ onOpen: () => void }) {
  const t = useTranslations("coloring");
  const tPrice = useTranslations("craftMedia");
  const [asking, setAsking] = useState(false);
  const { price } = (useCurrencyHint() === "INR" ? RAZORPAY_PLAN_DETAILS : PLAN_DETAILS).monthly;
  // Whoever waits for us to check their Instagram is offered no plan, as on the site's other pages.
  if (useUnderReviewHint()) return null;
  return (
    <>
      <button type="button" aria-label={`${t("editor.ticket")}, ${tPrice("perMonth", { price })}`} aria-haspopup="dialog" onClick={() => { playTap(); onOpen(); setAsking(true); }} className="coloring-ticket">
        {/* eslint-disable-next-line @next/next/no-img-element -- small, and already in the size and format it needs */}
        <img src="/coloring/icons/golden-ticket.webp" alt="" width={216} height={150} draggable={false} />
        <span className="coloring-ticket-price"><b>{price}</b><span>{tPrice("perMonth", { price: "" })}</span></span>
      </button>
      <GrownUpCheck open={asking} onClose={() => setAsking(false)} onPass={() => openDownloadLimit("ticket")} />
    </>
  );
}
