"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";

import { BackButton } from "@/components/back-button";

// Building blocks shared by the step-by-step screens (onboarding, the plan offer), so they all look the same.

// `back` puts a back arrow to the left of the button, so going back and going on sit together.
export function PrimaryButton({ loading, children, className = "", back, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; back?: () => void }) {
  const t = useTranslations("making");
  const button = (
    <button type="button" {...props} disabled={props.disabled || loading} className={`flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-black has-[.lucide-arrow-right]:justify-between has-[.lucide-arrow-right]:px-5 text-[15px] font-semibold text-white shadow-[0_10px_24px_-10px_rgba(0,0,0,.55)] transition active:scale-[.98] enabled:hover:bg-neutral-800 disabled:bg-black/15 disabled:shadow-none ${className}`}>
      {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}{children}
    </button>
  );
  if (!back) return button;
  return <div className="flex gap-2"><BackButton label={t("goBack")} disabled={loading} onClick={back} />{button}</div>;
}

export function TextButton({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" {...props} className={`h-12 w-full text-sm font-medium text-black/55 transition active:text-black/70 hover:text-black/70 disabled:opacity-50 ${className}`} />;
}

/** The primary action stays reachable however long the screen is. */
export function Footer({ children }: { children: ReactNode }) {
  return <div className="sticky bottom-0 z-10 -mx-5 mt-auto w-[calc(100%+2.5rem)] bg-gradient-to-t rounded-b-[28px] from-white from-75% to-white/0 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6 min-[1033px]:static min-[1033px]:mx-0 min-[1033px]:mt-10 min-[1033px]:w-full min-[1033px]:bg-none min-[1033px]:p-0">{children}</div>;
}

/** The screen title also takes focus on every step, so screen readers and keyboards land in the right place. */
export function Title({ eyebrow, children }: { /** A short line above the title. Optional. */ eyebrow?: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <div className="min-w-0">
      {eyebrow ? <p className="text-sm font-semibold text-black/55 max-[1032px]:hidden min-[1033px]:text-base">{eyebrow}</p> : null}
      <h1 ref={ref} tabIndex={-1} className={`text-2xl font-extrabold leading-tight tracking-tight outline-none min-[1033px]:text-4xl ${eyebrow ? "min-[1033px]:mt-1" : ""}`}>{children}</h1>
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 duration-200 animate-in fade-in motion-reduce:animate-none">{children}</p>;
}
