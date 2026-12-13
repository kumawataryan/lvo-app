"use client";

import dynamic from "next/dynamic";

import { usePrintAsk } from "@/lib/printing/client";
import { usePageChoice } from "@/lib/printing/page-choice";

// The sheet is loaded only when a file is waiting to be printed.
const PrintSheet = dynamic(() => import("@/components/print-sheet").then((module) => module.PrintSheet), { ssr: false });
const PagePicker = dynamic(() => import("@/components/page-picker").then((module) => module.PagePicker), { ssr: false });

/** Sits in the layout. Shows the page picker, and the "ready to print" sheet when a loaded file needs one more tap to be printed. */
export function PrintPrompt() {
  const ask = usePrintAsk();
  const choice = usePageChoice();
  return choice ? <PagePicker choice={choice} /> : ask ? <PrintSheet ask={ask} /> : null;
}
