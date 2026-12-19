"use client";

import { useEffect, useRef, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, ChevronRight, FileCheck2, FolderHeart, /* Gift (hidden invite tip), */ History, Layers, Printer, Share2, SlidersHorizontal, Smartphone, Smile, type LucideIcon } from "lucide-react";

import { useSignedInHint } from "@/components/phone-hint";
import { TipScene, type SceneName } from "@/components/tip-scenes";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { FREE_DAILY_DOWNLOADS } from "@/lib/downloads/quota-shared";
// INVITE FEATURE HIDDEN (see docs/invite-discount-plan.md): uncomment to bring it back.
// import { INVITE_BONUS } from "@/lib/invites/shared";
import { startNavigationProgress } from "@/lib/navigation/progress";

type Tip = {
  id: SceneName;
  icon: LucideIcon;
  title: string;
  /** One line in the list. */
  short: string;
  steps: string[];
  /** Something worth knowing that is not a step. */
  note?: string;
  /** Where to try it. `account`: signed-out visitors are sent through sign-up first. */
  go?: { label: string; href: string; account?: boolean };
};

type Device = { /** A mouse rather than a finger. */ mouse: boolean; ios: boolean; installed: boolean };

function readDevice(): Device {
  return {
    mouse: window.matchMedia("(hover: hover) and (pointer: fine)").matches,
    ios: /iPhone|iPad|iPod/.test(navigator.userAgent),
    installed: window.matchMedia("(display-mode: standalone)").matches,
  };
}

/** Every tip, in the words that fit the device. Change the texts in messages/<language>/tips.json when the feature they describe changes. */
function tipsFor({ mouse, ios, installed }: Device, t: ReturnType<typeof useTranslations<"tips">>): Tip[] {
  const device = mouse ? "mouse" : "touch";
  const system = ios ? "ios" : "other";
  return [
    {
      id: "print", icon: Printer, title: t("print.title", { device }), short: t("print.short"),
      steps: [t("print.step1", { device }), t("print.step2", { device }), t("print.step3", { device })],
      note: t("print.note"),
      go: { label: t("print.go"), href: "/" },
    },
    {
      id: "pages", icon: FileCheck2, title: t("pages.title"), short: t("pages.short"),
      steps: [t("pages.step1"), t("pages.step2", { device }), t("pages.step3")],
      note: t("pages.note"),
    },
    {
      id: "child", icon: Smile, title: t("child.title"), short: t("child.short"),
      steps: [t("child.step1"), t("child.step2"), t("child.step3", { device })],
      go: { label: t("child.go"), href: "/kids/new", account: true },
    },
    {
      id: "find", icon: SlidersHorizontal, title: t("find.title"), short: t("find.short"),
      steps: [t("find.step1"), t("find.step2"), t("find.step3")],
      go: { label: t("find.go"), href: "/" },
    },
    {
      id: "save", icon: FolderHeart, title: t("save.title"), short: t("save.short"),
      steps: [t("save.step1", { device }), t("save.step2"), t("save.step3")],
      go: { label: t("save.go"), href: "/saved", account: true },
    },
    {
      id: "share", icon: Share2, title: t("share.title"), short: t("share.short"),
      steps: [t("share.step1"), t("share.step2"), t("share.step3")],
      note: t("share.note"),
      go: { label: t("share.go"), href: "/saved", account: true },
    },
    {
      id: "sets", icon: Layers, title: t("sets.title"), short: t("sets.short"),
      steps: [t("sets.step1"), t("sets.step2"), t("sets.step3")],
      note: t("sets.note", { count: FREE_DAILY_DOWNLOADS }),
      go: { label: t("sets.go"), href: "/sets" },
    },
    {
      id: "again", icon: History, title: t("again.title"), short: t("again.short"),
      steps: [t("again.step1"), t("again.step2"), t("again.step3")],
      go: { label: t("again.go"), href: "/saved?tab=downloads", account: true },
    },
    // INVITE FEATURE HIDDEN (see docs/invite-discount-plan.md): uncomment to bring it back, and add its texts
    // ("invite": title, short, step1–3, go) to messages/en/tips.json and messages/es/tips.json.
    // {
    //   id: "invite", icon: Gift, title: t("invite.title"), short: t("invite.short", { count: INVITE_BONUS }),
    //   steps: [t("invite.step1"), t("invite.step2"), t("invite.step3", { count: INVITE_BONUS })],
    //   go: { label: t("invite.go"), href: "/profile", account: true },
    // },
    ...(mouse || installed ? [] : [{
      id: "install", icon: Smartphone, title: t("install.title"), short: t("install.short"),
      steps: [t("install.step1", { system }), t("install.step2", { system }), t("install.step3", { system })],
    } satisfies Tip]),
  ];
}

/** The list of tips, and one tip at a time with a small moving picture and its steps. */
export function TipsSheet({ onClose }: { onClose: () => void }) {
  const signedIn = useSignedInHint();
  const pathname = usePathname();
  const t = useTranslations("tips");
  const [device] = useState(readDevice);
  const tips = tipsFor(device, t);
  const [at, setAt] = useState<number | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const tip = at === null ? null : tips[at];

  // Each view starts at its top, and is read out from its title.
  const turned = useRef(false);
  const show = (next: number | null) => { turned.current = true; setAt(next); };
  useEffect(() => {
    if (!turned.current) return;
    titleRef.current?.focus({ preventScroll: true });
    titleRef.current?.closest('[role="dialog"]')?.scrollTo({ top: 0 });
  }, [at]);

  const href = tip?.go ? (tip.go.account && !signedIn ? `/login?next=${encodeURIComponent(tip.go.href)}` : tip.go.href) : null;
  const primary = "flex h-12 min-w-0 flex-1 items-center justify-center rounded-xl bg-black px-4 text-sm font-semibold text-white transition active:scale-[0.99]";
  const quiet = "flex h-12 min-w-0 flex-1 items-center justify-center rounded-xl bg-[#f2f2f2] px-4 text-sm font-semibold transition active:scale-[0.99]";

  return (
    <Drawer open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DrawerContent>
        {tip && at !== null ? (
          <>
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => show(null)} className="-ml-2 flex h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-black/70 transition active:scale-95"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t("allTips")}</button>
              <span className="text-xs tabular-nums text-black/55">{t("position", { current: at + 1, total: tips.length })}</span>
            </div>
            <TipScene key={tip.id} name={tip.id} />
            <DrawerTitle ref={titleRef} tabIndex={-1} className="mt-5 text-xl font-semibold tracking-tight outline-none">{tip.title}</DrawerTitle>
            <ol className="mt-3 space-y-2.5">
              {tip.steps.map((step, index) => (
                <li key={step} className="flex gap-3 text-sm leading-6 text-black/75">
                  <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">{index + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
            {tip.note ? <p className="mt-4 text-xs leading-5 text-black/60">{tip.note}</p> : null}
            <div className="mt-5 flex gap-2">
              {tip.go && href ? <Link prefetch={false} href={href} onClick={(event) => { if (href === pathname) event.preventDefault(); else startNavigationProgress(href); onClose(); }} className={primary}>{tip.go.label}</Link> : null}
              {at + 1 < tips.length
                ? <button type="button" onClick={() => show(at + 1)} className={tip.go ? quiet : primary}>{t("nextTip")}</button>
                : <button type="button" onClick={onClose} className={tip.go ? quiet : primary}>{t("done")}</button>}
            </div>
          </>
        ) : (
          <>
            <DrawerTitle ref={titleRef} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">{t("title")}</DrawerTitle>
            <DrawerDescription className="mt-1 text-sm text-black/60">{t("description")}</DrawerDescription>
            <ul className="-mx-2 mt-3">
              {tips.map(({ id, icon: Icon, title, short }, index) => (
                <li key={id}>
                  <button type="button" onClick={() => show(index)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-black/[0.04] active:scale-[0.99]">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f2f2f2]"><Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" /></span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{title}</span><span className="mt-0.5 block text-xs text-black/60">{short}</span></span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-black/30" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </DrawerContent>
    </Drawer>
  );
}
