import { Brush, type BrushKind } from "./brushes";
import { canvasBlob, dropCanvas, loadImage, makeCanvas, type Point } from "./canvas";
import { darknessAt, findPageShapes, inkOf, isLine, PAGE_WIDTH, pageScale } from "./lines";
import type { Shape, ShapeMap } from "./shapes";
import { paintFill, type Dots, type FillKind, type FillStyle } from "./textures";
import { loadWax } from "./wax";

export { strokeWidth } from "./brushes";
export { PAGE_WIDTH } from "./lines";

// The page being colored. It is three sheets on top of each other: the color (`paint`), the stroke or fill that is being
// made right now (`live`), and the picture's lines, which nothing can cover. Points and sizes are in page units: a page is
// 1200 units wide, however large its canvases or its place on the screen are.

/** For devices with little memory. */
const MOST_PIXELS_SMALL_DEVICE = 2_000_000;
/** Steps back that are kept: at most this many, and no more than these pixels together. (A million pixels take 4 MB.) */
const UNDO_STEPS = 60;
const UNDO_PIXELS = 18_000_000;
const MASK_PIXELS = 5_000_000;
/** How long the brush takes to fill a shape: this, and some more for each time it goes across. Small shapes take less. */
const SWEEP_MS = 420, SWEEP_ROW_MS = 110;

type Area = { x: number; y: number; width: number; height: number };
type Sheet = { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D };
/** What a fill was, for stipple: that depends on the taps before it. */
type Filled = { shape: number; kind: FillKind; color: string; level: number };
type Layer = { canvas: HTMLCanvasElement; area: Area; alpha: number; filled: Filled };
/** How an area looked before a step (or, once it is undone, after it), and whether there was any color on the page. */
type Step = Area & { canvas: HTMLCanvasElement; colored: boolean; made: Filled | "stroke" | "clear" };

export type StrokeStyle = { brush: BrushKind | "eraser"; color: string; /** From 0 to 3. */ size: number; alpha: number; /** Stays in the shape it starts in. */ inside: boolean };
type Stroke = { brush: Brush; shape: number; alpha: number; colors: boolean; last: Point; middle: Point; press: number; area: Area | null };

export type FillOptions = {
  /** At once, without the brush going over it. */
  still?: boolean;
  /** Where the tip of the brush is, in each frame, and null when it is done. */
  onSweep?: (tip: Point | null) => void;
};
type Sweep = Layer & { frame: number; onSweep?: (tip: Point | null) => void };

const middleOf = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const around = (a: Area | null, b: Area): Area => {
  if (!a) return b;
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
};

/** The way a wide brush goes over an area to fill it: to and fro, from the top down. */
function wayOver({ x, y, width, height }: Area) {
  const tall = Math.max(20, height), rows = Math.max(3, Math.min(8, Math.round(tall / 75)));
  const points = Array.from({ length: rows + 1 }, (_, row) => {
    const [near, far] = row % 2 ? [x + width, x] : [x, x + width], top = y + (tall * row) / rows;
    return [{ x: near, y: top }, { x: far, y: top + tall / rows / 2 }];
  }).flat();
  const lengths = points.slice(1).map((point, index) => Math.hypot(point.x - points[index].x, point.y - points[index].y));
  return { points, lengths, length: lengths.reduce((sum, one) => sum + one, 0), rows, wide: (tall / rows) * 1.7 + 26 };
}

export class ColoringEngine {
  readonly width: number;
  readonly height: number;
  /** Pixels for each page unit. */
  readonly unit: number;
  /** What to put on the page, from the bottom up. */
  readonly sheets: HTMLElement[];
  /** Called after every change to the page or to what can be undone. */
  onChange: (() => void) | null = null;

  private paint: Sheet;
  private lines: Sheet;
  /** Holds the live sheets. A stroke that lets light through does so here, as a whole. */
  private live = document.createElement("div");
  /** One for each coat of a brush that lets light through by itself. The second and third are only made when needed. */
  private layers: Sheet[] = [];
  private map: ShapeMap = { ids: new Uint16Array(0), shapes: [null] };
  private masks = new Map<number, HTMLCanvasElement>();
  private done: Step[] = [];
  private undone: Step[] = [];
  private hasColor = false;
  private stroke: Stroke | null = null;
  /** A fill that the brush is still going over. It counts as made from the start. */
  private sweeping: Sweep | null = null;
  private previewing: Layer | null = null;

  private constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.unit = width / PAGE_WIDTH;
    [this.paint, this.lines] = [makeCanvas(width, height), makeCanvas(width, height)];
    this.sheets = [this.paint.canvas, this.live, this.lines.canvas];
    this.whiten();
  }

  /** Opens a picture, with the color it was left with. `width` and `height` only give its proportions. */
  static async open({ src, width, height }: { src: string; width: number; height: number }, saved: Blob | null = null) {
    const [picture] = await Promise.all([loadImage(src), loadWax()]);
    const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
    const scale = pageScale(width, height, memory <= 2 ? MOST_PIXELS_SMALL_DEVICE : undefined);
    const engine = new ColoringEngine(Math.round(width * scale), Math.round(height * scale));
    try {
      engine.readLines(picture);
      if (saved) await engine.restore(saved);
      return engine;
    } catch (error) {
      engine.close();
      throw error;
    }
  }

  /** Keeps only the ink of the drawing, on see-through paper, and finds the shapes it closes in. */
  private readLines(picture: HTMLImageElement) {
    const { width, height, lines: { context } } = this;
    context.drawImage(picture, 0, 0, width, height);
    const image = context.getImageData(0, 0, width, height);
    const { data } = image;
    const wall = new Uint8Array(width * height);
    for (let at = 0, pixel = 0; pixel < wall.length; pixel++, at += 4) {
      const ink = inkOf(darknessAt(data, at));
      data[at] = data[at + 1] = 28;
      data[at + 2] = 33;
      data[at + 3] = ink;
      wall[pixel] = isLine(ink) ? 1 : 0;
    }
    context.putImageData(image, 0, 0);
    this.map = findPageShapes(wall, width, height);
  }

  private async restore(saved: Blob) {
    const url = URL.createObjectURL(saved);
    try { this.paint.context.drawImage(await loadImage(url), 0, 0, this.width, this.height); } finally { URL.revokeObjectURL(url); }
    this.hasColor = true;
  }

  private whiten() {
    this.paint.context.fillStyle = "#FFFFFF";
    this.paint.context.fillRect(0, 0, this.width, this.height);
  }

  /** The number of the shape at a point, or 0 beside the page. */
  shapeAt({ x, y }: Point) {
    const px = Math.floor(x * this.unit), py = Math.floor(y * this.unit);
    return px < 0 || py < 0 || px >= this.width || py >= this.height ? 0 : this.map.ids[py * this.width + px];
  }

  get shapeCount() { return this.map.shapes.length - 1; }
  /** Whether there is any color on the page. */
  get colored() { return this.hasColor; }

  /** The paper around a shape, as far as its box goes: what has to be cut away from color that belongs in it. */
  private maskOf(id: number, shape: Shape) {
    const kept = this.masks.get(id);
    if (kept) { this.masks.delete(id); this.masks.set(id, kept); return kept; }
    const width = shape.x1 - shape.x0, height = shape.y1 - shape.y0;
    const { canvas, context } = makeCanvas(width, height);
    const image = context.createImageData(width, height);
    const pixels = new Uint32Array(image.data.buffer);
    for (let y = 0, at = 0; y < height; y++) for (let x = 0, from = (shape.y0 + y) * this.width + shape.x0; x < width; x++, at++, from++) if (this.map.ids[from] !== id) pixels[at] = 0xffffffff;
    context.putImageData(image, 0, 0);
    this.masks.set(id, canvas);
    let held = 0;
    for (const mask of this.masks.values()) held += mask.width * mask.height;
    for (const [other, mask] of this.masks) {
      if (held <= MASK_PIXELS || other === id) break;
      held -= mask.width * mask.height;
      dropCanvas(mask);
      this.masks.delete(other);
    }
    return canvas;
  }

  /** Gets the live sheets ready: how much is seen of each, and then of all of them together. */
  private lay(alpha: number, opacities: number[]) {
    opacities.forEach((opacity, index) => {
      if (!this.layers[index]) { this.layers[index] = makeCanvas(this.width, this.height); this.live.append(this.layers[index].canvas); }
      this.layers[index].canvas.style.opacity = String(opacity);
    });
    this.live.style.opacity = String(alpha);
  }

  // --- Strokes -----------------------------------------------------------------------------------------------------

  get drawing() { return this.stroke !== null; }

  /** Puts the brush down. False when there is nothing to color there (beside the page). */
  begin(point: Point, { brush, color, size, alpha, inside }: StrokeStyle, press = 1) {
    this.settle();
    this.end();
    const shape = inside ? this.shapeAt(point) : 0;
    if (inside && !shape) return false;
    const made = new Brush(this.paint.context, brush, color, size, this.unit);
    this.stroke = { brush: made, shape, alpha, colors: brush !== "eraser", last: point, middle: point, press, area: null };
    this.lay(alpha, made.sheets.map(({ opacity }) => opacity));
    this.piece(point, point, point, press);
    return true;
  }

  extend(point: Point, press = 1) {
    const { stroke } = this;
    if (!stroke || Math.hypot(point.x - stroke.last.x, point.y - stroke.last.y) < 1.2) return;
    // Pieces run from the middle of one step to the middle of the next, so corners come out round.
    const middle = middleOf(stroke.last, point);
    this.piece(stroke.middle, stroke.last, middle, press);
    stroke.middle = middle;
    stroke.last = point;
    stroke.press = press;
  }

  /** Lifts the brush: the stroke is part of the page from here on. */
  end() {
    const { stroke } = this;
    if (!stroke) return false;
    if (stroke.middle !== stroke.last) this.piece(stroke.middle, stroke.last, stroke.last, stroke.press, true);
    this.stroke = null;
    const { area, alpha, colors, brush: { sheets } } = stroke;
    if (!area) return false;
    this.remember(area, "stroke");
    // Just as it is on the screen: the sheets on top of each other, and all of them together as see-through as the stroke is.
    const flat = alpha < 1 && sheets.length > 1 ? makeCanvas(area.width, area.height) : null;
    const onto = flat?.context ?? this.paint.context, [x, y] = flat ? [0, 0] : [area.x, area.y];
    sheets.forEach(({ opacity }, index) => {
      const { canvas, context } = this.layers[index];
      onto.globalAlpha = flat ? opacity : opacity * alpha;
      onto.drawImage(canvas, area.x, area.y, area.width, area.height, x, y, area.width, area.height);
      context.clearRect(area.x, area.y, area.width, area.height);
    });
    if (flat) { this.stamp(flat.canvas, area, alpha); dropCanvas(flat.canvas); }
    this.paint.context.globalAlpha = 1;
    this.hasColor ||= colors;
    this.onChange?.();
    return true;
  }

  /** Takes back a stroke or a preview that is still being made, as if the page had not been touched. */
  cancel() {
    this.stroke = null;
    if (this.previewing) dropCanvas(this.previewing.canvas);
    this.previewing = null;
    for (const { context } of this.layers) context.clearRect(0, 0, this.width, this.height);
  }

  private piece(from: Point, control: Point, to: Point, press: number, last = false) {
    const { stroke, unit } = this;
    if (!stroke) return;
    const { brush } = stroke;
    brush.follow(from, control, to, press, last);
    const reach = brush.reach * Math.max(1, press, stroke.press) + 2 / unit;
    const shape = stroke.shape ? this.map.shapes[stroke.shape] : null;
    const x = Math.max(shape?.x0 ?? 0, Math.floor((Math.min(from.x, control.x, to.x) - reach) * unit));
    const y = Math.max(shape?.y0 ?? 0, Math.floor((Math.min(from.y, control.y, to.y) - reach) * unit));
    const width = Math.min(shape?.x1 ?? this.width, Math.ceil((Math.max(from.x, control.x, to.x) + reach) * unit)) - x;
    const height = Math.min(shape?.y1 ?? this.height, Math.ceil((Math.max(from.y, control.y, to.y) + reach) * unit)) - y;
    if (width <= 0 || height <= 0) return;

    brush.sheets.forEach((_, index) => {
      const { context } = this.layers[index];
      context.save();
      context.beginPath();
      context.rect(x, y, width, height);
      context.clip();
      context.scale(unit, unit);
      brush.draw(context, index);
      if (shape) this.cut(context, stroke.shape, shape, { x, y, width, height }, x, y);
      context.restore();
    });
    stroke.area = around(stroke.area, { x, y, width, height });
  }

  /**
   * Takes away what lies outside a shape, in one area of the page that is found at `left` and `top` on this canvas.
   * (Cutting the rest away, and no more than needed, is much quicker in Safari than keeping the inside with "destination-in".)
   */
  private cut(context: CanvasRenderingContext2D, id: number, shape: Shape, { x, y, width, height }: Area, left: number, top: number) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalAlpha = 1;
    context.globalCompositeOperation = "destination-out";
    context.drawImage(this.maskOf(id, shape), x - shape.x0, y - shape.y0, width, height, left, top, width, height);
    context.globalCompositeOperation = "source-over";
  }

  // --- Fills -------------------------------------------------------------------------------------------------------

  /** Counts the taps with stipple on a shape: each in the same color makes it denser, until nothing of the paper is left. */
  private dotsOn(shape: number, color: string): Dots {
    let level = 1, taps = 0, same = true;
    for (let index = this.done.length - 1; index >= 0; index--) {
      const { made } = this.done[index];
      if (made === "clear") break;
      if (made === "stroke" || made.shape !== shape) continue;
      if (made.kind !== "grain" || made.level > 3) break;
      taps++;
      if (same && made.color === color) level++; else same = false;
    }
    return { level: Math.min(4, level), taps };
  }

  private fillLayer(id: number, style: FillStyle, alpha: number, drag: { from: Point; to: Point } | null, reuse?: HTMLCanvasElement): Layer | null {
    const shape = this.map.shapes[id];
    if (!shape) return null;
    const { unit } = this;
    const area = { x: shape.x0, y: shape.y0, width: shape.x1 - shape.x0, height: shape.y1 - shape.y0 };
    const canvas = reuse ?? makeCanvas(area.width, area.height).canvas;
    const context = canvas.getContext("2d") as CanvasRenderingContext2D;
    const dots = this.dotsOn(id, style.color);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, area.width, area.height);
    context.setTransform(unit, 0, 0, unit, -area.x, -area.y);
    paintFill(context, style, { x0: shape.x0 / unit, y0: shape.y0 / unit, x1: shape.x1 / unit, y1: shape.y1 / unit }, unit, { drag, dots });
    this.cut(context, id, shape, area, 0, 0);
    return { canvas, area, alpha, filled: { shape: id, kind: style.kind, color: style.color, level: dots.level } };
  }

  /** Fills the shape at a point: a wide brush goes over it. False when there is no shape there. */
  fill(point: Point, style: FillStyle, alpha = 1, { still = false, onSweep }: FillOptions = {}) {
    this.settle();
    const id = this.shapeAt(point), shape = this.map.shapes[id], layer = this.fillLayer(id, style, alpha, null);
    if (!layer || !shape) return false;
    if (still) { this.keep(layer); onSweep?.(null); return true; }

    const { unit } = this, { area, canvas } = layer;
    const { points, lengths, length, rows, wide } = wayOver({ x: area.x / unit, y: area.y / unit, width: area.width / unit, height: area.height / unit });
    const time = (SWEEP_MS + rows * SWEEP_ROW_MS) * Math.min(1, 0.6 + Math.max(area.width, area.height) / unit / 1200);
    this.lay(alpha, [1]);
    const { context } = this.layers[0], began = performance.now();
    const step = (now: number) => {
      const { sweeping } = this;
      if (!sweeping) return;
      const share = (now - began) / time;
      if (share >= 1) { this.settle(); return; }
      context.save();
      context.beginPath();
      context.rect(area.x, area.y, area.width, area.height);
      context.clip();
      context.clearRect(area.x, area.y, area.width, area.height);
      context.scale(unit, unit);
      context.lineCap = context.lineJoin = "round";
      context.lineWidth = wide;
      context.beginPath();
      context.moveTo(points[0].x, points[0].y);
      let [tip] = points;
      for (let index = 0, left = length * Math.max(0.02, share); index < lengths.length && left > 0; left -= lengths[index++]) {
        const from = points[index], to = points[index + 1], part = Math.min(1, left / lengths[index]);
        tip = { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
        context.lineTo(tip.x, tip.y);
      }
      context.stroke();
      // Where the brush has been, the finished fill shows. Stipple lets the paper through, so nothing of the brush may stay
      // under it. All others cover the brush, which saves Safari from copying the whole fill in each frame.
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.globalCompositeOperation = style.kind === "grain" ? "source-in" : "source-atop";
      context.drawImage(canvas, area.x, area.y);
      this.cut(context, id, shape, area, area.x, area.y);
      context.restore();
      sweeping.frame = requestAnimationFrame(step);
      onSweep?.(tip);
    };
    this.sweeping = { ...layer, onSweep, frame: requestAnimationFrame(step) };
    // Undo is there from the first moment.
    this.onChange?.();
    return true;
  }

  /** Shows a fill whose direction is still being drawn with the finger. `keepPreview` makes it part of the page. */
  preview(from: Point, to: Point, style: FillStyle, alpha = 1) {
    if (!this.previewing) this.settle();
    const layer = this.fillLayer(this.shapeAt(from), style, alpha, { from, to }, this.previewing?.canvas);
    if (!layer) return false;
    this.previewing = layer;
    this.lay(alpha, [1]);
    const { context } = this.layers[0], { x, y, width, height } = layer.area;
    context.clearRect(x, y, width, height);
    context.drawImage(layer.canvas, x, y);
    return true;
  }

  keepPreview() {
    const layer = this.previewing;
    this.previewing = null;
    if (!layer) return false;
    this.keep(layer);
    return true;
  }

  /** Finishes a fill that the brush is still going over, at once. */
  settle() {
    const { sweeping } = this;
    if (!sweeping) return;
    this.sweeping = null;
    cancelAnimationFrame(sweeping.frame);
    this.keep(sweeping);
    sweeping.onSweep?.(null);
  }

  /** Makes a fill part of the page. */
  private keep({ canvas, area, alpha, filled }: Layer) {
    this.remember(area, filled);
    this.stamp(canvas, area, alpha);
    dropCanvas(canvas);
    this.layers[0]?.context.clearRect(area.x, area.y, area.width, area.height);
    // Wiping a shape white is no color.
    this.hasColor ||= filled.kind !== "solid" || filled.color.toUpperCase() !== "#FFFFFF";
    this.onChange?.();
  }

  // --- The page and its steps ----------------------------------------------------------------------------------------

  private stamp(canvas: HTMLCanvasElement, { x, y }: Area, alpha: number) {
    this.paint.context.globalAlpha = alpha;
    this.paint.context.drawImage(canvas, x, y);
    this.paint.context.globalAlpha = 1;
  }

  /** How an area looks now, to come back to. */
  private step({ x, y, width, height }: Area, made: Step["made"]): Step {
    const { canvas, context } = makeCanvas(width, height);
    context.drawImage(this.paint.canvas, x, y, width, height, 0, 0, width, height);
    return { x, y, width, height, canvas, colored: this.hasColor, made };
  }

  /** To be called before the page changes. */
  private remember(area: Area, made: Step["made"]) {
    this.undone.forEach(({ canvas }) => dropCanvas(canvas));
    this.undone = [];
    // Room is made first, so the memory never holds more than it should. The last step can always be undone, however large it is.
    let held = area.width * area.height;
    for (let index = this.done.length - 1; index >= 0; index--) {
      held += this.done[index].width * this.done[index].height;
      if (held <= UNDO_PIXELS && this.done.length - index < UNDO_STEPS) continue;
      this.done.splice(0, index + 1).forEach(({ canvas }) => dropCanvas(canvas));
      break;
    }
    this.done.push(this.step(area, made));
  }

  get canUndo() { return this.done.length > 0 || this.sweeping !== null; }
  get canRedo() { return this.undone.length > 0 && this.sweeping === null; }

  private swap(from: "done" | "undone", to: "done" | "undone") {
    if (this.stroke) return false;
    this.settle();
    const step = this[from].pop();
    if (!step) return false;
    this[to].push(this.step(step, step.made));
    this.stamp(step.canvas, step, 1);
    dropCanvas(step.canvas);
    this.hasColor = step.colored;
    this.onChange?.();
    return true;
  }

  undo() { return this.swap("done", "undone"); }
  redo() { return this.swap("undone", "done"); }

  /** A clean page. It can be undone like anything else. */
  clear() {
    this.settle();
    this.cancel();
    this.remember({ x: 0, y: 0, width: this.width, height: this.height }, "clear");
    this.whiten();
    this.hasColor = false;
    this.onChange?.();
  }

  /** The color alone, to carry on with later. */
  save() {
    this.settle();
    return canvasBlob(this.paint.canvas);
  }

  /** The picture as it looks: color with the lines on top. `longest` limits its longer side. */
  async picture(longest = Infinity, type = "image/png", quality?: number) {
    this.settle();
    const scale = Math.min(1, longest / Math.max(this.width, this.height));
    const { canvas, context } = makeCanvas(this.width * scale, this.height * scale);
    context.imageSmoothingQuality = "high";
    context.drawImage(this.paint.canvas, 0, 0, canvas.width, canvas.height);
    context.drawImage(this.lines.canvas, 0, 0, canvas.width, canvas.height);
    try { return await canvasBlob(canvas, type, quality); } finally { dropCanvas(canvas); }
  }

  close() {
    this.onChange = null;
    if (this.sweeping) { cancelAnimationFrame(this.sweeping.frame); dropCanvas(this.sweeping.canvas); }
    if (this.previewing) dropCanvas(this.previewing.canvas);
    this.sweeping = this.previewing = this.stroke = null;
    [this.paint, this.lines, ...this.layers, ...this.done, ...this.undone].forEach(({ canvas }) => dropCanvas(canvas));
    this.masks.forEach(dropCanvas);
    this.masks.clear();
    this.done = [];
    this.undone = [];
    this.layers = [];
    this.live.replaceChildren();
    this.map = { ids: new Uint16Array(0), shapes: [null] };
  }
}
