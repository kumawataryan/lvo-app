import { Brush, strokeWidth, type BrushKind } from "./brushes";
import { dropCanvas, makeCanvas, seeded, type Point } from "./canvas";
import type { Choices } from "./stage";
import { paintFill, textureScale } from "./textures";

// What a brush or a fill does, shown beside the page: in the brushes' tray, and while a slider is moved. The very same
// brushes and fills make it, so the next stroke looks just like it. Browser only.

const INK = "#1C1C21", PAPER = "#FFFFFF";

/** Draws into a canvas in the size it has on the screen, and again when that changes. Returns a way to stop. */
export function drawInto(canvas: HTMLCanvasElement, draw: (context: CanvasRenderingContext2D, /** Pixels for each screen pixel. */ sharp: number) => void) {
  const watch = new ResizeObserver(([{ contentRect: { width, height } }]) => {
    const sharp = Math.min(3, window.devicePixelRatio || 1), context = canvas.getContext("2d");
    if (!context || !width || !height) return;
    canvas.width = Math.round(width * sharp);
    canvas.height = Math.round(height * sharp);
    draw(context, sharp);
  });
  watch.observe(canvas);
  return () => watch.disconnect();
}

const middleOf = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** Draws a stroke along a way, in pixels. `unit` is how many of them a page unit covers. */
function drawStroke(onto: CanvasRenderingContext2D, way: Point[], { brush, color, size, alpha }: { brush: BrushKind | "eraser"; color: string; /** From 0 to 3. */ size: number; alpha: number }, unit: number) {
  const { width, height } = onto.canvas, made = new Brush(onto, brush, color, size, unit, seeded(7));
  const flat = makeCanvas(width, height), sheets = made.sheets.map(() => makeCanvas(width, height));
  const points = way.map(({ x, y }) => ({ x: x / unit, y: y / unit }));
  const piece = (from: Point, control: Point, to: Point, last = false) => {
    made.follow(from, control, to, 1, last);
    sheets.forEach(({ context }, index) => made.draw(context, index));
  };
  sheets.forEach(({ context }) => context.scale(unit, unit));
  // As the page does it: curves from the middle of one step to the middle of the next.
  let [last] = points, middle = last;
  piece(last, last, last);
  for (const point of points.slice(1)) {
    const next = middleOf(last, point);
    piece(middle, last, next);
    [middle, last] = [next, point];
  }
  piece(middle, last, last, true);

  sheets.forEach(({ canvas }, index) => { flat.context.globalAlpha = made.sheets[index].opacity; flat.context.drawImage(canvas, 0, 0); });
  onto.save();
  onto.globalAlpha = alpha;
  onto.drawImage(flat.canvas, 0, 0);
  onto.restore();
  [flat, ...sheets].forEach(({ canvas }) => dropCanvas(canvas));
}

/** A wave from the left to the right of a canvas, for a stroke this thick. */
function wave({ width, height }: HTMLCanvasElement, thick: number, room: number): Point[] {
  const beside = thick / 2 + room, high = Math.max(0, height / 2 - thick / 2 - room);
  return Array.from({ length: 25 }, (_, step) => ({ x: beside + (step / 24) * (width - 2 * beside), y: height / 2 - Math.sin((step / 24) * Math.PI * 2) * high }));
}

/** The line a brush draws, for its place in the tray. */
export function drawLine(context: CanvasRenderingContext2D, brush: BrushKind, color: string, sharp: number) {
  // Always the same part of a page, however large the tray is.
  const unit = context.canvas.width / 230;
  drawStroke(context, wave(context.canvas, 34 * unit, 5 * sharp), { brush, color, size: 1.25, alpha: 1 }, unit);
}

/**
 * What the next stroke or fill will look like, at its real size on the page. `unit` is how many pixels a page unit covers
 * there. `through` puts a line under it: how much of that is seen is what "opacity" means.
 */
export function drawPreview(context: CanvasRenderingContext2D, { tool, brush, fill, color, color2, size, texture, alpha }: Choices, unit: number, sharp: number, through: boolean) {
  const { width, height } = context.canvas;
  // Closer than this, the thickest brush would not fit in any more.
  const shown = Math.min(unit, (height * 0.62) / strokeWidth(3) / 1.25);
  const thick = strokeWidth(size) * shown * (tool === "eraser" ? 1.2 : brush === "pencil" ? 0.34 : 1);
  context.fillStyle = tool === "eraser" ? color : PAPER;
  context.fillRect(0, 0, width, height);
  if (through) {
    context.lineWidth = 11 * sharp;
    context.lineCap = "round";
    context.strokeStyle = INK;
    context.beginPath();
    context.moveTo(20 * sharp, height / 2);
    context.lineTo(width - 20 * sharp, height / 2);
    context.stroke();
  }
  if (tool !== "fill") { drawStroke(context, wave(context.canvas, thick, 18 * sharp), { brush: tool === "eraser" ? "eraser" : brush, color, size, alpha: tool === "eraser" ? 1 : alpha }, shown); return; }

  const flat = makeCanvas(width, height), box = { x0: 0, y0: 0, x1: width / unit, y1: height / unit };
  flat.context.scale(unit, unit);
  paintFill(flat.context, { kind: fill, color, color2, scale: textureScale(texture) }, box, unit);
  context.globalAlpha = alpha;
  context.drawImage(flat.canvas, 0, 0);
  context.globalAlpha = 1;
  dropCanvas(flat.canvas);
}
