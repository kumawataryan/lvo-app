"use client";

import { useEffect, useRef, useState } from "react";
import { Check, LoaderCircle } from "lucide-react";

import { MAX_COLORING_PAGES, MAX_DRAWING_BYTES, MAX_SMALL_BYTES } from "@/lib/templates/coloring-shared";
import { ColoringProblem, drawColoring, fetchPrintable, type ColoringDrawing } from "@/lib/templates/make-coloring";

type Source = File | "saved";
type Drawn = { source: Source; count: number; pages: Array<ColoringDrawing & { address: string }>; problem: ColoringProblem | null };

/**
 * "Color online" of a craft: its printable's pages, drawn for the coloring tool as soon as the switch is on, and which of
 * them are ticked. A craft that has it already is only drawn again when its pages are to be changed.
 */
export function useColoring({ allowed, file, templateId, saved }: { /** Its main category is Coloring. */ allowed: boolean; file: File | null; /** The craft being edited. */ templateId: string | null; /** The pages that can be colored now, or null. */ saved: number[] | null }) {
  const [switched, setSwitched] = useState(Boolean(saved));
  const [changing, setChanging] = useState(false);
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  /** How often it was read again, after a problem. */
  const [retries, setRetries] = useState(0);
  /** The pages ticked or unticked by hand, for one file. */
  const [byHand, setByHand] = useState<{ source: Source | null; ticks: Record<number, boolean> }>({ source: null, ticks: {} });
  const job = useRef<Promise<ColoringDrawing[]> | null>(null);

  const on = allowed && switched;
  const source: Source | null = file ?? (templateId ? "saved" : null);
  /** Nothing to do: the pages are there and stay as they are. */
  const kept = on && !file && Boolean(saved) && !changing;
  const drawing = on && !kept ? source : null;

  useEffect(() => {
    if (!drawing) return;
    const stop = new AbortController(), addresses: string[] = [];
    const change = (next: (now: Drawn) => Drawn) => setDrawn((now) => next(now?.source === drawing ? now : { source: drawing, count: 0, pages: [], problem: null }));
    const made: ColoringDrawing[] = [];
    const run = (async () => {
      const printable = drawing === "saved" ? await fetchPrintable(templateId as string, stop.signal) : drawing;
      await drawColoring(printable, {
        signal: stop.signal,
        onCount: (count) => {
          if (count > MAX_COLORING_PAGES) throw new ColoringProblem(`Only files with up to ${MAX_COLORING_PAGES} pages can be colored online.`, true);
          change((now) => ({ ...now, count }));
        },
        onPage: (page) => {
          const address = URL.createObjectURL(page.map);
          addresses.push(address);
          made.push(page);
          change((now) => ({ ...now, pages: [...now.pages, { ...page, address }] }));
        },
      });
      return made;
    })().catch((error: unknown) => {
      if (stop.signal.aborted) throw error;
      const problem = error instanceof ColoringProblem ? error : new ColoringProblem("The printable’s pages could not be read.");
      change((now) => ({ ...now, problem }));
      throw problem;
    });
    // It is told in the form, and when saving (finish).
    run.catch(() => undefined);
    job.current = run;
    return () => { stop.abort(); job.current = null; setDrawn(null); addresses.forEach((address) => URL.revokeObjectURL(address)); };
  }, [drawing, templateId, retries]);

  const shown = drawn && drawn.source === drawing ? drawn : null;
  const ticks = byHand.source === drawing ? byHand.ticks : {};
  const ticked = (page: ColoringDrawing) => ticks[page.page] ?? (drawing === "saved" && saved ? saved.includes(page.page) : page.fits);

  return {
    on, kept, saved, shown, ticked, hasFile: Boolean(source),
    /** Switched off by hand. (A craft that leaves the category loses its pages when it is saved.) */
    off: !switched,
    toggle: () => setSwitched((value) => !value),
    tick: (page: ColoringDrawing) => setByHand({ source: drawing, ticks: { ...ticks, [page.page]: !ticked(page) } }),
    change: () => setChanging(true),
    retry: () => setRetries((times) => times + 1),
    /** The pages to store, once all are drawn. Null when nothing changes. Throws when there is nothing to color. */
    finish: async () => {
      if (!on || kept) return null;
      const made = await job.current?.catch((error: unknown) => {
        throw error instanceof ColoringProblem && !error.final ? new Error(`${error.message} Press “Try again” under “Color online”, or switch it off.`) : error;
      });
      const pages = (made ?? []).filter(ticked);
      if (!pages.length) throw new Error("Tick at least one page to color online, or switch “Color online” off.");
      const heavy = pages.find(({ drawing, small }) => drawing.size > MAX_DRAWING_BYTES || small.size > MAX_SMALL_BYTES);
      if (heavy) throw new Error(`Page ${heavy.page} has too much shading to be colored online. Untick it and save again.`);
      return pages;
    },
  };
}

const smallButton = "h-9 shrink-0 rounded-lg bg-white px-3 font-semibold text-black transition active:scale-95 disabled:text-black/30";

export function ColoringField({ coloring, busy }: { coloring: ReturnType<typeof useColoring>; /** A save is running, with the pages as they were. */ busy: boolean }) {
  const { on, kept, saved, shown, ticked, hasFile } = coloring;
  const count = shown?.count ?? 0, done = shown?.pages.length ?? 0, chosen = shown?.pages.filter(ticked).length ?? 0;
  return (
    <div className="rounded-xl bg-[#f2f2f2]">
      <button type="button" role="switch" aria-checked={on} disabled={busy} onClick={coloring.toggle} className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm font-medium">
        <span>Color online<span className="mt-0.5 block text-xs font-normal text-black/55">Kids can also color it on the site. Free templates open for everyone, paid ones ask for a subscription.</span></span>
        <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-black/15"}`}>
          <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${on ? "left-6" : "left-1"}`} />
        </span>
      </button>
      {on ? (
        <div className="border-t border-black/[0.06] px-4 py-3 text-xs text-black/60">
          {kept ? (
            <div className="flex items-center justify-between gap-3">
              <p>{saved?.length === 1 ? "1 page can be colored online." : `${saved?.length} pages can be colored online.`}</p>
              <button type="button" disabled={busy} onClick={coloring.change} className={smallButton}>Change pages</button>
            </div>
          ) : !hasFile ? <p>Choose the printable above, and its pages show here.</p>
            : shown?.problem ? (
              <div className="flex items-center justify-between gap-3">
                <p role="alert" className="text-red-700">{shown.problem.message}</p>
                {shown.problem.final ? null : <button type="button" disabled={busy} onClick={coloring.retry} className={smallButton}>Try again</button>}
              </div>
            ) : (
              <>
                <p className="leading-5">Each color is a part kids can fill. Tick the pages to color, not covers or instructions.</p>
                <p aria-live="polite" className="mt-2 flex items-center gap-1.5 font-medium text-black/75">
                  {!count || done < count ? <><LoaderCircle aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />{count ? `Reading page ${done + 1} of ${count}…` : "Opening the printable…"}</> : `${chosen} of ${count} ${count === 1 ? "page" : "pages"} to color`}
                </p>
                <ul className="mt-2.5 grid max-h-[60dvh] grid-cols-3 gap-2.5 overflow-y-auto p-0.5 sm:grid-cols-4">
                  {Array.from({ length: count }, (_, index) => {
                    const page = shown?.pages[index], chosenPage = page ? ticked(page) : false;
                    return (
                      <li key={index}>
                        <button type="button" disabled={!page || busy} aria-pressed={chosenPage} aria-label={`Page ${index + 1}`} onClick={() => { if (page) coloring.tick(page); }} className={`relative block aspect-[3/4] w-full overflow-hidden rounded-xl bg-white ring-2 transition active:scale-95 ${chosenPage ? "ring-brand" : "ring-black/10"}`}>
                          {/* eslint-disable-next-line @next/next/no-img-element -- a picture made in this browser */}
                          {page ? <img src={page.address} alt="" className={`h-full w-full object-contain ${chosenPage ? "" : "opacity-45"}`} /> : <span aria-hidden="true" className="absolute inset-0 animate-pulse bg-black/5" />}
                          {page ? <span aria-hidden="true" className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full text-white ${chosenPage ? "bg-brand" : "border-2 border-white bg-black/30"}`}>{chosenPage ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}</span> : null}
                          <span aria-hidden="true" className="absolute bottom-1.5 left-1.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-semibold text-white">{index + 1}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
        </div>
      ) : null}
    </div>
  );
}
