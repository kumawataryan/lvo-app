"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Download, LoaderCircle, Printer } from "lucide-react";

import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { toast } from "@/components/ui/toast";
import { printWay, type PrintWay } from "@/lib/printing/client";
import { answerPageChoice, type PageChoice } from "@/lib/printing/page-choice";
import { openPdf, type OpenPdf } from "@/lib/printing/pdf-pages";

/** What happens after Print on this device, for people who do not print often. */
const NEXT_STEP: Record<PrintWay, string | null> = {
  dialog: "Next, your print window opens. Choose your printer and press Print.",
  page: "Next, your print screen opens. Choose your printer at the top and tap the print button.",
  sheet: "Next, a list opens. Choose Print, then your printer.",
  open: "Next, your pages open in a new tab. Press the print button there.",
  none: "This browser can’t print. Save the pages, then print them from your files or send them to a print shop.",
};

/** Shows every page of a craft's PDF, all ticked, so only the wanted ones are printed or saved. */
export function PagePicker({ choice }: { choice: PageChoice }) {
  const { file, name } = choice;
  const pdfRef = useRef<OpenPdf | null>(null);
  const [pictures, setPictures] = useState<Array<string | null>>([]);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState<"print" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const way = printWay(file);

  useEffect(() => {
    let active = true;
    const urls: string[] = [];
    void (async () => {
      try {
        const pdf = await openPdf(file);
        if (!active) return void pdf.close();
        pdfRef.current = pdf;
        // One page: nothing to choose, so it goes straight to printing.
        if (pdf.count === 1) { answerPageChoice(choice, file); return; }
        setPictures(Array.from({ length: pdf.count }, () => null));
        setPicked(new Set(Array.from({ length: pdf.count }, (_, index) => index)));
        // One after the other, so a phone never holds more than one drawn page in memory.
        for (let index = 0; active && index < pdf.count; index++) {
          const picture = await pdf.thumbnail(index).catch(() => null);
          if (!active) return;
          if (!picture) continue;
          const url = URL.createObjectURL(picture);
          urls.push(url);
          setPictures((current) => current.map((item, at) => (at === index ? url : item)));
        }
      } catch {
        // A file that cannot be read here is still printed whole, as it would be without the picker.
        if (active) answerPageChoice(choice, file);
      }
    })();
    return () => {
      active = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
      void pdfRef.current?.close();
      pdfRef.current = null;
    };
  }, [choice, file]);

  const count = pictures.length;
  const all = picked.size === count;
  const toggle = (index: number) => setPicked((current) => {
    const next = new Set(current);
    if (!next.delete(index)) next.add(index);
    return next;
  });

  /** The chosen pages as a file of their own. The whole file when every page is chosen. */
  const cut = async () => {
    if (all || !pdfRef.current) return file;
    const pages = await pdfRef.current.extract([...picked].sort((a, b) => a - b));
    return new File([pages], file.name.replace(/\.pdf$/i, "") + "-pages.pdf", { type: "application/pdf" });
  };

  const finish = async (action: "print" | "save") => {
    setBusy(action);
    setError(null);
    try {
      const pages = await cut();
      if (action === "print") { answerPageChoice(choice, pages); return; }
      const url = URL.createObjectURL(pages);
      const link = document.createElement("a");
      link.href = url;
      link.download = pages.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      toast.add({ title: picked.size === 1 ? "1 page saved" : `${picked.size} pages saved` });
    } catch {
      setError("These pages could not be prepared. Try again, or choose all pages.");
    }
    setBusy(null);
  };

  const pagesText = `${picked.size} ${picked.size === 1 ? "page" : "pages"}`;
  return (
    <Drawer open onOpenChange={(open) => { if (!open && !busy) answerPageChoice(choice, null); }}>
      <DrawerContent widthClassName="max-w-[520px]">
        <DrawerTitle className="text-xl font-semibold tracking-tight">Choose pages to print</DrawerTitle>
        <DrawerDescription className="mt-1 truncate text-sm text-black/60">{name}</DrawerDescription>
        {count ? (
          <>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p aria-live="polite" className="text-sm font-medium text-black/70">{picked.size} of {count} selected</p>
              <button type="button" onClick={() => setPicked(all ? new Set() : new Set(pictures.keys()))} className="h-11 rounded-lg px-3 text-sm font-semibold text-brand transition active:scale-95">{all ? "Clear" : "Select all"}</button>
            </div>
            <ul className="mt-1 grid max-h-[42dvh] grid-cols-3 gap-2.5 overflow-y-auto overscroll-contain p-0.5 sm:grid-cols-4">
              {pictures.map((picture, index) => {
                const on = picked.has(index);
                return (
                  <li key={index}>
                    <button type="button" aria-pressed={on} aria-label={`Page ${index + 1}`} onClick={() => toggle(index)} className={`relative block aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#f2f2f2] ring-2 transition active:scale-95 ${on ? "ring-brand" : "ring-black/10"}`}>
                      {/* A picture made in this browser: there is nothing for the image service to resize. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {picture ? <img src={picture} alt="" className={`h-full w-full object-contain transition-opacity ${on ? "" : "opacity-45"}`} /> : <span aria-hidden="true" className="absolute inset-0 animate-pulse bg-black/5" />}
                      <span aria-hidden="true" className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full text-white ${on ? "bg-brand" : "border-2 border-white bg-black/30"}`}>{on ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}</span>
                      <span aria-hidden="true" className="absolute bottom-1.5 left-1.5 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-semibold text-white">{index + 1}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {error ? <p role="alert" className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
            <p className="mt-4 text-xs leading-5 text-black/60">{NEXT_STEP[way]}</p>
            <div className="mt-3 flex gap-2">
              {way === "none" ? null : (
                <button type="button" disabled={!picked.size || Boolean(busy)} onClick={() => void finish("print")} className="flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl bg-brand text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50">
                  {busy === "print" ? <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Printer className="h-5 w-5" aria-hidden="true" />}{picked.size ? `Print ${pagesText}` : "Print"}
                </button>
              )}
              <button type="button" disabled={!picked.size || Boolean(busy)} onClick={() => void finish("save")} className="flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#f2f2f2] text-sm font-semibold transition active:scale-[0.98] disabled:opacity-50">
                {busy === "save" ? <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Download className="h-5 w-5" aria-hidden="true" />}Save {picked.size === 1 ? "this page" : "these pages"}
              </button>
            </div>
          </>
        ) : <div aria-busy="true" className="flex h-48 items-center justify-center gap-2 text-sm text-black/60"><LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />Opening the pages…</div>}
      </DrawerContent>
    </Drawer>
  );
}
