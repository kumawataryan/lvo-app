import { lerp, type Point } from "./canvas";
import { mix } from "./palettes";
import { brushPattern, rainbowPattern, type Laid } from "./textures";
import { waxPattern } from "./wax";

// What the hand draws with. A stroke is a few coats on top of each other, each of one even color or grain, so it never gets
// darker where it crosses itself. For that, coats that let light through lie on sheets (canvases) of their own, and the
// sheet is made see-through instead of the paint. A stroke is painted piece by piece while it is being made.
// Sizes are in page units: a page is 1200 units wide.

export const BRUSH_KINDS = ["pencil", "crayon", "marker", "paint", "water", "chalk", "glitter", "rainbow"] as const;
export type BrushKind = (typeof BRUSH_KINDS)[number];

/** How wide a stroke is, for a size from 0 to 3. */
export const strokeWidth = (size: number) => lerp([12, 28, 50, 84], size);

type Coat = {
  /** How wide it is, compared to the stroke. */
  wide: number;
  ink: string | CanvasPattern;
  alpha?: number;
  /** Goes under what the stroke has already put on this sheet. */
  under?: boolean;
  /** Its ink is a grain that lies in another place in each stroke. */
  grain?: Laid;
  /** And that moves when the hand turns back: rubbing to and fro fills the gaps little by little, like a real crayon. */
  restless?: boolean;
};
export type Sheet = { /** How much of it is seen, 0 to 1. */ opacity: number; coats: Coat[] };

/** A straight bit of the way. `turn` is how far it bends away from the bit before it. `hard` is how hard the brush is pressed at both ends. */
type Step = { from: Point; to: Point; angle: number; turn: number; hard: [number, number] };

/** How far the hand has to move, in page units, before it can be said which way it goes. */
const SURE = 6;
const HALF = Math.PI / 2;

/** What each brush is made of, from the bottom up. `unit` is how many pixels one page unit covers. */
function sheetsOf(kind: BrushKind | "eraser", context: CanvasRenderingContext2D, color: string, size: number, unit: number): Sheet[] {
  const plain = (wide: number, ink: string | CanvasPattern = color): Coat => ({ wide, ink });
  const grain = (wide: number, laid: Laid, restless = false): Coat => ({ wide, ink: laid.pattern, grain: laid, restless });
  const dots = (wide: number, name: "dust" | "mist", restless?: boolean) => grain(wide, brushPattern(context, name, color, 1, unit), restless);
  const wax = (wide: number, layer: number, restless?: boolean) => grain(wide, waxPattern(context, layer, color, unit), restless);
  switch (kind) {
    case "eraser": return [{ opacity: 1, coats: [plain(1.2, "#FFFFFF")] }];
    case "marker": return [{ opacity: 1, coats: [plain(1)] }];
    // The shine is as light as a third of white looks when not quite half of it is seen.
    case "paint": return [{ opacity: 0.55, coats: [plain(1.25)] }, { opacity: 1, coats: [{ ...plain(1.05), under: true }, plain(0.3, mix(color, "#FFFFFF", 0.35 * 0.45))] }];
    case "water": return [{ opacity: 0.22, coats: [plain(1.5)] }, { opacity: 0.28, coats: [plain(1.1)] }, { opacity: 0.16, coats: [plain(0.5)] }];
    case "pencil": return [{ opacity: 0.4, coats: [plain(0.34)] }, { opacity: 1, coats: [dots(0.34, "dust", true)] }];
    case "crayon": return [{ opacity: 0.36, coats: [plain(0.86)] }, { opacity: 0.5, coats: [wax(0.9, 1)] }, { opacity: 1, coats: [wax(1, 0, true), { ...wax(1.07, 2), alpha: 0.8 }] }];
    case "chalk": return [{ opacity: 0.16, coats: [plain(1.05)] }, { opacity: 1, coats: [dots(1.1, "mist", true)] }, { opacity: 0.55, coats: [dots(0.8, "dust")] }];
    case "glitter": return [{ opacity: 1, coats: [plain(1, brushPattern(context, "glitter", color, lerp([0.6, 1, 1.5, 2.1], size), unit).pattern)] }];
    case "rainbow": return [{ opacity: 1, coats: [plain(1, rainbowPattern(context, unit).pattern)] }];
  }
}

/** One stroke's brush, from the moment it touches the paper until it is lifted. */
export class Brush {
  /** From the bottom up. */
  readonly sheets: Sheet[];
  /** How far from the hand's path color can land. */
  readonly reach: number;
  private width: number;
  // The piece that is about to be drawn.
  private steps: Step[] = [];
  private last = false;
  /** Where the brush is put down: there all of it leaves its mark, not only its front. */
  private dab: Point | null = null;
  // How the hand has moved until now.
  private began = false;
  private angle: number | null = null;
  private hard = 1;
  private way: Point = { x: 0, y: 0 };
  private heading: Point | null = null;

  /** `random` tells where the grain lies: the same numbers give the same grain, for a sample that is drawn again and again. */
  constructor(context: CanvasRenderingContext2D, kind: BrushKind | "eraser", color: string, size: number, private unit: number, private random: () => number = Math.random) {
    this.sheets = sheetsOf(kind, context, color, size, unit);
    this.width = strokeWidth(size);
    this.reach = (Math.max(...this.coats.map(({ wide }) => wide)) * this.width) / 2;
    this.coats.forEach((coat) => this.shift(coat));
  }

  private get coats() { return this.sheets.flatMap(({ coats }) => coats); }

  /** Lays a grain down in another place. By whole pixels, so it stays sharp. */
  private shift({ grain }: Coat) {
    const far = () => Math.floor(this.random() * 512) / this.unit;
    grain?.pattern.setTransform(new DOMMatrix().translate(far(), far()).multiply(grain.lies));
  }

  /** Whether the hand turns back here. */
  private turnsBack(from: Point, to: Point) {
    this.way = { x: this.way.x + to.x - from.x, y: this.way.y + to.y - from.y };
    const far = Math.hypot(this.way.x, this.way.y);
    if (far < SURE) return false;
    const now = { x: this.way.x / far, y: this.way.y / far }, { heading } = this;
    this.way = { x: 0, y: 0 };
    if (heading && now.x * heading.x + now.y * heading.y > -0.2) return false;
    this.heading = now;
    return heading !== null;
  }

  /** Follows the hand along a curve, once for each piece, before it is drawn. `press` is how hard a pencil is pressed (1 is normal). */
  follow(from: Point, control: Point, to: Point, press = 1, last = false) {
    const before = this.began ? this.hard : press;
    this.dab = this.began ? null : from;
    this.began = true;
    this.last = last;
    this.hard = press;
    if (this.turnsBack(from, to)) this.coats.filter(({ restless }) => restless).forEach((coat) => this.shift(coat));

    // The curve in straight steps, so short that nobody can tell.
    const count = Math.max(1, Math.ceil(Math.sqrt(Math.hypot(from.x - 2 * control.x + to.x, from.y - 2 * control.y + to.y) / 0.4)));
    const at = (t: number): Point => ({ x: (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * control.x + t * t * to.x, y: (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * control.y + t * t * to.y });
    this.steps = [];
    for (let index = 1, a = from, hard = before; index <= count; index++) {
      const b = at(index / count), next = before + ((press - before) * index) / count;
      if (Math.hypot(b.x - a.x, b.y - a.y) < 0.01) continue;
      const angle = Math.atan2(b.y - a.y, b.x - a.x), bend = angle - (this.angle ?? angle);
      this.steps.push({ from: a, to: b, angle, turn: Math.atan2(Math.sin(bend), Math.cos(bend)), hard: [hard, next] });
      [a, hard, this.angle] = [b, next, angle];
    }
  }

  /** Draws the piece that was followed last, on the sheet with this number. */
  draw(context: CanvasRenderingContext2D, sheet: number) {
    const { dab, steps } = this;
    for (const { wide, ink, alpha = 1, under } of this.sheets[sheet].coats) {
      const radius = (this.width * wide) / 2;
      context.beginPath();
      if (dab) context.arc(dab.x, dab.y, radius * this.hard, 0, Math.PI * 2);
      steps.forEach((step, index) => this.front(context, step, radius, alpha < 1 ? 0.25 : 1, this.last && index === steps.length - 1));
      context.globalAlpha = alpha;
      context.globalCompositeOperation = under ? "destination-over" : "source-over";
      context.fillStyle = ink;
      context.fill();
    }
  }

  /**
   * Adds the paper that the brush newly covers during a step: a crescent in front of the disc it already stood on. Were the
   * whole disc painted again with each step, the soft edges of the stroke and of every grain in it would harden.
   * `lap` is how far, in pixels, it reaches over what was painted before. `last` rounds off the end.
   */
  private front(context: CanvasRenderingContext2D, { from, to, angle, turn, hard }: Step, radius: number, lap: number, last: boolean) {
    const start = radius * hard[0], end = radius * hard[1], pixel = 1 / this.unit;
    // The nose stays a pixel inside the stroke's outline: only the sides draw that, and only once.
    const nose = last ? end : Math.max(0, end - pixel), old = Math.max(0, start - pixel * (1 + lap));
    const left = angle - HALF, right = angle + HALF;
    // On the outer side of a bend, the outline goes around the corner first.
    const back = left - Math.max(0, turn), front = right - Math.min(0, turn);
    context.moveTo(from.x + Math.cos(back) * start, from.y + Math.sin(back) * start);
    if (turn > 0) context.arc(from.x, from.y, start, back, left);
    context.lineTo(to.x + Math.cos(left) * end, to.y + Math.sin(left) * end);
    context.arc(to.x, to.y, nose, left, right);
    context.lineTo(to.x + Math.cos(right) * end, to.y + Math.sin(right) * end);
    context.lineTo(from.x + Math.cos(right) * start, from.y + Math.sin(right) * start);
    if (turn < 0) context.arc(from.x, from.y, start, right, front);
    context.arc(from.x, from.y, old, front, back, true);
    context.closePath();
  }
}
