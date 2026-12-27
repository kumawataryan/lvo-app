// Turns a PDF into one picture per page, in the browser, for devices that can only print what a page shows
// (Android). Loaded only when such a print is asked for: the PDF reader is big.
//
// The reader's worker and decoders are served from /public/pdfjs. They are copies of files of the pdfjs-dist
// package and must be the same version as it: after upgrading the package, copy them again
// (legacy/build/pdf.worker.min.mjs, and wasm/*.wasm with wasm/*_fallback.js).

/** About A4 at 150 dots per inch: sharp on paper, and small enough for a phone's memory. */
const PAGE_WIDTH = 1240;
/** No page is drawn bigger than this many pixels, however large its paper size. */
const MAX_PIXELS = 3_000_000;

async function startReading(file: Blob) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), wasmUrl: "/pdfjs/wasm/" });
}

type Reader = Awaited<Awaited<ReturnType<typeof startReading>>["promise"]>;

/** Draws one page (counted from 1) on a canvas of its own. */
async function drawOnCanvas(pdf: Reader, number: number, scaleFor: (width: number, height: number) => number) {
  const page = await pdf.getPage(number);
  const natural = page.getViewport({ scale: 1 });
  const scale = scaleFor(natural.width, natural.height);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  await page.render({ canvas, viewport, background: "#ffffff" }).promise;
  page.cleanup();
  return canvas;
}

/** Draws one page (counted from 1) as a picture. The canvas is let go as soon as the picture is made. */
async function drawPage(pdf: Reader, number: number, width: number) {
  const canvas = await drawOnCanvas(pdf, number, (natural, height) => Math.min(width / natural, Math.sqrt(MAX_PIXELS / (natural * height))));
  const picture = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  canvas.width = canvas.height = 0;
  if (!picture) throw new Error(`Page ${number} could not be drawn.`);
  return picture;
}

/** A PDF kept open, for choosing pages from it (components/page-picker.tsx). Pages are counted from 0. */
export type OpenPdf = { count: number; thumbnail: (index: number, width?: number) => Promise<Blob>; /** One page on a canvas, `scaleFor` its own size. */ canvas: (index: number, scaleFor: (width: number, height: number) => number) => Promise<HTMLCanvasElement>; /** A PDF of only these pages, with their full print quality. */ extract: (indexes: number[]) => Promise<Blob>; close: () => Promise<void> };

/** Wide enough to recognise a page on a small tile, also on sharp screens. */
const THUMBNAIL_WIDTH = 320;

export async function openPdf(file: Blob): Promise<OpenPdf> {
  const task = await startReading(file);
  try {
    const pdf = await task.promise;
    return {
      count: pdf.numPages,
      thumbnail: (index, width = THUMBNAIL_WIDTH) => drawPage(pdf, index + 1, width),
      canvas: (index, scaleFor) => drawOnCanvas(pdf, index + 1, scaleFor),
      extract: async (indexes) => new Blob([new Uint8Array(await pdf.extractPages([{ document: null, includePages: indexes }]))], { type: "application/pdf" }),
      close: () => task.destroy(),
    };
  } catch (error) {
    await task.destroy();
    throw error;
  }
}

export async function pdfToPictures(file: Blob, { stopped }: { stopped?: () => boolean } = {}): Promise<Blob[]> {
  const task = await startReading(file);
  const pictures: Blob[] = [];
  try {
    const pdf = await task.promise;
    // One page at a time, to stay within a phone's memory.
    for (let number = 1; number <= pdf.numPages; number++) {
      if (stopped?.()) break;
      pictures.push(await drawPage(pdf, number, PAGE_WIDTH));
    }
  } finally {
    await task.destroy();
  }
  return pictures;
}
