"use client";

import { useSyncExternalStore } from "react";

import { translator } from "@/i18n/outside-react";

// Printing a craft's file, in the way each kind of device can actually do it. A web page can only open a print
// dialog for a page of its own, so what works differs a lot:
//   - "dialog": the browser's print dialog, opened on the file inside a hidden frame. Chrome and Edge on computers
//     do this for every file. Every computer browser, and Android's own browsers, do it for pictures.
//   - "page":   the file drawn into this page itself, with everything else hidden while printing, and the page's
//     own print opened. Android only prints the page it is showing: asking a hidden frame to print does nothing
//     there, or prints the site instead of the file.
//   - "sheet":  the system's share sheet, given the file. On iPhone and iPad it has Print in it; on Android it
//     lists the printer and file apps that are installed. It only opens right after a tap.
//   - "open":   the file opened in a new tab, where the browser's own viewer prints it (Safari and Firefox on
//     computers cannot print a PDF that sits inside a frame). It also needs a tap, or the tab is blocked.
//   - "none":   this browser can do none of these (most in-app browsers): the file has to be downloaded.
export type PrintWay = "dialog" | "page" | "sheet" | "open" | "none";

export function printWay(file: File): PrintWay {
  const agent = navigator.userAgent;
  const picture = file.type.startsWith("image/");
  const canShare = typeof navigator.canShare === "function" && typeof navigator.share === "function" && navigator.canShare({ files: [file] });
  // Browsers inside other apps (Instagram, Facebook, …) and Android's bare web view: their print does nothing.
  const inApp = /Instagram|FBAN|FBAV|FB_IAB|Line\/|TikTok|musical_ly|Snapchat|Pinterest|; wv\)/i.test(agent);
  // An iPad says it is a Mac; a Mac has no touch screen.
  const ios = /iPad|iPhone|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
  if (ios) return canShare ? "sheet" : "none";
  if (/Android/i.test(agent)) {
    // Pictures and PDFs alike are printed from the page; the share sheet there has no Print in it.
    if (!inApp) return "page";
    return canShare ? "sheet" : "none";
  }
  if (inApp) return "none";
  if (picture) return "dialog";
  // PDFs on computers: only the Chrome family prints one from inside a frame.
  const chromeFamily = /Chrome|Chromium|Edg\//.test(agent) && !/Firefox/.test(agent);
  return chromeFamily ? "dialog" : "open";
}

/** Whether the system's share sheet would take this file: the way out when a file cannot be drawn into the page. */
export const canShareFile = (file: File) => typeof navigator.canShare === "function" && typeof navigator.share === "function" && navigator.canShare({ files: [file] });

/** Whether this way of printing has to start from a tap (the system refuses it otherwise). */
export const printNeedsTap = (way: PrintWay) => way === "sheet" || way === "open";

/** Opens the browser's print dialog on the file, inside a hidden frame. Resolves once the dialog was asked for. */
function printInFrame(file: File, name: string) {
  const picture = file.type.startsWith("image/");
  const objectUrl = URL.createObjectURL(file);
  const frame = document.createElement("iframe");
  frame.title = `Print ${name}`;
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;opacity:0;border:0";
  document.body.appendChild(frame);
  const cleanUp = () => { frame.remove(); URL.revokeObjectURL(objectUrl); };

  return new Promise<boolean>((resolve) => {
    const fail = () => { cleanUp(); resolve(false); };
    const print = () => {
      try {
        const view = frame.contentWindow;
        if (!view) return fail();
        view.focus();
        view.print();
        // The frame stays until the dialog has had time to read the file, then goes.
        window.setTimeout(cleanUp, 60_000);
        resolve(true);
      } catch {
        fail();
      }
    };

    if (picture) {
      // A page of our own around the picture, so it fills the printed page (a bare picture in a frame is sized
      // against the 1px frame and prints tiny).
      const page = frame.contentDocument;
      if (!page) return fail();
      page.open();
      page.write("<!DOCTYPE html><html><head><style>@page{margin:0}html,body{margin:0;padding:0;width:100%;height:100%}</style></head><body></body></html>");
      page.close();
      const image = page.createElement("img");
      image.alt = "";
      image.style.cssText = "display:block;width:100%;height:100%;object-fit:contain";
      image.onload = print;
      image.onerror = fail;
      image.src = objectUrl;
      page.body.appendChild(image);
    } else {
      // A moment after the frame says it loaded, so the PDF viewer inside has drawn the pages it is asked to print.
      frame.onload = () => window.setTimeout(print, 400);
      frame.onerror = fail;
      frame.src = objectUrl;
    }
  });
}

/**
 * Prints a file from this page itself: its pictures (the file, or one per page of a PDF) are put into the page,
 * everything else is hidden for the printer, and the page's own print is opened. Resolves once the print screen
 * has closed; false when the file could not be drawn.
 */
// One file at a time: the pictures of the last one stay in the page for a moment after its print screen closes,
// and a second file printed meanwhile would come out with the first one's pages in it.
let pageFree: Promise<void> = Promise.resolve();

async function printOnPage(file: File) {
  const earlier = pageFree;
  let free = () => {};
  pageFree = new Promise<void>((resolve) => { free = resolve; });
  await earlier;
  const root = document.createElement("div");
  root.id = "lovely-print";
  const style = document.createElement("style");
  style.textContent = "@media screen{#lovely-print{display:none}}@media print{@page{margin:0}html,body{height:auto!important;overflow:visible!important;background:#fff!important}body>*:not(#lovely-print){display:none!important}#lovely-print{display:block}#lovely-print img{display:block;width:100%;height:100vh;object-fit:contain;break-after:page}}";
  const urls: string[] = [];
  const cleanUp = () => { root.remove(); style.remove(); urls.forEach((url) => URL.revokeObjectURL(url)); free(); };
  try {
    const pictures = file.type.startsWith("image/") ? [file] : await (await import("./pdf-pages")).pdfToPictures(file);
    if (!pictures.length) { cleanUp(); return false; }
    const images = pictures.map((picture) => {
      const image = document.createElement("img");
      image.alt = "";
      urls.push(image.src = URL.createObjectURL(picture));
      root.appendChild(image);
      return image;
    });
    document.head.appendChild(style);
    document.body.appendChild(root);
    // Fully loaded before printing, or pages print empty.
    await Promise.all(images.map((image) => image.decode()));
    const closed = new Promise<void>((resolve) => {
      window.addEventListener("afterprint", () => resolve(), { once: true });
      // Some browsers never say the print screen closed.
      window.setTimeout(resolve, 120_000);
    });
    window.print();
    await closed;
    // A moment more: some Android browsers report "after print" while they are still reading the page.
    window.setTimeout(cleanUp, 3000);
    return true;
  } catch {
    cleanUp();
    return false;
  }
}

/** Hands the file to the system's share sheet. False when the visitor closed it or the system refused. */
async function printFromSheet(file: File, name: string) {
  try { await navigator.share({ files: [file], title: name }); return true; } catch { return false; }
}

/** Opens the file in a new tab, where the browser's own viewer prints it. False when the tab was blocked. */
function printInNewTab(file: File) {
  const objectUrl = URL.createObjectURL(file);
  const tab = window.open(objectUrl, "_blank");
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 5 * 60_000);
  return Boolean(tab);
}

/** Prints the file in the given way. "sheet" and "open" must be called straight from a tap. */
export async function printFile(file: File, name: string, way: PrintWay): Promise<boolean> {
  if (way === "dialog") return printInFrame(file, name);
  if (way === "page") return printOnPage(file);
  if (way === "sheet") return printFromSheet(file, name);
  if (way === "open") return printInNewTab(file);
  return false;
}

/** What to tell someone whose browser cannot print a file at all, in their language. Call it when the text is shown (in a click handler), not while rendering. */
export const cannotPrintHere = () => translator("printing")("cannotPrintHere");

/** @deprecated English only. Use `cannotPrintHere()`. */
export const CANNOT_PRINT_HERE = "This browser can’t print files. Download the file and print it from there, or open this page in Chrome or Safari.";

// --- The "ready to print" prompt ---------------------------------------------------------------------------
// A file takes a while to load, and by then the tap that asked for it is too old for the system to accept.
// The loaded file waits here, and a small prompt (components/print-prompt.tsx) asks for one more tap.

export type PrintAsk = { file: File; name: string; way: PrintWay; done: (printed: boolean) => void };
let ask: PrintAsk | null = null;
let asked: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

/** Shows the prompt for a loaded file. Resolves true once it was printed, false when the prompt was closed. */
export function askToPrint(file: File, name: string, way: PrintWay) {
  // One prompt at a time: a file that becomes ready while another is being asked about waits its turn, so
  // neither is dropped. Every prompt is answered (printed, cancelled or closed), so the line always moves.
  const answer = asked.then(() => new Promise<boolean>((resolve) => {
    ask = { file, name, way, done: resolve };
    changed();
  }));
  asked = answer;
  return answer;
}

/** Ends the prompt with its answer. */
export function answerPrintAsk(printed: boolean) {
  const current = ask;
  ask = null;
  changed();
  current?.done(printed);
}

export function usePrintAsk() {
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => ask, () => null);
}
