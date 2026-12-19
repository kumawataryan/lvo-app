"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import type { PaperSize } from "@/lib/paper-size";
import { handlePaperSizeQuestion, setPaperSize, suggestedPaperSize } from "@/lib/paper-size-client";

const OPTIONS: PaperSize[] = ["a4", "letter"];

/**
 * The paper size question, asked once: before the first Download or Print of someone who has never chosen a size
 * (see confirmPaperSize in lib/paper-size-client.ts). Picking one remembers it, here and with the account. Closing
 * the sheet goes ahead with the suggested size this time, and the question comes back next time.
 */
export function PaperSizePrompt() {
  const t = useTranslations("paper");
  const [open, setOpen] = useState(false);
  const answerRef = useRef<((size: PaperSize) => void) | null>(null);
  const suggested = suggestedPaperSize();

  useEffect(() => handlePaperSizeQuestion((answer) => {
    answerRef.current = answer;
    setOpen(true);
  }), []);

  const finish = (size: PaperSize, remember: boolean) => {
    if (remember) setPaperSize(size);
    setOpen(false);
    const answer = answerRef.current;
    answerRef.current = null;
    answer?.(size);
  };

  if (!open) return null;
  return (
    <Drawer open onOpenChange={(next) => { if (!next) finish(suggested, false); }}>
      <DrawerContent>
        <DrawerTitle className="text-xl font-semibold tracking-tight">{t("promptTitle")}</DrawerTitle>
        <DrawerDescription className="mt-1 text-sm leading-6 text-black/60">{t("promptBody")}</DrawerDescription>
        <div className="mt-5 grid gap-2">
          {[...OPTIONS].sort((a, b) => Number(b === suggested) - Number(a === suggested)).map((size) => (
            <button key={size} type="button" onClick={() => finish(size, true)} className="flex w-full items-center gap-4 rounded-2xl bg-[#f2f2f2] p-4 text-left transition hover:bg-[#e9e9e9] active:scale-[0.99]">
              {/* A small sheet in the paper's own proportions. */}
              <span aria-hidden="true" className={`shrink-0 rounded-[3px] bg-white ring-1 ring-black/15 ${size === "a4" ? "h-10 w-7" : "h-9 w-7"}`} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="text-base font-semibold">{t(`sizes.${size}`)}</span>
                  <span className="text-sm text-black/55">{t(`measures.${size}`)}</span>
                  {size === suggested ? <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand">{t("suggested")}</span> : null}
                </span>
                <span className="mt-0.5 block text-[13px] text-black/55">{t(`where.${size}`)}</span>
              </span>
            </button>
          ))}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
