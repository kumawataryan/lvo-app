"use client";

import { Printer } from "lucide-react";

import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { answerPrintAsk, printFile, type PrintAsk } from "@/lib/printing/client";

/**
 * "Your file is ready": one tap opens the device's own way of printing it. Phones only open their print sheet
 * (and computers a new tab) straight after a tap, and the tap that asked for the file is too old by the time
 * the file has loaded.
 */
export function PrintSheet({ ask }: { ask: PrintAsk }) {
  const sheet = ask.way === "sheet";
  return (
    <Drawer open onOpenChange={(open) => { if (!open) answerPrintAsk(false); }}>
      <DrawerContent>
        <DrawerTitle className="text-xl font-semibold tracking-tight">Ready to print</DrawerTitle>
        <DrawerDescription className="mt-1 text-sm text-black/60">
          {sheet ? `“${ask.name}” is ready. Tap Print, then choose Print or your printer in the list that opens.` : `“${ask.name}” is ready. It opens in a new tab, where you can print it.`}
        </DrawerDescription>
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={() => { void printFile(ask.file, ask.name, ask.way).then(answerPrintAsk); }} className="flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-2xl bg-brand text-sm font-semibold text-white transition active:scale-[0.98]">
            <Printer className="h-5 w-5" aria-hidden="true" />{sheet ? "Print" : "Open to print"}
          </button>
          <button type="button" onClick={() => answerPrintAsk(false)} className="h-14 shrink-0 rounded-2xl bg-[#f2f2f2] px-5 text-sm font-semibold transition active:scale-[0.98]">Cancel</button>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
