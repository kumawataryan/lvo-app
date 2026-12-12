"use client";

import dynamic from "next/dynamic";

import { usePrintAsk } from "@/lib/printing/client";

// The sheet is loaded only when a file is waiting to be printed.
const PrintSheet = dynamic(() => import("@/components/print-sheet").then((module) => module.PrintSheet), { ssr: false });

/** Sits in the layout. Shows the "ready to print" sheet when a loaded file needs one more tap to be printed. */
export function PrintPrompt() {
  const ask = usePrintAsk();
  return ask ? <PrintSheet ask={ask} /> : null;
}
