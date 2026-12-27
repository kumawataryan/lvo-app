"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { toast } from "@/components/ui/toast";
import type { ColoringEngine } from "@/lib/coloring/engine";
import { playTap } from "@/lib/coloring/sound";
import { TWICE_MS } from "@/lib/coloring/taps";
import { canShareFile, cannotPrintHere, printFile, printWay } from "@/lib/printing/client";

import { lexend } from "./font";
import { GrownUpCheck } from "./grown-up-check";
import { Icon } from "./icons";

const CONFETTI = ["#E23D3D", "#F9C22E", "#3FA34D", "#2F66D0", "#992BF1", "#F58BB6"];
/** Sharp enough for the largest it is shown. */
const SHOWN_SIDE = 1200;

/** "All done!": a photo of the picture, to save, to print or to send. */
export function Photo({ engine, fileName, name, onClose }: { engine: ColoringEngine; /** Without its ending. */ fileName: string; name: string; onClose: () => void }) {
  const t = useTranslations("coloring");
  const [open, setOpen] = useState(true);
  const [shown, setShown] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [saved, setSaved] = useState<"yes" | "failed" | null>(null);
  const [asking, setAsking] = useState<"print" | "share" | null>(null);
  const save = useRef<HTMLButtonElement>(null);
  const openedAt = useRef(0);
  useEffect(() => { openedAt.current = performance.now(); }, []);

  useEffect(() => {
    let gone = false, address = "";
    void (async () => {
      // A light copy to look at first, then the full picture. It has to be ready before the tap: the system's share
      // sheet only opens straight from one.
      const small = await engine.picture(SHOWN_SIDE, "image/jpeg", 0.92);
      if (gone) return;
      address = URL.createObjectURL(small);
      setShown(address);
      const full = await engine.picture();
      if (!gone) setFile(new File([full], `${fileName}.png`, { type: "image/png" }));
    })().catch(() => { if (!gone) setSaved("failed"); });
    return () => { gone = true; if (address) URL.revokeObjectURL(address); };
  }, [engine, fileName]);

  const keep = async () => {
    playTap();
    try {
      // It may be tapped before the full picture is ready.
      const picture = file ?? (await engine.picture());
      const address = URL.createObjectURL(picture), link = document.createElement("a");
      link.href = address;
      link.download = `${fileName}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(address), 60_000);
      setSaved("yes");
    } catch { setSaved("failed"); }
  };
  const share = async () => {
    if (!file) return;
    try { await navigator.share({ files: [file], title: name }); } catch { /* Closed again without sending it. */ }
  };
  const print = async () => {
    if (!file) return;
    const way = printWay(file);
    const printed = way !== "none" && (await printFile(file, name, way));
    // A share sheet that was closed again is no failure.
    if (!printed && way !== "sheet") toast.add({ title: cannotPrintHere() });
  };
  /** The system's share sheet can send the picture to anyone, so a grown-up is asked for first. iPhone and iPad print from it too. */
  const start = (what: "print" | "share") => {
    playTap();
    if (what === "share" || (file && printWay(file) === "sheet")) setAsking(what);
    else void print();
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) setOpen(false); }} onOpenChangeComplete={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Popup initialFocus={save} onClickCapture={(event) => { if (performance.now() - openedAt.current < TWICE_MS) { event.preventDefault(); event.stopPropagation(); } }} aria-label={t("photo.label")} className={`${lexend.variable} coloring-look coloring-finished`} style={{ "--ratio": engine.width / engine.height } as CSSProperties}>
          <div aria-hidden="true" className="coloring-confetti">
            {Array.from({ length: 34 }, (_, index) => <span key={index} className="ob-confetti" style={{ left: `${(index * 37) % 100}%`, background: CONFETTI[index % CONFETTI.length], animationDelay: `${0.2 + (index % 9) * 0.12}s`, "--ob-drift": `${((index % 5) - 2) * 22}px` } as CSSProperties} />)}
          </div>
          <div className="coloring-shot">
            {/* eslint-disable-next-line @next/next/no-img-element -- a picture made in this browser */}
            {shown ? <img src={shown} alt={t("photo.picture", { name })} /> : <span />}
          </div>
          <div className="coloring-shot-side">
            <Dialog.Title render={<h1 />}>{t("photo.title")}</Dialog.Title>
            <button ref={save} type="button" data-main="true" onClick={() => void keep()} className="coloring-wide"><Icon name="save" size={38} /><span aria-live="polite">{saved === "yes" ? t("photo.saved") : saved ? t("photo.failed") : t("photo.save")}</span></button>
            <button type="button" onClick={() => { playTap(); setOpen(false); }} className="coloring-wide">{t("keepColoring")}</button>
          </div>
          <div className="coloring-corner">
            <button type="button" aria-label={t("photo.print")} title={t("photo.print")} disabled={!file} onClick={() => start("print")} className="coloring-key coloring-square"><Icon name="print" size={38} /></button>
            {file && !canShareFile(file) ? null : <button type="button" aria-label={t("photo.share")} title={t("photo.share")} disabled={!file} onClick={() => start("share")} className="coloring-key coloring-square"><Icon name="share" size={38} /></button>}
          </div>
          <div aria-hidden="true" className="coloring-flash" />
          <GrownUpCheck open={asking !== null} onClose={() => setAsking(null)} onPass={() => void (asking === "print" ? print() : share())} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
