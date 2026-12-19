"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Check, Download, LoaderCircle, Lock, Printer, Share2, X } from "lucide-react";

import { downloadTemplate, loadPrintableFile, mapPublishedTemplate, type Template } from "@/components/craft-app";
import { ShareLinkGrid } from "@/components/share-options";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { toast } from "@/components/ui/toast";
import { localizeHref, type Locale } from "@/i18n/config";
import { fetchInvite } from "@/lib/invites/client";
import { hasSession } from "@/lib/supabase/lazy";
import { closeDownloadLimit, openDownloadLimit, useDownloadQuota } from "@/lib/downloads/quota-client";
import { printFile, printNeedsTap, printWay, type PrintWay } from "@/lib/printing/client";
import { fetchSet } from "@/lib/sets/client";
import type { TemplateSetDetail } from "@/lib/sets/types";

type Mode = "download" | "print";
// Where each craft is in the queue: not started, on its way, finished, or could not be done.
type Step = "waiting" | "working" | "done" | "failed";

const wait = (milliseconds: number) => new Promise<void>((resolve) => window.setTimeout(resolve, milliseconds));

/**
 * A set, opened over the page it was tapped on. Its crafts sit in a four-column grid to tick: the ticked ones are
 * downloaded or printed one after the other, so the browser never has to deal with a pile of files at once.
 */
export function SetSheet({ slug, name, count, subscribed, onClose }: { slug: string; name: string; count: number; subscribed: boolean; onClose: () => void }) {
  const t = useTranslations("sets");
  const locale = useLocale() as Locale;
  const [set, setSet] = useState<TemplateSetDetail | null | undefined>(undefined);
  useEffect(() => {
    const controller = new AbortController();
    fetchSet(slug, controller.signal).then(setSet).catch((error: unknown) => { if ((error as { name?: string }).name !== "AbortError") setSet(null); });
    return () => controller.abort();
  }, [slug]);
  // The link to send, once Share was tapped. The sheet keeps its crafts underneath, so a running download goes on.
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const share = async () => {
    if (preparing) return;
    setPreparing(true);
    // A signed-in person's link carries their invite code, so friends who join from it count. It works without one too.
    const code = hasSession() ? await fetchInvite().then((invite) => invite.code).catch(() => null) : null;
    setPreparing(false);
    setShareUrl(`${window.location.origin}${localizeHref(`/sets/${slug}`, locale)}${code ? `?ref=${code}` : ""}`);
  };

  return (
    <Drawer open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DrawerContent widthClassName="max-w-[520px]">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <DrawerTitle className="text-xl font-semibold tracking-tight">{name}</DrawerTitle>
            <DrawerDescription className="mt-1 text-sm text-black/60">{shareUrl ? t("shareThisSet") : t("sheetHint")}</DrawerDescription>
          </div>
          {shareUrl
            ? <button type="button" onClick={() => setShareUrl(null)} className="h-11 shrink-0 rounded-xl bg-[#f2f2f2] px-4 text-sm font-semibold transition active:scale-95">{t("back")}</button>
            : <button type="button" aria-label={t("shareSet", { name })} title={t("share")} disabled={preparing} onClick={() => void share()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f2f2f2] transition active:scale-95">{preparing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}</button>}
        </div>
        {shareUrl ? <div className="mt-5"><ShareLinkGrid variant="sheet" onClose={() => setShareUrl(null)} link={{ url: shareUrl, name, title: t("shareTitle", { name, count }), image: set?.covers[0] }} /></div> : null}
        <div className={shareUrl ? "hidden" : undefined}>
        {set === undefined ? <SheetSkeleton count={count} /> : set ? <SheetBody set={set} subscribed={subscribed} onClose={onClose} /> : <p className="py-10 text-center text-sm text-black/60">{t("openFailed")}</p>}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

function SheetSkeleton({ count }: { count: number }) {
  return (
    <div aria-hidden="true" className="mt-4 grid grid-cols-4 gap-2">
      {Array.from({ length: Math.min(Math.max(count, 4), 12) }, (_, index) => <span key={index} className="aspect-[3/4] animate-pulse rounded-xl bg-[#f2f2f2]" />)}
    </div>
  );
}

function SheetBody({ set, subscribed, onClose }: { set: TemplateSetDetail; subscribed: boolean; onClose: () => void }) {
  const t = useTranslations("sets");
  const crafts = useMemo(() => set.items.map(mapPublishedTemplate), [set]);
  const quota = useDownloadQuota(!subscribed);

  // A craft can be picked when its file exists and the visitor may have it: everything for subscribers, the free ones otherwise.
  const locked = (craft: Template) => !subscribed && !craft.isFree;
  const pickable = (craft: Template) => craft.hasPrintable && !locked(craft);
  const [picked, setPicked] = useState<Set<string>>(() => new Set(crafts.filter(pickable).map((craft) => craft.id)));
  const [steps, setSteps] = useState<Record<string, Step>>({});
  const [running, setRunning] = useState<Mode | null>(null);
  const [summary, setSummary] = useState<{ text: string; failed: boolean } | null>(null);
  const stopRef = useRef(false);
  // Where printing has to start from a tap (the system's sheet on phones, a new tab in some computer browsers),
  // the loaded file waits here for it.
  const [ready, setReady] = useState<{ craft: Template; file: File; way: PrintWay } | null>(null);
  const answerRef = useRef<((printed: boolean) => void) | null>(null);
  const skippedRef = useRef(0);
  const answer = (printed: boolean) => { answerRef.current?.(printed); answerRef.current = null; setReady(null); };
  // Closing the sheet while the queue runs stops it after the file that is on its way.
  useEffect(() => () => { stopRef.current = true; answerRef.current?.(false); }, []);

  const selectable = crafts.filter(pickable);
  const allPicked = selectable.length > 0 && selectable.every((craft) => picked.has(craft.id));
  const chosen = crafts.filter((craft) => picked.has(craft.id));
  // Free accounts have only a few downloads a day, so only that many are queued; the rest stay for tomorrow.
  const allowance = subscribed || !quota ? Infinity : quota.left;

  const toggle = (craft: Template) => {
    if (running) return;
    if (locked(craft)) { onClose(); openDownloadLimit("paid"); return; }
    if (!pickable(craft)) return;
    setSummary(null);
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(craft.id)) next.delete(craft.id); else next.add(craft.id);
      return next;
    });
  };

  const run = async (mode: Mode) => {
    if (running) return;
    const queue = chosen.filter((craft) => (mode === "print" ? craft.canPrint : true)).slice(0, allowance);
    if (!queue.length) {
      if (!subscribed && quota?.left === 0) { onClose(); openDownloadLimit("limit"); }
      return;
    }
    stopRef.current = false;
    skippedRef.current = 0;
    setSummary(null);
    setRunning(mode);
    setSteps(Object.fromEntries(queue.map((craft) => [craft.id, "waiting" as Step])));
    let finished = 0;
    let limit = false;
    let unsupported = false;
    // Each file is loaded, then printed in the way this device can (see lib/printing/client.ts). Where that needs
    // a tap, the visitor taps to print it, or skips it.
    const printOne = async (craft: Template): Promise<boolean | "limit"> => {
      const file = await loadPrintableFile(craft);
      if (file === "limit") return "limit";
      if (!file || stopRef.current) return false;
      const way = printWay(file);
      if (way === "none") { unsupported = true; return false; }
      if (!printNeedsTap(way)) return printFile(file, craft.name, way);
      setReady({ craft, file, way });
      return new Promise<boolean>((resolve) => { answerRef.current = resolve; });
    };
    for (const craft of queue) {
      if (stopRef.current) break;
      setSteps((current) => ({ ...current, [craft.id]: "working" }));
      const outcome = mode === "download" ? await downloadTemplate(craft, { quiet: true }) : await printOne(craft);
      // A browser that cannot print one file cannot print the rest either.
      if (unsupported) { setSteps((current) => ({ ...current, [craft.id]: "failed" })); break; }
      if (outcome === "limit") { limit = true; setSteps((current) => ({ ...current, [craft.id]: "failed" })); break; }
      if (outcome === true) finished += 1;
      setSteps((current) => ({ ...current, [craft.id]: outcome === true ? "done" : "failed" }));
      // A short pause, so the browser treats the files as separate downloads and each print dialog has closed.
      await wait(mode === "download" ? 700 : 1000);
    }
    setRunning(null);
    setReady(null);
    const failed = queue.length - finished - skippedRef.current;
    if (finished) {
      setSummary({ text: t(mode === "download" ? "downloaded" : "sentToPrint", { count: finished }), failed: false });
      if (mode === "download") toast.add({ title: t("downloadsFinished", { count: finished }), data: { image: crafts[0]?.thumbnailUrl ?? undefined } });
    }
    else if (unsupported) setSummary({ text: t("browserCantPrint"), failed: true });
    else if (failed && !limit && !stopRef.current) setSummary({ text: t(mode === "print" ? "printFailed" : "downloadFailed"), failed: true });
    if (limit) { closeDownloadLimit(); openDownloadLimit("limit"); }
  };

  const doneCount = Object.values(steps).filter((step) => step === "done" || step === "failed").length;
  const total = Object.keys(steps).length;
  const buttonClass = "flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl text-sm font-semibold transition active:scale-[0.98] disabled:opacity-50";

  return (
    <>
      <div className="mt-4 flex items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm font-medium text-black/70">{selectable.length ? t("selected", { picked: picked.size, total: selectable.length }) : t("craftsInSet")}</p>
        <button type="button" disabled={Boolean(running) || !selectable.length} onClick={() => setPicked(allPicked ? new Set() : new Set(selectable.map((craft) => craft.id)))} className="h-9 rounded-lg px-3 text-sm font-semibold text-brand transition active:scale-95 disabled:opacity-50">
          {allPicked ? t("clear") : t("selectAll")}
        </button>
      </div>

      <ul className="mt-2 grid max-h-[44dvh] grid-cols-4 gap-2 overflow-y-auto overscroll-contain">
        {crafts.map((craft) => {
          const image = craft.thumbnailUrl ?? craft.galleryImages[0];
          const isLocked = locked(craft);
          const on = picked.has(craft.id);
          const step = steps[craft.id];
          return (
            <li key={craft.id}>
              <button
                type="button"
                aria-pressed={isLocked || !craft.hasPrintable ? undefined : on}
                aria-label={isLocked ? t("craftForSubscribers", { name: craft.name }) : !craft.hasPrintable ? t("craftNotReady", { name: craft.name }) : craft.name}
                onClick={() => toggle(craft)}
                className={`relative block aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#f2eee8] transition active:scale-95 ${!craft.hasPrintable ? "opacity-40" : ""}`}
              >
                {image ? <Image src={image} alt="" fill sizes="(max-width: 520px) 22vw, 110px" className={`object-cover ${isLocked ? "opacity-60" : ""}`} /> : null}
                {on ? <span aria-hidden="true" className="absolute inset-0 rounded-xl border-[2px] border-brand" /> : null}
                {/* The tick at the top corner. A lock stands in for it on crafts that need a plan. */}
                <span aria-hidden="true" className={`absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full text-white ${on ? "bg-brand" : isLocked ? "bg-black/60" : "border-2 border-white bg-black/25"}`}>
                  {on ? <Check className="h-3 w-3" strokeWidth={3} /> : isLocked ? <Lock className="h-3 w-3" /> : null}
                </span>
                {step ? (
                  <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-black/45 text-white">
                    {step === "working" ? <LoaderCircle className="h-6 w-6 animate-spin" /> : step === "done" ? <Check className="h-7 w-7 text-emerald-300" strokeWidth={3} /> : step === "failed" ? <X className="h-6 w-6 text-red-300" strokeWidth={3} /> : <span className="text-xs font-semibold">{t("stepNext")}</span>}
                  </span>
                ) : null}
                {step ? <span className="sr-only">{t(step === "working" ? "stepWorking" : step === "done" ? "stepDone" : step === "failed" ? "stepFailed" : "stepWaiting")}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>

      {!subscribed && quota ? (
        <p className="mt-3 text-xs text-black/60">
          {t("freeLeft", { count: Math.max(quota.left, 0) })}{" "}
          <Link prefetch={false} href="/subscription" onClick={onClose} className="font-semibold text-brand underline-offset-2 hover:underline">{t("getMore")}</Link>
        </p>
      ) : null}

      {running ? (
        <div className="mt-4 rounded-2xl bg-[#f2f2f2] p-3">
          <p aria-live="polite" className="text-sm font-semibold">{t("progress", { mode: running, current: Math.min(doneCount + 1, total), total })}</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10"><div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${(doneCount / Math.max(total, 1)) * 100}%` }} /></div>
          {ready ? (
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => { const { file, craft, way } = ready; void printFile(file, craft.name, way).then(answer); }} className="flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-3 text-sm font-semibold text-white transition active:scale-[0.98]"><Printer className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="truncate">{t("printCraft", { name: ready.craft.name })}</span></button>
              <button type="button" onClick={() => { skippedRef.current += 1; answer(false); }} className="h-12 shrink-0 rounded-xl bg-white px-4 text-sm font-semibold transition active:scale-[0.98]">{t("skip")}</button>
            </div>
          ) : null}
          <button type="button" onClick={() => { stopRef.current = true; answer(false); }} className="mt-3 h-10 w-full rounded-xl bg-white text-sm font-semibold transition active:scale-[0.98]">{ready ? t("stop") : t("stopAfterThis")}</button>
        </div>
      ) : !subscribed && !selectable.length ? (
        <Link prefetch={false} href="/subscription" onClick={onClose} className={`${buttonClass} mt-4 w-full bg-brand text-white`}>{t("subscribeToDownload")}</Link>
      ) : (
        <div className="mt-4">
          {summary ? <p aria-live="polite" className={`mb-2 text-center text-sm font-medium ${summary.failed ? "text-red-700" : "text-emerald-700"}`}>{summary.text}</p> : null}
          <div className="flex gap-2">
            <button type="button" disabled={!chosen.length} onClick={() => void run("download")} className={`${buttonClass} bg-brand text-white`}>
              <Download className="h-5 w-5" aria-hidden="true" />{t("download", { count: chosen.length })}
            </button>
            <button type="button" disabled={!chosen.some((craft) => craft.canPrint)} onClick={() => void run("print")} className={`${buttonClass} bg-[#f2f2f2] text-black`}>
              <Printer className="h-5 w-5" aria-hidden="true" />{t("print", { count: chosen.filter((craft) => craft.canPrint).length })}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
