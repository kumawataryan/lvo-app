"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";

import { endMaking, type Making } from "@/lib/making/store";

// What shows while a craft is on its way: a printer feeds out the craft's own page as the file loads, or the page
// slides into a folder when the download starts. The shapes and movement are in app/globals.css (.mk-…).

/** How long it stays after the end. */
const STAY = 2600;

function words({ kind, phase, name }: Making, t: ReturnType<typeof useTranslations<"making">>): [string, string] {
  if (kind === "print") return [t(phase === "done" ? "printDone" : phase === "ready" ? "printReady" : "printWorking"), name];
  return phase === "done" ? [t("downloadDone"), t("downloadDoneHint")] : [t("downloadWorking"), name];
}

export function MakingShow({ making, aside }: { making: Making; /** Another sheet needs the screen. */ aside: boolean }) {
  const t = useTranslations("making");
  const { id, kind, phase, image, progress } = making;
  const root = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);
  const finished = phase !== "working";
  const done = phase === "done";

  // The page follows the file. While nothing is known about the file it creeps on, slower and slower, and only
  // arrives when the file does.
  const target = useRef({ progress: 0, finished: false });
  useEffect(() => { target.current = { progress, finished }; }, [progress, finished]);
  useEffect(() => {
    const started = performance.now();
    let shown = 0;
    let frame = 0;
    const draw = (now: number) => {
      const { progress: real, finished: all } = target.current;
      const goal = all ? 1 : Math.max(0.12 + real * 0.8, 0.7 * (1 - Math.exp((started - now) / 5000)));
      shown += (goal - shown) * (all ? 0.14 : 0.06);
      if (all && shown > 0.995) shown = 1;
      root.current?.style.setProperty("--p", shown.toFixed(4));
      if (shown < 1) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  // Leaves by itself.
  useEffect(() => {
    if (!done || aside) return;
    const timer = window.setTimeout(() => setLeaving(true), STAY);
    return () => window.clearTimeout(timer);
  }, [done, aside]);
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => endMaking(id), 240);
    return () => window.clearTimeout(timer);
  }, [leaving, id]);

  const [title, sub] = words(making, t);
  const page = <span className="mk-sheet"><span className="mk-picture">{image ? <Image src={image} alt="" fill sizes="128px" className="object-cover" /> : <span className="mk-lines" />}</span></span>;

  return (
    <div data-print-ui="" data-making={kind} data-leaving={leaving || undefined} className={`making-show ${aside ? "invisible" : ""}`}>
      <div ref={root} data-phase={phase} className="mk-card">
        <div aria-hidden="true" className="mk-scene">
          {kind === "print" ? (
            <>
              <span className="mk-out">{page}</span>
              <span className="mk-printer"><span className="mk-feed" /><span className="mk-body"><span className="mk-light" /></span><span className="mk-slot" /></span>
            </>
          ) : (
            <span className="mk-folder"><span className="mk-back" /><span className="mk-page">{page}</span><span className="mk-front" /></span>
          )}
          {done ? <span className="mk-tick"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span> : null}
        </div>
        <div className="p-5 min-[1033px]:p-4">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p role="status" className="truncate text-lg font-semibold tracking-tight min-[1033px]:text-base">{title}</p>
              <p className="truncate text-sm text-black/60 min-[1033px]:text-[13px]">{sub}</p>
            </div>
            <button type="button" aria-label={t("hide")} onClick={() => setLeaving(true)} className="flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-xl bg-[#f2f2f2] transition active:scale-90"><X className="h-5 w-5" aria-hidden="true" /></button>
          </div>
          <span aria-hidden="true" className="mk-bar mt-4 min-[1033px]:mt-3"><span /></span>
        </div>
      </div>
    </div>
  );
}
