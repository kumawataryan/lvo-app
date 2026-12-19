"use client";

import { withContentLang } from "@/lib/content/lang-param";
import { useEffect, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { BackButton } from "@/components/back-button";

import { craftImage } from "@/lib/templates/craft-image";
import { PlayScene } from "@/components/play-scene";
import { VideoStage } from "@/components/video-stage";
import { fetchTemplatePage } from "@/lib/templates/client";
import { templateQueryString } from "@/lib/templates/page-query";
import { parseVideoEmbedUrl } from "@/lib/templates/video-embed";
import type { PublishedTemplate } from "@/lib/templates/types";

/** Which picture fills the desktop side panel. "video" plays real craft videos (VideoStage); "scene" is the illustrated play scene. */
const SIDE_PANEL: "scene" | "video" = "video";

/** Crafts whose videos open the panel, in this order. The videos after them come from the trending and newest crafts. */
const FEATURED_VIDEOS = ["abc-letter-matching-paintable-activity", "20-fruit-playdough-mat"];
const hasVimeo = (craft: PublishedTemplate) => Boolean(craft.videoEmbedUrl && parseVideoEmbedUrl(craft.videoEmbedUrl)?.provider === "vimeo");

const DESKTOP = "(min-width: 1033px)";
const subscribeDesktop = (listener: () => void) => { const query = window.matchMedia(DESKTOP); query.addEventListener("change", listener); return () => query.removeEventListener("change", listener); };

/** Shared look for the sign in, sign up and password pages: craft videos beside the form on desktop, behind a floating card on phones. */
export const authField = "h-14 w-full rounded-2xl bg-[#f2f2f2] px-5 text-base outline-none min-[1033px]:h-16 min-[1033px]:text-lg ring-black/10 placeholder:text-black/55 focus:ring-2";

export function AuthButton({ loading, children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button {...props} disabled={props.disabled || loading} className={`flex h-14 w-full items-center justify-start gap-2 rounded-2xl bg-black px-5 text-base font-bold min-[1033px]:h-16 min-[1033px]:px-6 min-[1033px]:text-lg text-white shadow-[0_10px_24px_-10px_rgba(0,0,0,.55)] transition enabled:hover:bg-neutral-800 active:scale-[.98] disabled:bg-black/15 disabled:shadow-none ${className}`}>
      {loading ? <LoaderCircle className="h-5 w-5 animate-spin" /> : children}
    </button>
  );
}

/** The fewest characters a password may have. */
export const MIN_PASSWORD = 6;

/**
 * Turns a message from the sign-in service, which always arrives in English, into one in the visitor's language.
 * The ones people actually hit have their own text; any other gets a general "try again" (English visitors keep the
 * original, which says more). `login` adds the sign-in page's rule that anything about a password means "too weak".
 */
export function useAuthErrorText() {
  const t = useTranslations("auth");
  const locale = useLocale();
  return (message: string, { login = false }: { login?: boolean } = {}) => {
    const text = message.toLowerCase();
    const tooMany = text.includes("rate limit") || text.includes("too many") || text.includes("only request this");
    if (login) {
      if (tooMany) return t("tooManyTries");
      if (text.includes("password")) return t("weakPassword", { min: MIN_PASSWORD });
    }
    if (locale === "en") return message;
    if (tooMany) return t("tooManyTries");
    if (text.includes("different from the old")) return t("samePassword");
    if (text.includes("password")) return t("weakPassword", { min: MIN_PASSWORD });
    if (text.includes("invalid format") || text.includes("invalid email") || text.includes("is invalid")) return t("invalidEmail");
    if (text.includes("fetch") || text.includes("network")) return t("network");
    return t("genericError");
  };
}

export function Notice({ tone = "error", children }: { tone?: "error" | "info"; children: ReactNode }) {
  return <p role={tone === "error" ? "alert" : "status"} className={`mt-5 rounded-xl px-4 py-3 text-sm duration-200 animate-in fade-in motion-reduce:animate-none ${tone === "error" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"}`}>{children}</p>;
}

type Back = { label: string; href?: string; onClick?: () => void; close?: boolean; /** Show the back arrow on phones only; desktop gets none. */ phoneOnly?: boolean };

export function AuthShell({ children, back, progress, footer }: { children: ReactNode; back?: Back; /** Step dots, where onboarding shows them: on top of the phone card, in the top right corner on desktop. */ progress?: ReactNode; /** Small print pinned to the bottom of the page. */ footer?: ReactNode }) {
  const [crafts, setCrafts] = useState<PublishedTemplate[]>([]);
  // Unknown until the page is live in the browser; the video is only ever mounted in one place, so it never plays twice.
  const desktop = useSyncExternalStore(subscribeDesktop, () => window.matchMedia(DESKTOP).matches, () => null);

  // Crafts feed the video: beside the form on desktop, behind the floating card on phones.
  const loaded = useRef(false);
  useEffect(() => {
    if (desktop === null || loaded.current || (desktop && SIDE_PANEL !== "video")) return;
    loaded.current = true;
    const lists = Promise.all((["popular", "new"] as const).map((sort) => fetchTemplatePage(templateQueryString({ sort }), 0).then((page) => page.data.filter(craftImage)).catch(() => [] as PublishedTemplate[])));
    const featured = Promise.all(FEATURED_VIDEOS.map((slug) => fetch(withContentLang(`/api/templates/${slug}`)).then((response) => (response.ok ? response.json() : null)).then((body: { data?: PublishedTemplate } | null) => body?.data ?? null).catch(() => null)));
    Promise.all([lists, featured]).then(([[trending, fresh], picks]) => {
      // Trending and newest crafts, mixed together so the panel always feels current.
      const seen = new Set<string>();
      const mixed = Array.from({ length: Math.max(trending.length, fresh.length) }, (_, i) => [trending[i], fresh[i]]).flat().filter((craft): craft is PublishedTemplate => {
        if (!craft || seen.has(craft.id)) return false;
        seen.add(craft.id);
        return true;
      });
      // The hand-picked videos play first; each one takes the place of the video that would have played in its slot.
      const chosen = picks.filter((craft): craft is PublishedTemplate => Boolean(craft && hasVimeo(craft)));
      const chosenIds = new Set(chosen.map((craft) => craft.id));
      let replaced = 0;
      const rest = mixed.filter((craft) => {
        if (chosenIds.has(craft.id)) return false;
        if (replaced < chosen.length && hasVimeo(craft)) { replaced += 1; return false; }
        return true;
      });
      setCrafts([...chosen, ...rest]);
    });
  }, [desktop]);

  const backProps = back ? { label: back.label, href: back.href, onClick: back.onClick, close: back.close } : null;

  return (
    <main className="fixed inset-0 overflow-y-auto bg-white text-black min-[1033px]:flex">
      {/* Desktop only: phones get just the form. */}
      <aside className={`sticky top-0 hidden h-dvh shrink-0 overflow-hidden bg-[#f4f3f0] min-[1033px]:block ${SIDE_PANEL === "scene" ? "w-[56%] max-w-[980px] border-r border-black/5" : "w-[44%] max-w-[680px]"}`}>
        {SIDE_PANEL === "scene" ? <PlayScene /> : desktop ? <VideoStage crafts={crafts} /> : null}
      </aside>

      <div className="relative flex min-h-dvh w-full flex-1 flex-col bg-white max-[1032px]:pt-24 min-[1033px]:px-12">
        {/* Phones: the craft video fills the whole screen, and the content floats over it as a card at the bottom. */}
        {desktop === false ? <div className="fixed inset-0 overflow-hidden bg-[#1c1a24]"><VideoStage crafts={crafts} /></div> : <div aria-hidden className="fixed inset-0 bg-[#1c1a24] min-[1033px]:hidden" />}
        {/* Phones: the back button sits in the top-left corner of the video, level with the logo. */}
        {backProps ? <BackButton {...backProps} tone="overlay" className="absolute left-3 top-[max(0.75rem,env(safe-area-inset-top))] z-20 min-[1033px]:hidden" /> : null}
        <div className="relative z-10 mb-[max(0.5rem,env(safe-area-inset-bottom))] mt-auto flex w-[calc(100%-1rem)] max-w-md flex-col self-center rounded-[28px] bg-white px-5 pt-5 shadow-[0_18px_50px_-12px_rgba(0,0,0,.6)] min-[1033px]:static min-[1033px]:mx-auto min-[1033px]:mb-0 min-[1033px]:mt-0 min-[1033px]:w-full min-[1033px]:max-w-xl min-[1033px]:flex-1 min-[1033px]:self-auto min-[1033px]:rounded-none min-[1033px]:shadow-none">
          {/* Desktop: the back arrow sits in the top corner of the form side. */}
          {backProps && !back?.phoneOnly ? (
            <header className="absolute inset-x-0 top-0 hidden px-10 pt-8 min-[1033px]:flex">
              <BackButton {...backProps} />
            </header>
          ) : null}
          {progress ? <div className="flex h-4 items-center min-[1033px]:absolute min-[1033px]:right-0 min-[1033px]:top-0 min-[1033px]:h-auto min-[1033px]:px-10 min-[1033px]:pt-8">{progress}</div> : null}
          <div className={`flex flex-col justify-center pb-5 duration-300 animate-in slide-in-from-bottom-2 motion-reduce:animate-none min-[1033px]:flex-1 min-[1033px]:py-8 min-[1033px]:pb-16`}>
            {children}
          </div>
          {footer ? <footer className="pb-5 min-[1033px]:pb-8">{footer}</footer> : null}
        </div>
      </div>
    </main>
  );
}

/** A page title that also takes focus, so keyboards and screen readers start in the right place. */
export function AuthTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      <h1 className="text-[26px] font-bold leading-[1.1] tracking-tight min-[1033px]:text-[44px]">{children}</h1>
      {sub ? <p className="mt-1.5 text-[15px] leading-relaxed text-black/60 min-[1033px]:mt-3 min-[1033px]:text-base">{sub}</p> : null}
    </div>
  );
}
