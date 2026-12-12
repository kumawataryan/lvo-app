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

export async function pdfToPictures(file: Blob, { stopped }: { stopped?: () => boolean } = {}): Promise<Blob[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), wasmUrl: "/pdfjs/wasm/" });
  const pictures: Blob[] = [];
  try {
    const pdf = await task.promise;
    // One page at a time, and each canvas is let go as soon as its picture is made.
    for (let number = 1; number <= pdf.numPages; number++) {
      if (stopped?.()) break;
      const page = await pdf.getPage(number);
      const natural = page.getViewport({ scale: 1 });
      const scale = Math.min(PAGE_WIDTH / natural.width, Math.sqrt(MAX_PIXELS / (natural.width * natural.height)));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      await page.render({ canvas, viewport, background: "#ffffff" }).promise;
      const picture = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
      canvas.width = canvas.height = 0;
      page.cleanup();
      if (!picture) throw new Error(`Page ${number} could not be drawn.`);
      pictures.push(picture);
    }
  } finally {
    await task.destroy();
  }
  return pictures;
}
