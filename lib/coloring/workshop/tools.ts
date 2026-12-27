import type { BrushKind } from "../brushes";
import { once } from "../canvas";
import { mix } from "../palettes";
import { paintFill, RAINBOW } from "../textures";
import { between, circle, ease, oblong, shadeCorners, skin, TURN, turnedForm, type Corner, type Place, type Slice } from "./forms";
import type { Finish } from "./light";
import { Model, type Look, type Paint, type Part } from "./model";

// The tools a child colors with. Their outlines and colors are those of the design's drawings; here they are bodies made of
// wood, wax, metal and paint. A tool is measured in the design's units: its tip is at 0 and its body goes down from there.

export type ToolName = BrushKind | "flat" | "eraser";

/** How long a tool is. Seen from above and leaning to the eye, its far end lies as far from the tip as in the design: 1300. */
export const LENGTH = 990;

export const FINISH = {
  paint: { shine: 1, blur: 0.05, glow: 0.12 },
  water: { shine: 1.15, blur: 0.02, glow: 0.8, fibers: [26, 0.5, 0.3, 0] },
  hair: { shine: 0.2, blur: 0.3, fibers: [15, 0.35, 0.75, 1.4] },
  metal: { shine: 1, blur: 0.1, metal: true, fibers: [2, 0.05, 0.12, 0] },
  lacquer: { shine: 0.72, blur: 0.12 },
  wood: { shine: 0.62, blur: 0.14, fibers: [1.2, 0.06, 0.12, 0] },
  bareWood: { shine: 0.12, blur: 0.4, fibers: [4, 0.12, 0.2, 0.1] },
  plastic: { shine: 0.7, blur: 0.08 },
  wax: { shine: 0.55, blur: 0.2, glow: 0.2 },
  paper: { shine: 0.3, blur: 0.32 },
  felt: { shine: 0.1, blur: 0.5, glow: 0.1 },
  chalk: { shine: 0.04, blur: 0.6, fibers: [3, 1.6, 0.15, 0.24], dusty: true },
  rubber: { shine: 0.24, blur: 0.42, glow: 0.35 },
  tube: { shine: 1.1, blur: 0.03, sparkle: 1.4, clear: 0.75 },
} satisfies Record<string, Finish>;

const HAIR = "#C99A62", WOOD = "#EBC697";
export const HANDLE = "#D8974F", METAL = "#CDD2DA", PINK = "#F6A6B6", BLUE = "#2F66D0", WHITE = "#FFFFFF";
export const own = (look: Look) => look.color;
export const always = (color: string) => () => color;
const lighter = (amount: number) => (look: Look) => mix(look.color, WHITE, amount);
const darker = (amount: number) => (look: Look) => mix(look.color, "#1C1C21", amount);

/** A closed end that shows nothing sharp. */
const end = (half: number, round = 14): Corner[] => [[half, LENGTH, round], [0, LENGTH]];
/** A part of a body, between two places, that stands out a little and has soft edges. */
const band = (from: number, to: number, halfFrom: number, halfTo: number, round = 1.4): Corner[] => [[halfFrom - 2.5, from], [halfFrom, from, round], [halfTo, to, round], [halfTo - 2.5, to]];

// --- Brushes ------------------------------------------------------------------------------------------------------------

/** Where hair is: how wide the bunch is this far from its tip. */
type Hair = (down: number) => number;
const pointed: Hair = (down) => 32 * Math.sin((Math.PI / 2) * Math.min(1, Math.max(0, down) / 78) ** 0.94) - 2.4 * ease((down - 78) / 28);

/** Paint around the hairs: a thick coat that ends in a wavy, rounded lip. */
const coat = (hair: Hair, thick: number, wave: (angle: number) => number, slice: Slice = circle, bend: (place: Place) => Place = (place) => place, wrap?: (place: Place, turn: number) => [number, number]) =>
  skin(72, 46, (turn, row) => {
    const angle = (turn - 0.5) * TURN, last = wave(angle), lip = Math.max(0, row - 37) / 8, curl = lip * 2.1;
    const down = row < 37 ? last * (row / 37) ** 1.5 : last + Math.sin(curl) * thick * 1.15;
    const grow = row < 37 ? thick * ease(down / 34) : thick * Math.cos(curl);
    const [x, z] = slice(angle, hair(Math.min(down, last)) + grow, down);
    return bend([x, -down, z]);
  }, wrap);

/** Paint hangs in round lobes, not in points. */
const lobes = (value: number) => Math.sign(value) * Math.abs(value) ** 0.62;
const wave = (angle: number) => 75 + 5.4 * lobes(Math.cos(angle * 5 + 0.5)) + 2.6 * Math.cos(angle * 3 + 1.4);

/** All its colors on the side we look at, a little slanted. */
const rainbow: Paint = (context) => {
  const colors = context.createLinearGradient(6, 22, 66, 70);
  RAINBOW.forEach((color, index) => colors.addColorStop(index / (RAINBOW.length - 1), color));
  context.fillStyle = colors;
  context.fillRect(0, 0, 72, 92);
};

/** The hairs and the paint on them. */
export const brushTip = (paint: Omit<Part, "form">, wrap?: (place: Place, turn: number) => [number, number]): Part[] => [
  { form: coat(pointed, 2.6, wave, circle, undefined, wrap), ...paint },
  { form: turnedForm([[pointed(40), 40], [pointed(56), 56], [pointed(70), 70], [pointed(84), 84], [pointed(96), 96], [29, 108]]), finish: FINISH.hair, tint: always(HAIR) },
];

const roundBrush = (tip: Part[]): Part[] => [
  ...tip,
  { form: turnedForm([[29, 101], [32.5, 100.5, 1.6], [33, 113, 1], [31.2, 115, 1], [31.2, 118, 1], [33.4, 120, 1], [34, 156, 1], [32.2, 158, 1], [32.2, 161, 1], [34.4, 163, 1], [35, 181, 1.6], [31, 182]]), finish: FINISH.metal, tint: always(METAL) },
  { form: turnedForm([[33, 178], [34, 188], [36, 230], [43, 330, 60], [43, 520, 80], [39, 800, 80], [40, LENGTH - 60]]), finish: FINISH.wood, tint: always(HANDLE) },
  { form: turnedForm(band(186, 228, 35.6, 37.6)), finish: FINISH.lacquer, tint: own },
  { form: turnedForm([[38, LENGTH - 66], [41.4, LENGTH - 66, 1.4], ...end(41, 34)]), finish: FINISH.lacquer, tint: own },
];

/** The wide brush that fills: thin hairs in a flat ferrule, on a handle that grows round. */
const flatBrush = (): Part[] => {
  const hair: Hair = (down) => 59.5 - 5 * (1 - ease(down / 9)) - 1.5 * ease((down - 60) / 40);
  // Thin at the tip, thick where the hairs are held.
  const slice: Slice = (angle, half, down) => { const [x, z] = oblong(1, 2.6)(angle, 1, down); return [x * half, z * (half - 59) * 0.9 + z * between(2, 23, Math.min(1, Math.max(0, down) / 70) ** 0.6)]; };
  const arch = ([x, y, z]: Place): Place => [x, y - 5 * (x / 60) ** 2 * (1 - ease(-y / 70)), z];
  // Round enough for the light to change along it.
  const metal = oblong(0.44, 2.35);
  const handle: Slice = (angle, half, down) => { const flat = 1 - ease((down - 176) / 110); return oblong(between(1, 0.4, flat), between(2, 2.4, flat))(angle, half, down); };
  return [
    { form: coat(hair, 2.6, (angle) => 70 + 6.5 * lobes(Math.cos(angle * 9 + 0.4)) + 3 * Math.cos(angle * 4 + 1), slice, arch, ([x, y]) => [(x + 66) / 132, (-y + 6) / 102]), finish: { ...FINISH.paint, fibers: [20, 0.6, 0.1, 0] }, pattern: { width: 132, height: 102, fine: 2, paint: (context, { fill = "solid", color, color2 = color, scale = 1 }) => { context.translate(66, 6); context.clearRect(-66, -6, 132, 102); paintFill(context, { kind: fill, color, color2, scale: Math.min(1.6, scale) }, { x0: -66, y0: -6, x1: 66, y1: 96 }, 2); } } },
    { form: turnedForm([[59, 30], [58.6, 60], [58, 84], [57, 108]], { slice, columns: 72, wrap: ([x, y]) => [x / 180, -y / 100] }), finish: { ...FINISH.hair, fibers: [15, 0.35, 0.75, 1.4] }, tint: always(HAIR) },
    { form: turnedForm([[56, 99], [62, 98, 1.8], [62, 109, 1], [60.4, 111, 1], [60.4, 114, 1], [62, 116, 1], [62, 146, 1], [60.4, 148, 1], [60.4, 151, 1], [62, 153, 1], [62, 164, 1.8], [57, 165]], { slice: metal, columns: 72 }), finish: FINISH.metal, tint: always(METAL) },
    { form: turnedForm([[58, 160], [60, 178, 14], [36, 226, 26], [27, 290, 40], [33, 470, 90], [43, 760, 90], [42, LENGTH - 60]], { slice: handle, columns: 72 }), finish: FINISH.wood, tint: always(HANDLE) },
    { form: turnedForm([[40, LENGTH - 66], [43.4, LENGTH - 66, 1.4], ...end(43, 36)]), finish: FINISH.lacquer, tint: own },
  ];
};

// --- Sticks -------------------------------------------------------------------------------------------------------------

/** Six sides with soft edges, and more spots along each side than it needs, for the wavy edge of the lacquer. */
const hexagon = once(() => {
  const spots: [number, number][] = [];
  const apothem = 32, soft = 9, middle = (apothem - soft) / Math.cos(Math.PI / 6);
  for (let corner = 0; corner < 6; corner++) {
    const at = (corner * TURN) / 6;
    const arc = [-2, -1, 0, 1, 2].map((step): [number, number] => { const a = at + (step * Math.PI) / 12; return [Math.sin(at) * middle + Math.sin(a) * soft, Math.cos(at) * middle + Math.cos(a) * soft]; });
    const a = at + TURN / 6 - Math.PI / 6, next: [number, number] = [Math.sin(at + TURN / 6) * middle + Math.sin(a) * soft, Math.cos(at + TURN / 6) * middle + Math.cos(a) * soft];
    // The sides bulge a little: on a quite flat one the light would be the same all over.
    spots.push(...arc, ...[1, 2, 3, 4, 5, 6, 7].map((step): [number, number] => { const t = step / 8, out = 1 + 0.12 * t * (1 - t); return [between(arc[4][0], next[0], t) * out, between(arc[4][1], next[1], t) * out]; }));
  }
  return spots;
});

const pencil = (): Part[] => {
  const spots = hexagon(), sides = spots.length, spot = (turn: number) => spots[Math.round(turn * sides) % sides];
  // The sharpener cuts a cone. Where a side of the pencil lies further out, it is cut further down: that makes the waves.
  const cone = (down: number) => 10 + (down - 28) * 0.385, cut = (x: number, z: number) => 28 + (Math.hypot(x, z) - 10) / 0.385;
  const thicker = (down: number) => 1 + (0.3 * down) / LENGTH;
  const steps = [0, 1.2, 4, 10, 20, 40, 80, 160, 300, 500, 700, LENGTH - 180];
  return [
    { form: turnedForm([[0, 0], [2.6, 0.4, 2], [10.4, 28.5]]), finish: { ...FINISH.wax, shine: 0.5 }, tint: own },
    { form: skin(sides, 10, (turn, row) => { const [x, z] = spot(turn), down = between(27, cut(x, z) + 0.6, row / 9), scale = cone(down) / Math.hypot(x, z); return [x * scale, -down, z * scale]; }), finish: FINISH.bareWood, tint: always(WOOD) },
    { form: skin(sides, steps.length, (turn, row) => { const [x, z] = spot(turn), down = cut(x, z) + steps[row], scale = thicker(down) * (row ? 1 : 0.975); return [x * scale, -down, z * scale]; }), finish: FINISH.lacquer, tint: own },
    { form: skin(sides, 4, (turn, row) => { const [x, z] = spot(turn), scale = thicker(LENGTH) * (row % 3 ? 1.02 : 0.99); return [x * scale, -(LENGTH - [96, 96, 84, 84][row]), z * scale]; }), finish: FINISH.lacquer, tint: always(WHITE) },
    { form: skin(sides, 12, (turn, row) => { const [x, z] = spot(turn), bend = Math.max(0, row - 2) / 9, scale = thicker(LENGTH) * (row ? 1.03 * Math.cos((bend * Math.PI) / 2) ** 0.7 : 1); return [x * scale, -(row < 2 ? LENGTH - 84 : LENGTH - 26 + 26 * Math.sin((bend * Math.PI) / 2)), z * scale]; }), finish: FINISH.lacquer, tint: darker(0.22) },
  ];
};

const crayon = (): Part[] => [
  { form: turnedForm([[0, 0], [11, 0.6, 9], [33, 66, 3], [37.6, 69, 3], [39.5, 116]]), finish: FINISH.wax, tint: own },
  { form: turnedForm([[38, 109.5], [43, 108, 1.6], [46, LENGTH - 46, 1.6], [42, LENGTH - 45]]), finish: FINISH.paper, tint: lighter(0.3) },
  { form: turnedForm(band(122, 136, 43.7, 43.8, 0.6)), finish: FINISH.paper, tint: darker(0.45) },
  { form: turnedForm(band(145, 152, 43.8, 43.8, 0.6)), finish: FINISH.paper, tint: darker(0.45) },
  { form: turnedForm(band(322, 333, 44.4, 44.5, 0.6)), finish: FINISH.paper, tint: darker(0.45) },
  { form: turnedForm(band(LENGTH - 84, LENGTH - 70, 46.6, 46.6, 0.6)), finish: FINISH.paper, tint: darker(0.45) },
  { form: turnedForm([[42, LENGTH - 52], ...end(43, 9)]), finish: FINISH.wax, tint: own },
];

const marker = (): Part[] => {
  const slant = ([x, y, z]: Place): Place => [x, y + (x * 0.42 - 1.2) * (1 - ease(-y / 30)), z];
  return [
    { form: turnedForm([[0, 0], [7, 0], [13, 0, 3.4], [15.5, 42]], { slice: oblong(0.66, 5), bend: slant }), finish: FINISH.felt, tint: own },
    { form: turnedForm([[13, 35], [18.4, 34, 1.8], [21, 42, 3], [36.5, 88, 3], [36.5, 91]]), finish: FINISH.plastic, tint: always("#E3E6EB") },
    { form: turnedForm([[34, 90], [39.4, 89.5, 1.8], [40.2, 118, 1.2], [38, 119]]), finish: FINISH.plastic, tint: own },
    { form: turnedForm([[38, 119], [40.2, 120, 1], [43, 520, 40], [44, LENGTH - 60]]), finish: FINISH.plastic, tint: always(WHITE) },
    { form: turnedForm(band(190, 250, 41.2, 41.6, 0.8)), finish: FINISH.plastic, tint: own },
    { form: turnedForm([[42, LENGTH - 78], [45.4, LENGTH - 78, 1.6], ...end(44, 12)]), finish: FINISH.plastic, tint: own },
  ];
};

/** Worn on one side, pale with dust there, and nowhere quite even: it has been used. */
const chalk = (): Part[] => {
  const worn = (angle: number) => 13 + 5 * Math.sin(angle - 0.4) + 1.6 * Math.sin(angle * 4 + 1) + 1.1 * Math.sin(angle * 9);
  const body = (angle: number, half: number, down: number): Place => {
    const [x, z] = circle(angle, half, down), near = 1 - ease(down / 60), dent = Math.sin(x * 0.17 + 1) * Math.cos(z * 0.21) + 0.6 * Math.sin(x * 0.4 + z * 0.33);
    return [x + dent * 0.8 * near, -down - near * (Math.max(0, x + 6) * 0.24 + dent * 0.8), z + dent * 0.7 * near];
  };
  const angleOf = (turn: number) => (turn - 0.5) * TURN;
  return [
    { form: skin(64, 16, (turn, row) => { const angle = angleOf(turn), last = worn(angle), t = (row - 7) / 8, half = row < 7 ? (row / 7) * 22 : between(22, 32, Math.sin((Math.min(1, t * 1.25) * Math.PI) / 2)); return body(angle, half, row < 7 ? 0 : last * (1 - Math.sqrt(1 - t * t))); }), finish: FINISH.chalk, tint: lighter(0.56) },
    { form: skin(64, 12, (turn, row) => { const angle = angleOf(turn), last = worn(angle), down = [last - 1, last, last + 1.5, last + 5, 30, 40, 60, 100, 200, 400, 700, LENGTH - 12][row]; return body(angle, row ? between(32, 37, down / LENGTH) : 30.5, down); }), finish: FINISH.chalk, tint: lighter(0.25) },
    { form: turnedForm([[37, LENGTH - 12.5], [37, LENGTH, 11], [0, LENGTH]]), finish: FINISH.chalk, tint: lighter(0.25) },
  ];
};

const glitter = (): Part[] => [
  { form: turnedForm([[0, 0], [6, 0, 3.4], [19, 74, 2], [19, 80]]), finish: FINISH.plastic, tint: always("#F1F2F4") },
  // Ribs all around, to turn it with.
  { form: skin(168, 7, (turn, row) => { const half = [17, 26.5, 27.6, 30.6, 31.4, 30, 26][row], angle = (turn - 0.5) * TURN, rib = row > 0 && row < 6 ? 0.8 * Math.cos(angle * 28) : 0; return [Math.sin(angle) * (half + rib), -[71.4, 71.4, 73, 105, 107.4, 108.6, 108.6][row], Math.cos(angle) * (half + rib)]; }), finish: FINISH.plastic, tint: darker(0.2) },
  { form: turnedForm([[24, 106], [36, 107, 5], [57, 122, 20], [58, 164, 30], [61, LENGTH - 60], [61.4, LENGTH - 52]], { wrap: ([, y], turn) => [turn * 2 + 0.5, (-y - 50) / 246] }), finish: FINISH.tube, pattern: { width: 188, height: 246, fine: 512 / 246, repeats: true, paint: (context, { color }) => paintFill(context, { kind: "glitter", color, color2: color, scale: 1.06 }, { x0: 0, y0: 0, x1: 188, y1: 246 }, 512 / 246) } },
  { form: turnedForm([[58, LENGTH - 60], [63.6, LENGTH - 60, 2], ...end(63.6, 14)]), finish: FINISH.plastic, tint: darker(0.2) },
];

const eraser = (): Part[] => {
  const rubber = oblong(0.62, 3.2), sleeve = oblong(0.62, 3.4);
  const stripe = (from: number, to: number, half: number): Part => ({ form: turnedForm(band(from, to, half, half + 0.4, 0.5), { slice: sleeve, columns: 72 }), finish: { shine: 0.5, blur: 0.16 }, tint: always(WHITE) });
  return [
    { form: turnedForm([[0, 0], [20, 0], [47, 0.5, 27], [48.5, 60], [49, 124]], { slice: rubber, columns: 72 }), finish: FINISH.rubber, tint: always(PINK) },
    { form: turnedForm([[49, 113.4], [53.4, 112, 1.6], [57, LENGTH - 40, 1.6], [52, LENGTH - 39]], { slice: sleeve, columns: 72 }), finish: { shine: 0.5, blur: 0.16 }, tint: always(BLUE) },
    stripe(148, 186, 54.2), stripe(222, 260, 54.6),
    { form: turnedForm([[52, LENGTH - 50], [52.5, LENGTH, 16], [0, LENGTH]], { slice: rubber, columns: 72 }), finish: FINISH.rubber, tint: always(PINK) },
  ];
};

// --- All of them --------------------------------------------------------------------------------------------------------

const shaded = (make: () => Part[]) => once(() => { const parts = make(); shadeCorners(parts.map((part) => part.form)); return parts; });
const paintBrush = shaded(() => roundBrush(brushTip({ finish: FINISH.paint, tint: own }, ([x, y]) => [(x + 36) / 72, -y / 92])));

/** The bodies are made when they are first needed, and shared by everyone who shows them. */
const PARTS: Record<ToolName, () => Part[]> = {
  pencil: shaded(pencil), crayon: shaded(crayon), marker: shaded(marker), chalk: shaded(chalk), glitter: shaded(glitter), eraser: shaded(eraser), flat: shaded(flatBrush),
  paint: paintBrush,
  water: shaded(() => roundBrush(brushTip({ finish: FINISH.water, tint: lighter(0.42) }))),
  // The same brush, dipped into all colors.
  rainbow: () => paintBrush().map((part, index) => (index ? part : { form: part.form, finish: FINISH.paint, pattern: { width: 72, height: 92, fine: 2, paint: rainbow } })),
};

export const makeTool = (name: ToolName) => new Model(PARTS[name]());

/** Half the width of a tool at a distance from its tip, for its shadow. */
export const reachOf = (name: ToolName) => REACH[name];
const line = (...points: [down: number, half: number][]) => (down: number) => {
  const next = points.findIndex(([at]) => at >= down);
  if (next <= 0) return points[next < 0 ? points.length - 1 : 0][1];
  const [from, a] = points[next - 1], [to, b] = points[next];
  return between(a, b, (down - from) / (to - from));
};
const brushReach = line([0, 1], [20, 16], [70, 33], [230, 37], [400, 43], [LENGTH, 41]);
const REACH: Record<ToolName, (down: number) => number> = {
  paint: brushReach, water: brushReach, rainbow: brushReach,
  pencil: line([0, 1], [90, 34], [LENGTH, 45]), crayon: line([0, 9], [66, 34], [110, 43], [LENGTH, 46]), marker: line([0, 13], [40, 17], [90, 38], [LENGTH, 45]),
  chalk: line([0, 26], [LENGTH, 36]), glitter: line([0, 4], [74, 19], [110, 36], [160, 58], [LENGTH, 63]), eraser: line([0, 34], [26, 47], [LENGTH, 57]),
  flat: line([0, 56], [164, 62], [226, 38], [290, 28], [700, 42], [LENGTH, 43]),
};
