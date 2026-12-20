"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Check, LoaderCircle, Lock, LogIn, Printer, PrinterX, X } from "lucide-react";

import { announceDownload, downloadTemplate } from "@/components/craft-app";
import { startNavigationProgress } from "@/lib/navigation/progress";
import { useMaking } from "@/lib/making/store";
import { setPrintChip } from "@/lib/print-drag/sensor";
import { closePrintDock, closePrintSignIn, dismissPrintNote, dismissPrintTip, offerPrintTip, requestPrint, usePrintDragState, type PrintDock as Dock, type PrintPayload } from "@/lib/print-drag/store";

// What drag-to-print puts on screen (the rules are in lib/print-drag): the dock a craft is dropped on, the small
// picture that follows the finger, and one line at the bottom that says how the print is going.

const picture = (payload: PrintPayload) => payload.template.thumbnailUrl ?? payload.template.galleryImages[0];

/** What the dock says for each thing a drop can do: [title, title while the card is over it, line under it, title as a button]. */
function dockWords({ verdict, payload, spends, armed }: Dock, t: ReturnType<typeof useTranslations<"printing.dock">>): { title: string; armed: string; sub: string; button: string } {
  const { name } = payload.template;
  if (verdict === "signin") return { title: t("signInTitle"), armed: t("signInArmed"), sub: armed ? t("signInSubArmed") : t("signInSub"), button: t("signInTitle") };
  if (verdict === "paid") return { title: t("paidTitle"), armed: t("plansArmed"), sub: name, button: t("seePlans") };
  if (verdict === "limit") return { title: t("limitTitle"), armed: t("plansArmed"), sub: t("limitSub"), button: t("seePlans") };
  if (verdict === "cannot") return { title: t("cannotTitle"), armed: "", sub: t("cannotSub"), button: "" };
  // People without a plan see what the drop costs before they let go.
  return { title: t("printTitle"), armed: t("printArmed"), sub: spends !== null && spends > 0 ? t("printSpends", { left: spends }) : name, button: t("print") };
}

/**
 * The dock is drawn as a printer seen from the front and a little above (the shapes are in app/globals.css): a
 * dark front panel, a top face that leans away, a sheet of paper standing in the feed slot on top, an output
 * slot along the bottom and a status light. With a card over it the sheet rises and the slot lights up, as if it
 * were about to feed; the card's picture then slides into the slot (see the "drop" state of .print-chip).
 */
function DockPanel({ dock }: { dock: Dock }) {
  const { verdict, payload, armed, pinned } = dock;
  const t = useTranslations("printing.dock");
  const words = dockWords(dock, t);
  const cannot = verdict === "cannot";
  // Left as a button after a hold: ready to be tapped.
  const button = pinned && !cannot;
  const lit = armed || button;
  const Icon = verdict === "print" ? Printer : verdict === "signin" ? LogIn : cannot ? PrinterX : Lock;
  const image = picture(payload);
  // Green: ready to print. Amber: something comes first (signing in, a plan). Red: this one cannot be printed.
  const light = cannot ? "red" : verdict === "print" ? "green" : "amber";
  const body = (
    <>
      {cannot ? null : <span aria-hidden="true" className="printer-paper" data-up={armed ? "true" : undefined}><span /></span>}
      <span aria-hidden="true" className="printer-top" data-lit={armed ? "true" : undefined}><span /></span>
      <span aria-hidden="true" className="printer-out" />
      <span aria-hidden="true" className="printer-keys"><i /><i /><i data-light={light} data-on={lit ? "true" : undefined} /></span>
      <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-colors duration-150 ${lit ? "bg-brand text-white" : cannot ? "bg-white/10 text-white/60" : "bg-white/10 text-white"}`}>
        <Icon className={`h-6 w-6 ${armed ? "animate-icon-bob" : ""}`} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-base font-semibold tracking-tight">{button ? words.button : armed ? words.armed : words.title}</span>
        <span className="block truncate text-sm text-white/65">{button ? payload.template.name : words.sub}</span>
      </span>
    </>
  );
  const look = `printer-front relative flex h-full w-full items-center gap-4 px-5 pb-2.5 pt-1 ${cannot ? "text-white/70" : "text-white"} ${armed ? "printer-armed" : ""}`;

  if (!button) return <div className={look}>{body}</div>;
  return (
    <div className="flex h-full items-stretch gap-2">
      <button type="button" aria-label={t("buttonLabel", { action: words.button, name: payload.template.name })} onClick={() => { closePrintDock(); requestPrint(payload); }} className={`${look} min-w-0 flex-1 touch-manipulation active:scale-[0.98]`}>
        {body}
        {image ? <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg ring-2 ring-white/25"><Image src={image} alt="" fill sizes="40px" className="object-cover" /></span> : null}
      </button>
      <button type="button" aria-label={t("close")} onClick={closePrintDock} className="flex w-14 shrink-0 touch-manipulation items-center justify-center rounded-[22px] bg-[#111] text-white shadow-[0_18px_50px_-12px_rgba(0,0,0,0.6)] ring-1 ring-inset ring-white/10 transition active:scale-95"><X className="h-5 w-5" strokeWidth={2.2} /></button>
    </div>
  );
}

const pillButton = "flex h-11 shrink-0 touch-manipulation items-center justify-center rounded-xl bg-white px-3.5 text-sm font-semibold text-black transition active:scale-95";

/** Keeps the pill off what must stay in reach (data-keep-clear: a craft's Download and Print buttons). Where it would lie
    over one, it moves up to just above it, and it follows as the page scrolls. */
function useKeepClear() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    const pill = el?.firstElementChild;
    if (!el || !pill) return;
    let frame = 0;
    const place = () => {
      frame = 0;
      el.style.translate = "";
      const p = pill.getBoundingClientRect();
      let lift = 0;
      for (const keep of document.querySelectorAll("[data-keep-clear]")) {
        const k = keep.getBoundingClientRect();
        if (!k.width || k.right <= p.left || k.left >= p.right || k.bottom <= p.top || k.top >= p.bottom) continue;
        lift = Math.max(lift, p.bottom - k.top + 12);
      }
      if (lift) el.style.translate = `0 ${-lift}px`;
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(place); };
    place();
    document.addEventListener("scroll", queue, { capture: true, passive: true });
    window.addEventListener("resize", queue);
    return () => { cancelAnimationFrame(frame); document.removeEventListener("scroll", queue, true); window.removeEventListener("resize", queue); };
  }, []);
  return ref;
}

function Pill({ image, icon, title, sub, children }: { image?: string | null; icon?: ReactNode; title: string; sub?: string; children?: ReactNode }) {
  const clear = useKeepClear();
  return (
    // From 1280px a craft's card is on the left, so this is at the bottom right, above the Tips button, not in the middle.
    <div ref={clear} data-print-ui="" className="pointer-events-none fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[2090] flex justify-center min-[1033px]:bottom-24 min-[1280px]:inset-x-6 min-[1280px]:justify-end">
      <div className="print-pill pointer-events-auto flex min-h-14 w-full max-w-[420px] items-center gap-3 rounded-2xl bg-black py-2 pl-2 pr-2.5 text-white shadow-[0_12px_32px_rgba(0,0,0,0.28)]">
        {image ? <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white/10"><Image src={image} alt="" fill sizes="40px" className="object-cover" /></span> : null}
        {icon ? <span className="flex h-10 w-6 shrink-0 items-center justify-center">{icon}</span> : null}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{title}</span>
          {sub ? <span className="block truncate text-xs text-white/65">{sub}</span> : null}
        </span>
        {children}
      </div>
    </div>
  );
}

function CloseNote() {
  const t = useTranslations("printing.dock");
  return <button type="button" aria-label={t("close")} onClick={dismissPrintNote} className="flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-xl text-white/80 transition active:scale-90"><X className="h-5 w-5" /></button>;
}
const closeNote = <CloseNote />;

function downloadInstead({ template, subscribed }: PrintPayload) {
  dismissPrintNote();
  void downloadTemplate(template, { quiet: true }).then((started) => { if (started === true) announceDownload(template, subscribed); });
}

function StatusPill() {
  const t = useTranslations("printing.status");
  const { jobs, note, tip, dock } = usePrintDragState();
  // The show over the page (components/making-show.tsx) already says these.
  const making = useMaking() !== null;
  if (making && (!note || note.kind === "printed")) return null;
  if (note) {
    const { payload } = note;
    const name = payload?.template.name ?? "";
    const image = payload ? picture(payload) : null;
    if (note.kind === "printed") return <Pill image={image} icon={<Check key={name} className="animate-icon-pop h-5 w-5 text-emerald-400" strokeWidth={2.6} />} title={t("printed")} sub={name} />;
    if (note.kind === "busy") return <Pill icon={<Printer className="h-5 w-5" />} title={t("busy")} sub={t("busySub")} />;
    if (note.kind === "none") return <Pill image={image} title={t("cannotPrintFiles")}>{payload ? <button type="button" onClick={() => downloadInstead(payload)} className={pillButton}>{t("downloadInstead")}</button> : null}{closeNote}</Pill>;
    if (note.kind === "load-failed") return <Pill image={image} title={t("couldNotGet", { name })}>{payload ? <button type="button" onClick={() => { dismissPrintNote(); requestPrint(payload, { first: true }); }} className={pillButton}>{t("tryAgain")}</button> : null}{closeNote}</Pill>;
    return <Pill image={image} title={t("couldNotPrint", { name })}>{payload ? <button type="button" onClick={() => downloadInstead(payload)} className={pillButton}>{t("downloadInstead")}</button> : null}{closeNote}</Pill>;
  }
  if (jobs.length) {
    const waiting = jobs.length - 1;
    return <Pill image={picture(jobs[0])} icon={<LoaderCircle className="h-5 w-5 animate-spin motion-reduce:animate-none" />} title={t("gettingReady", { name: jobs[0].template.name })} sub={waiting ? t("moreWaiting", { count: waiting }) : undefined} />;
  }
  if (tip && !dock?.open) {
    return (
      <Pill icon={<Printer className="h-5 w-5" />} title={tip === "touch" ? t("tipTouch") : t("tipMouse")}>
        <button type="button" onClick={dismissPrintTip} className={pillButton}>{t("gotIt")}</button>
      </Pill>
    );
  }
  return null;
}

/** Sits in the layout (see components/print-drag-layer.tsx), loaded once a page shows craft cards. */
export function PrintDock() {
  const { dock, signIn, say } = usePrintDragState();
  const router = useRouter();

  // Printing needs an account: the visitor goes straight to the sign-in page, which brings them back here after.
  useEffect(() => {
    if (!signIn) return;
    closePrintSignIn();
    const href = `/login?next=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`;
    startNavigationProgress(href);
    router.push(href);
  }, [signIn, router]);

  // The tip waits for the visitor to have looked around: a moment after their first scroll.
  useEffect(() => {
    let timer: number | undefined;
    const onScroll = () => {
      document.removeEventListener("scroll", onScroll, true);
      timer = window.setTimeout(offerPrintTip, 4000);
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => { document.removeEventListener("scroll", onScroll, true); window.clearTimeout(timer); };
  }, []);

  const pinned = Boolean(dock?.open && dock.pinned);
  return (
    <>
      <div aria-hidden="true" className="print-scrim" data-open={dock?.open && !dock.pinned ? "true" : undefined} />
      {/* Dragging is for the eyes and the hand; the dock only becomes something to reach when it is left as a button. */}
      <div data-print-ui="" className="print-dock" data-open={dock?.open ? "true" : undefined} data-pinned={pinned ? "true" : undefined} aria-hidden={pinned ? undefined : true}>
        {dock ? <DockPanel dock={dock} /> : null}
      </div>
      <div ref={setPrintChip} aria-hidden="true" className="print-chip">
        {/* Its picture is set by the sensor at the moment a card is picked up, with no render in between. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <span><img alt="" draggable={false} /></span>
      </div>
      <StatusPill />
      <div role="status" aria-live="polite" className="sr-only">{say}</div>
    </>
  );
}
