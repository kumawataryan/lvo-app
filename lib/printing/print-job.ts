"use client";

import { noteDownloadAnswer } from "@/lib/downloads/quota-client";
import { readWithProgress, startMaking, type MakingCraft } from "@/lib/making/store";
import { confirmPaperSize, getPaperSize } from "@/lib/paper-size-client";
import { choosePages } from "@/lib/printing/page-choice";
import { askToPrint, canShareFile, printFile, printNeedsTap, printWay } from "@/lib/printing/client";

// One craft, loaded and printed, for the print queue (lib/print-drag/store.ts). It does what printTemplate in
// components/craft-app.tsx does, but never shows an alert and never leaves the page: it answers with what
// happened, and the queue shows it.

export type PrintJobCraft = MakingCraft & { slug: string };

/**
 * "printed": the device's print step was opened (the page cannot know whether it was then cancelled).
 * "closed": the page picker or the "Ready to print" prompt was closed without printing. "none": this browser cannot print files.
 */
export type PrintOutcome = "printed" | "closed" | "signin" | "limit" | "paid" | "none" | "load-failed" | "print-failed";

async function loadFile(craft: PrintJobCraft, onProgress: (value: number) => void): Promise<{ file: File; pagePicker: boolean } | Exclude<PrintOutcome, "printed" | "closed" | "none" | "print-failed">> {
  try {
    const linkResponse = await fetch(`/api/templates/${craft.slug}/download?for=print&size=${getPaperSize()}`);
    if (linkResponse.status === 401) return "signin";
    const data = await linkResponse.json();
    noteDownloadAnswer(data, "prints");
    if (data.limitReached) return "limit";
    if (linkResponse.status === 403) return "paid";
    if (!linkResponse.ok || typeof data.url !== "string") return "load-failed";
    const response = await fetch(data.url);
    if (!response.ok) return "load-failed";
    const blob = await readWithProgress(response, onProgress);
    const file = new File([blob], `${craft.slug}.${blob.type === "application/pdf" ? "pdf" : blob.type.split("/")[1] || "pdf"}`, { type: blob.type || "application/pdf" });
    return { file, pagePicker: data.pagePicker === true };
  } catch {
    return "load-failed";
  }
}

export async function runPrintJob(craft: PrintJobCraft): Promise<PrintOutcome> {
  // Someone who never chose a paper size is asked first, once; the file is then fetched in it.
  await confirmPaperSize();
  const show = startMaking("print", craft);
  const outcome = await printCraft(craft, show).catch(() => "print-failed" as const);
  if (outcome === "printed") show.done(); else show.stop();
  return outcome;
}

async function printCraft(craft: PrintJobCraft, show: ReturnType<typeof startMaking>): Promise<PrintOutcome> {
  const loaded = await loadFile(craft, show.progress);
  if (typeof loaded === "string") return loaded;
  let { file } = loaded;
  if (loaded.pagePicker && file.type === "application/pdf") {
    await show.ready();
    const pages = await choosePages(file, craft.name);
    if (!pages) return "closed";
    file = pages;
  }
  try {
    const way = printWay(file);
    if (way === "none") return "none";
    // Where printing has to follow the tap closely, it goes first and the show catches up.
    const tapCounts = printNeedsTap(way) && navigator.userActivation?.isActive;
    if (!loaded.pagePicker && !tapCounts) await show.ready();
    if (!printNeedsTap(way)) {
      if (await printFile(file, craft.name, way)) return "printed";
      // A file that could not be drawn into the page (Android) can still be handed to another app.
      if (way === "page" && canShareFile(file)) return (await askToPrint(file, craft.name, "sheet")) ? "printed" : "closed";
      return "print-failed";
    }
    // The share sheet and the new tab only open straight after a tap. When the file loaded quickly enough the
    // drop still counts as one; otherwise the "Ready to print" prompt asks for one more.
    if (navigator.userActivation?.isActive && await printFile(file, craft.name, way)) return "printed";
    return (await askToPrint(file, craft.name, way)) ? "printed" : "closed";
  } catch {
    return "print-failed";
  }
}
