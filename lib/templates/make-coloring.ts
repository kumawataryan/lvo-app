import { canvasBlob, dropCanvas, makeCanvas } from "@/lib/coloring/canvas";
import { darknessAt, FAINTEST, findPageShapes, inkOf, isLine, pageScale } from "@/lib/coloring/lines";
import type { Coloring } from "@/lib/templates/coloring-shared";

// Makes the drawings for the coloring tool out of a craft's printable, in the browser of whoever adds or manages it: each
// page as a clean line drawing, in the size the tool works in.

const SMALL_WIDTH = 420;
/** The picture for the form, where every part that can be filled has a color of its own. */
const MAP_WIDTH = 300;

export type ColoringDrawing = {
  page: number; width: number; height: number;
  drawing: Blob; small: Blob; map: Blob;
  /** How many shapes can be filled. */
  parts: number;
  /** Whether it looks like a page to color, and not like a cover or a text. */
  fits: boolean;
};

/** A problem in words for whoever adds the craft. Any other error only means that the pages could not be read. */
export class ColoringProblem extends Error {
  /** Trying again can't help: it is the file. */
  final: boolean;
  constructor(message: string, final = false) { super(message); this.final = final; }
}

const softColor = (id: number) => {
  const hue = (id * 137.508) % 360, channel = (shift: number) => { const k = (shift + hue / 30) % 12; return Math.round(255 * (0.8 - 0.17 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return [channel(0), channel(8), channel(4)];
};

async function readPage(page: number, canvas: HTMLCanvasElement): Promise<ColoringDrawing> {
  const { width, height } = canvas, context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new ColoringProblem("This browser can’t draw pictures.");
  const image = context.getImageData(0, 0, width, height), { data } = image, wall = new Uint8Array(width * height);
  let lines = 0;
  for (let at = 0, pixel = 0; pixel < wall.length; pixel++, at += 4) {
    const dark = darknessAt(data, at);
    // Specks and shadows in the paper go. The lines stay as they are, only without color.
    data[at] = data[at + 1] = data[at + 2] = dark < FAINTEST ? 255 : 255 - dark;
    data[at + 3] = 255;
    if (isLine(inkOf(dark))) { wall[pixel] = 1; lines++; }
  }
  context.putImageData(image, 0, 0);
  const { ids, shapes } = findPageShapes(wall, width, height), parts = shapes.length - 1;

  const smaller = async (wide: number, paint?: (context: CanvasRenderingContext2D, width: number, height: number) => void) => {
    const made = makeCanvas(wide, (wide * height) / width);
    paint?.(made.context, made.canvas.width, made.canvas.height);
    made.context.imageSmoothingQuality = "high";
    if (paint) made.context.globalCompositeOperation = "multiply";
    made.context.drawImage(canvas, 0, 0, made.canvas.width, made.canvas.height);
    try { return await canvasBlob(made.canvas, "image/webp", 0.9); } finally { dropCanvas(made.canvas); }
  };
  try {
    // 1 is without any loss. (Safari can't write WebP, and gives a PNG.)
    const drawing = await canvasBlob(canvas, "image/webp", 1), small = await smaller(SMALL_WIDTH);
    const map = await smaller(MAP_WIDTH, (tile, across, down) => {
      const colors = tile.createImageData(across, down), paper = ids[3 * width + 3];
      for (let y = 0, at = 0; y < down; y++) for (let x = 0; x < across; x++, at += 4) {
        const id = ids[Math.floor(((y + 0.5) * height) / down) * width + Math.floor(((x + 0.5) * width) / across)];
        const [red, green, blue] = !id || id === paper ? [255, 255, 255] : softColor(id);
        colors.data.set([red, green, blue, 255], at);
      }
      tile.putImageData(colors, 0, 0);
    });
    return { page, width, height, drawing, small, map, parts, fits: parts > 3 && lines / wall.length < 0.35 };
  } finally {
    dropCanvas(canvas);
  }
}

/** Every page of a printable as a drawing, one after the other. */
export async function drawColoring(file: Blob, { signal, onCount, onPage }: { signal: AbortSignal; onCount: (count: number) => void; onPage: (page: ColoringDrawing) => void }) {
  const start = new TextDecoder("latin1").decode(await file.slice(0, 1024).arrayBuffer());
  if (start.startsWith("PK")) throw new ColoringProblem("A ZIP can’t be colored online. Upload a PDF or a picture instead.", true);
  signal.throwIfAborted();
  if (!start.includes("%PDF-")) {
    onCount(1);
    const bitmap = await createImageBitmap(file), scale = Math.min(1, pageScale(bitmap.width, bitmap.height));
    const { canvas, context } = makeCanvas(bitmap.width * scale, bitmap.height * scale);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const page = await readPage(1, canvas);
    signal.throwIfAborted();
    onPage(page);
    return;
  }
  const { openPdf } = await import("@/lib/printing/pdf-pages");
  const pdf = await openPdf(file);
  try {
    signal.throwIfAborted();
    onCount(pdf.count);
    for (let index = 0; index < pdf.count; index++) {
      const page = await readPage(index + 1, await pdf.canvas(index, pageScale));
      signal.throwIfAborted();
      onPage(page);
    }
  } finally {
    await pdf.close();
  }
}

/** Fetches the printable that a craft already has. */
export async function fetchPrintable(templateId: string, signal?: AbortSignal) {
  const { url, error } = (await (await fetch(`/api/templates/mine/${templateId}/previews`, { signal })).json()) as { url?: string; error?: string };
  if (!url) throw new ColoringProblem(error || "Unable to open the printable.");
  const response = await fetch(url, { signal });
  if (!response.ok) throw new ColoringProblem("Unable to open the printable.");
  return response.blob();
}

async function send(templateId: string, method: string, body?: BodyInit) {
  const response = await fetch(`/api/templates/mine/${templateId}/coloring`, { method, body, signal: AbortSignal.timeout(60_000), headers: typeof body === "string" ? { "Content-Type": "application/json" } : undefined }).catch(() => null);
  const answer = (await response?.json().catch(() => null)) as { error?: string; type?: Coloring["type"] } | null | undefined;
  if (!response?.ok) throw new Error(answer?.error || "The connection dropped. Please try again.");
  return answer;
}

/** Stores these pages as what can be colored of a craft, in place of what was there. */
export async function saveColoringPages(templateId: string, pages: ColoringDrawing[], onProgress: (done: number) => void) {
  const set = crypto.randomUUID();
  let type: Coloring["type"] | undefined, done = 0;
  // Three at a time.
  const waiting = [...pages];
  await Promise.all([0, 1, 2].map(async () => {
    for (let one = waiting.shift(); one; one = waiting.shift()) {
      const form = new FormData();
      form.set("set", set);
      form.set("page", String(one.page));
      form.set("drawing", one.drawing, "drawing");
      form.set("small", one.small, "small");
      type = (await send(templateId, "POST", form))?.type ?? type;
      onProgress(++done);
    }
  }));
  await send(templateId, "PUT", JSON.stringify({ set, type, pages: pages.map(({ page, width, height }) => ({ page, width, height })) }));
}

export const removeColoringPages = (templateId: string) => send(templateId, "DELETE");
