import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { ArrowLeft, X } from "lucide-react";

const SHAPE = "flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] transition active:scale-95 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

/** The one look for going back, on every screen: grey on a white page, frosted glass over a picture or video. */
export const backButtonClass = {
  solid: `${SHAPE} bg-[#f2f2f2] text-black hover:bg-[#e9e9e9]`,
  overlay: `${SHAPE} bg-black/20 text-white backdrop-blur-xl hover:bg-black/30`,
};

type Props = {
  /** What a screen reader says, e.g. "Back to profile". */
  label?: string;
  /** Where it leads. Give `onClick` instead when going back is an action (history, closing a step). */
  href?: string;
  onClick?: () => void;
  tone?: keyof typeof backButtonClass;
  /** A cross instead of an arrow, for screens that are closed rather than left. */
  close?: boolean;
  disabled?: boolean;
  className?: string;
};

export function BackButton({ label: given, href, onClick, tone = "solid", close = false, disabled, className = "" }: Props) {
  const t = useTranslations("common");
  const label = given ?? t("back");
  const Icon = close ? X : ArrowLeft;
  const classes = `${backButtonClass[tone]} ${className}`;
  const icon = <Icon aria-hidden="true" className={tone === "overlay" ? "h-6 w-6" : "h-5 w-5"} />;
  if (href) return <Link prefetch={false} href={href} aria-label={label} className={classes}>{icon}</Link>;
  return <button type="button" aria-label={label} onClick={onClick} disabled={disabled} className={classes}>{icon}</button>;
}
