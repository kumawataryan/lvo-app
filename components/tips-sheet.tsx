"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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

/** Every tip, in the words that fit the device. Change these when the feature they describe changes. */
function tipsFor({ mouse, ios, installed }: Device): Tip[] {
  return [
    {
      id: "print", icon: Printer, title: mouse ? "Drag a craft to print it" : "Hold a craft to print it", short: "The quickest way to print",
      steps: mouse
        ? ["Press a craft and drag it. A printer appears at the bottom of the screen.", "Drop the craft on the printer.", "Your print window opens. Choose your printer and press Print."]
        : ["Press and hold a craft until a printer appears at the bottom.", "Slide the craft onto the printer. Or just let go, then tap Print.", "Choose your printer on the next screen."],
      note: "You can also open a craft and press its print button.",
      go: { label: "Try it on a craft", href: "/" },
    },
    {
      id: "pages", icon: FileCheck2, title: "Print only the pages you want", short: "Save paper and ink",
      steps: ["Print a craft as usual. If it lets you choose, its pages appear.", `${mouse ? "Click" : "Tap"} a page to leave it out, or to put it back.`, "Press Print, or save just those pages."],
      note: "Only some crafts ask this. The others print all their pages.",
    },
    {
      id: "child", icon: Smile, title: "See crafts for your child’s age", short: "Add your child once",
      steps: ["Add your child’s first name and birth year.", "Their picture appears at the top of the home page.", `${mouse ? "Click" : "Tap"} it to see only crafts that suit them. Do it again to see everything.`],
      go: { label: "Add your child", href: "/kids/new", account: true },
    },
    {
      id: "find", icon: SlidersHorizontal, title: "Find the right craft", short: "Filter by age, type and difficulty",
      steps: ["On the home page, use the row of buttons above the crafts.", "Pick an age, a category or a difficulty. You can use several together.", "Press the ✕ at the start of the row to clear them."],
      go: { label: "See crafts", href: "/" },
    },
    {
      id: "save", icon: FolderHeart, title: "Save crafts for later", short: "Keep them in collections",
      steps: [mouse ? "Point at a craft, or open it, and press the bookmark." : "Open a craft and tap the bookmark.", "Choose a collection, or make a new one, such as “Rainy days”.", "Find them all on your Saved page."],
      go: { label: "Open Saved", href: "/saved", account: true },
    },
    {
      id: "share", icon: Share2, title: "Share a collection", short: "Send one link to friends or parents",
      steps: ["Open one of your collections and press the share button.", "Press Create link, then send it.", "To end it, open the same screen and press Stop sharing."],
      note: "Friends see the crafts, never your name or your children’s details.",
      go: { label: "My collections", href: "/saved", account: true },
    },
    {
      id: "sets", icon: Layers, title: "Print a whole set", short: "Crafts that go together",
      steps: ["Open a set.", "Untick any crafts you don’t want.", "Press Download or Print. They come one by one."],
      note: `On a free account, each craft uses one of your ${FREE_DAILY_DOWNLOADS} free downloads a day.`,
      go: { label: "See the sets", href: "/sets" },
    },
    {
      id: "again", icon: History, title: "Get a craft again", short: "Without using a free download",
      steps: ["Open your Saved page and choose Downloads.", "Find the craft you had before.", "Download or print it again."],
      go: { label: "Open Downloads", href: "/saved?tab=downloads", account: true },
    },
    // INVITE FEATURE HIDDEN (see docs/invite-discount-plan.md): uncomment to bring it back.
    // {
    //   id: "invite", icon: Gift, title: "Invite a friend", short: `${INVITE_BONUS} extra free downloads`,
    //   steps: ["Open your profile and press Invite a friend.", "Send them your link.", `When they join, they get ${INVITE_BONUS} extra free downloads. On a free account, so do you.`],
    //   go: { label: "Open my profile", href: "/profile", account: true },
    // },
    ...(mouse || installed ? [] : [{
      id: "install", icon: Smartphone, title: "Put Lovely on your phone", short: "Open it like an app",
      steps: ios
        ? ["Tap the Share button in your browser.", "Choose Add to Home Screen.", "Tap Add. Lovely now sits with your apps."]
        : ["Open your browser’s menu (the three dots).", "Choose Add to Home screen, or Install app.", "Lovely now sits with your apps."],
    } satisfies Tip]),
  ];
}

/** The list of tips, and one tip at a time with a small moving picture and its steps. */
export function TipsSheet({ onClose }: { onClose: () => void }) {
  const signedIn = useSignedInHint();
  const pathname = usePathname();
  const [tips] = useState(() => tipsFor(readDevice()));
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

  const href = tip?.go ? (tip.go.account && !signedIn ? `/login?join=1&next=${encodeURIComponent(tip.go.href)}` : tip.go.href) : null;
  const primary = "flex h-12 min-w-0 flex-1 items-center justify-center rounded-xl bg-black px-4 text-sm font-semibold text-white transition active:scale-[0.99]";
  const quiet = "flex h-12 min-w-0 flex-1 items-center justify-center rounded-xl bg-[#f2f2f2] px-4 text-sm font-semibold transition active:scale-[0.99]";

  return (
    <Drawer open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DrawerContent>
        {tip && at !== null ? (
          <>
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => show(null)} className="-ml-2 flex h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold text-black/70 transition active:scale-95"><ArrowLeft className="h-4 w-4" aria-hidden="true" />All tips</button>
              <span className="text-xs tabular-nums text-black/55">{at + 1} of {tips.length}</span>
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
                ? <button type="button" onClick={() => show(at + 1)} className={tip.go ? quiet : primary}>Next tip</button>
                : <button type="button" onClick={onClose} className={tip.go ? quiet : primary}>Done</button>}
            </div>
          </>
        ) : (
          <>
            <DrawerTitle ref={titleRef} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">Tips</DrawerTitle>
            <DrawerDescription className="mt-1 text-sm text-black/60">Short guides to what you can do here.</DrawerDescription>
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
