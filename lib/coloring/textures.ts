import { lerp, makeCanvas, once, recent, seeded, type Box, type Point } from "./canvas";
import { luminance, mix } from "./palettes";

// What a shape can be filled with: plain color, blends, and patterns drawn in the chosen color. They are the design's,
// down to where each dot lies, and so are the grains that pencils, chalk and glitter leave on the paper.
// All sizes are in page units: a page is 1200 units wide, however large it is on screen.

export const FILL_KINDS = [
  "solid", "gradient", "fade", "glow", "pillow", "shine", "glitter", "grain", "crackle", "braid", "fabric",
  "wood", "bricks", "stone", "grass", "fur", "scales", "flowers", "leaves", "waves",
] as const;
export type FillKind = (typeof FILL_KINDS)[number];

const PLAIN: ReadonlySet<FillKind> = new Set(["solid", "gradient", "fade", "glow", "pillow"]);
/** Whether there is a pattern in a fill, so that its size can be chosen. */
export const hasTexture = (kind: FillKind) => !PLAIN.has(kind);
/** How large the pattern is drawn, for a size from 0 to 3. */
export const textureScale = (value: number) => lerp([0.55, 1, 1.6, 2.4], value);

export type FillStyle = { kind: FillKind; color: string; /** The other end of a blend. */ color2: string; /** 1 is the pattern's own size. */ scale: number };
/** Stipple gets denser each time it is tapped on: from level 1 to 4, where no paper is left. Each tap turns the dots a little further. */
export type Dots = { level: number; taps: number };

export const RAINBOW = ["#E23D3D", "#F47B20", "#F9C22E", "#5DAE3C", "#2F9BD0", "#6A45B8", "#E8559A"];

// --- Shapes as SVG paths -------------------------------------------------------------------------------------------

const n1 = (value: number) => value.toFixed(1);
const circle = (x: number, y: number, r: number) => `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(2 * r)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-2 * r)} 0Z`;

function starPath(x: number, y: number, outer: number, inner: number, points: number) {
  return `M${Array.from({ length: points * 2 }, (_, index) => {
    const angle = (index * Math.PI) / points - Math.PI / 2;
    const reach = index % 2 ? inner : outer;
    return `${n1(x + Math.cos(angle) * reach)} ${n1(y + Math.sin(angle) * reach)}`;
  }).join("L")}Z`;
}

type Pair = [number, number];

/** Cells, blades and hairs: the uneven patterns. */
const organic = once(() => {
  const random = seeded(19);
  const size = 120;
  const jitter = Array.from({ length: 5 }, () => Array.from({ length: 10 }, (): Pair => [(random() - 0.5) * 8, (random() - 0.5) * 9]));
  const corner = (row: number, column: number): Pair => { const [dx, dy] = jitter[row % 5][column % 10]; return [column * 12 + dx, row * 24 + dy]; };
  const shrink = (cell: Pair[], scale: number, dx = 0, dy = 0): Pair[] => {
    const cx = cell.reduce((sum, [x]) => sum + x, 0) / cell.length;
    const cy = cell.reduce((sum, [, y]) => sum + y, 0) / cell.length;
    return cell.map(([x, y]) => [cx + (x - cx) * scale + dx, cy + (y - cy) * scale + dy]);
  };
  const sharp = (cell: Pair[]) => `M${cell.map(([x, y]) => `${n1(x)} ${n1(y)}`).join("L")}Z`;
  const soft = (cell: Pair[]) => {
    const between = (a: Pair, b: Pair) => `${n1((a[0] + b[0]) / 2)} ${n1((a[1] + b[1]) / 2)}`;
    return `M${between(cell[cell.length - 1], cell[0])}${cell.map((point, index) => `Q${n1(point[0])} ${n1(point[1])} ${between(point, cell[(index + 1) % cell.length])}`).join("")}Z`;
  };
  // Drawn again across each edge, so the pattern goes on where one tile meets the next.
  const wrap = (cell: Pair[], draw: (cell: Pair[]) => string) => ([[0, 0], [-size, 0], [0, -size], [-size, -size]] as Pair[]).map(([dx, dy]) => draw(cell.map(([x, y]) => [x + dx, y + dy]))).join("");

  const paths = { crack: "", crackLight: "", stone: "", stoneDark: "", stonePale: "", stoneLight: "", blades: "", bladesPale: "", hair: "", hairPale: "" };
  let count = 0;
  for (let row = 0; row < 5; row++) {
    for (let index = 0; index < 5; index++) {
      const column = 2 * index + (row % 2);
      const cell = [corner(row, column), corner(row, column + 1), corner(row, column + 2), corner(row + 1, column + 2), corner(row + 1, column + 1), corner(row + 1, column)];
      const pebble = wrap(shrink(cell, 0.84), soft);
      paths.crack += wrap(shrink(cell, 0.9), sharp);
      paths.crackLight += wrap(shrink(cell, 0.7, -1, -1.2), sharp);
      paths.stone += pebble;
      if (count % 3 === 0) paths.stoneDark += pebble;
      if (count % 3 === 1) paths.stonePale += pebble;
      paths.stoneLight += wrap(shrink(cell, 0.46, -2, -2.6), soft);
      count++;
    }
  }
  for (const line of [20, 40, 60]) {
    for (let x = 0; x < 60; x += 2.6 + random() * 2.4) {
      const height = 13 + random() * 12, width = 2.4 + random() * 1.6, lean = (random() - 0.5) * 9, foot = line + (random() - 0.5) * 16;
      const blade = ([[0, 0], [-60, 0], [60, 0], [0, 60], [0, -60]] as Pair[]).map(([dx, dy]) => {
        const left = x + dx, bottom = foot + dy;
        return `M${n1(left)} ${n1(bottom)}Q${n1(left + width / 2 + lean * 0.3)} ${n1(bottom - height * 0.6)} ${n1(left + width / 2 + lean)} ${n1(bottom - height)}Q${n1(left + width * 0.9 + lean * 0.3)} ${n1(bottom - height * 0.5)} ${n1(left + width)} ${n1(bottom)}Z`;
      }).join("");
      if (random() < 0.5) paths.blades += blade; else paths.bladesPale += blade;
    }
  }
  for (let index = 0; index < 76; index++) {
    const x = random() * 60, y = random() * 60, length = 9 + random() * 7, angle = 0.45 + (random() - 0.5) * 0.5;
    const dx = Math.cos(angle) * length, dy = Math.sin(angle) * length, nx = -dy / length, ny = dx / length;
    const hair = ([[0, 0], [-60, 0], [0, -60], [-60, -60]] as Pair[]).map(([ox, oy]) => {
      const left = x + ox, top = y + oy;
      return `M${n1(left)} ${n1(top)}Q${n1(left + dx / 2 + nx * 2.2)} ${n1(top + dy / 2 + ny * 2.2)} ${n1(left + dx)} ${n1(top + dy)}Q${n1(left + dx / 2 + nx * 0.6)} ${n1(top + dy / 2 + ny * 0.6)} ${n1(left)} ${n1(top)}Z`;
    }).join("");
    if (index % 2) paths.hair += hair; else paths.hairPale += hair;
  }
  return paths;
});

const woodGrain = once(() => {
  const random = seeded(31);
  const band = (y: number, wave: number, thick: number) => `M0 ${n1(y)}Q30 ${n1(y - wave)} 60 ${n1(y)}T120 ${n1(y)}V${n1(y + thick)}Q90 ${n1(y + thick + wave)} 60 ${n1(y + thick)}T0 ${n1(y + thick)}Z`;
  let dark = "", light = "", hairLight = "", hairDark = "";
  for (let y = 7; y < 116; y += 5.5 + random() * 5) { if (y % 60 < 6) continue; dark += band(y, 1.5 + random() * 4, 0.8 + random() * 1.9); }
  for (let y = 10; y < 114; y += 13 + random() * 9) light += band(y, 2 + random() * 3, 1 + random() * 1.6);
  for (let index = 0; index < 44; index++) {
    const y = random() * 118, line = `M0 ${n1(y)}H120V${n1(y + 0.4 + random() * 0.9)}H0Z`;
    if (index % 2) hairLight += line; else hairDark += line;
  }
  const ring = (cx: number, cy: number, rx: number, ry: number, ix: number, iy: number) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0ZM${cx - ix} ${cy}a${ix} ${iy} 0 1 1 ${2 * ix} 0a${ix} ${iy} 0 1 1 ${-2 * ix} 0Z`;
  const knots = ring(38, 32, 13, 7, 11, 5.6) + ring(38, 32, 8, 4.2, 6.2, 3) + circle(38, 32, 2.2) + ring(92, 94, 9, 5, 7.4, 3.8) + circle(92, 94, 1.8);
  return { dark, light, hairLight, hairDark, knots };
});

const flakes = once(() => {
  const random = seeded(77);
  const chips = (count: number, smallest: number, spread: number) => Array.from({ length: count }, () => {
    const x = 6 + random() * 108, y = 6 + random() * 108, size = smallest + random() * spread, turn = random() * 3;
    return `M${[0, 1, 2, 3].map((side) => `${n1(x + Math.cos(turn + side * 1.571) * size)} ${n1(y + Math.sin(turn + side * 1.571) * size * 0.8)}`).join("L")}Z`;
  }).join("");
  // Dots all over a tile of 110. Those near an edge are drawn again across it.
  const dots = (count: number, margin: number, smallest: number, spread: number) => Array.from({ length: count }, () => {
    const x = random() * 110, y = random() * 110, r = smallest + random() * spread;
    const near = (value: number) => [-110, 0, 110].map((away) => value + away).filter((at) => at > -margin && at < 110 + margin);
    return near(x).flatMap((left) => near(y).map((top) => circle(left, top, r))).join("");
  }).join("");
  const twinkles = ([[24, 30, 11], [82, 20, 8], [60, 66, 13], [96, 90, 10], [22, 96, 8]] as [number, number, number][]).map(([x, y, r]) => starPath(x, y, r, r * 0.22, 4)).join("");
  // The random numbers have to be used in this order for everything to lie where it does in the design.
  const [dark, light, pale, white] = [chips(60, 2.5, 3), chips(60, 2.5, 3), chips(40, 2, 2.6), chips(22, 1.6, 2.4)];
  const dust = dots(620, 4, 1.1, 2.4), mist = dots(210, 3, 0.8, 2);
  // There it goes on with patterns that this tool does not have: their numbers are passed over.
  for (let index = 0; index < 304; index++) random();
  return { dark, light, pale, white, twinkles, dust, mist, stipple: [183, 220, 280].map((count) => dots(count, 5, 1.5, 2.8)) };
});

// --- Patterns ------------------------------------------------------------------------------------------------------

type Mark = { d: string; fill: string; alpha?: number };
type Tile = { size: number; background: string | null; marks: Mark[]; /** On top of the chosen pattern size. */ scale?: number };

function tileFor(kind: FillKind, color: string, level = 2): Tile {
  const lighter = (amount: number) => mix(color, "#FFFFFF", amount);
  const darker = (amount: number) => mix(color, "#1C1C21", amount);
  const light = luminance(color);
  // Tones that show on any color: dark marks on a pale one, pale marks on a dark one.
  const pale = light > 200 ? darker(0.16) : lighter(0.55);
  const shade = light < 70 ? lighter(0.28) : darker(0.42);
  const shine = light > 200 ? "#FFFFFF" : lighter(0.82);

  switch (kind) {
    case "glitter": { const f = flakes(); return { size: 120, scale: 0.8, background: color, marks: [{ d: f.dark, fill: darker(0.3) }, { d: f.light, fill: lighter(0.35) }, { d: f.pale, fill: lighter(0.7) }, { d: f.white, fill: "#FFFFFF" }, { d: f.twinkles, fill: "#FFFFFF" }] }; }
    case "grain": return { size: 110, scale: 0.85, background: null, marks: [{ d: flakes().stipple[level - 1], fill: color }] };
    case "crackle": { const o = organic(); return { size: 120, background: shade, marks: [{ d: o.crack, fill: color }, { d: o.crackLight, fill: shine, alpha: 0.2 }] }; }
    case "stone": { const o = organic(); return { size: 120, background: pale, marks: [{ d: o.stone, fill: color }, { d: o.stoneDark, fill: shade, alpha: 0.22 }, { d: o.stonePale, fill: shine, alpha: 0.18 }, { d: o.stoneLight, fill: shine, alpha: 0.22 }] }; }
    case "grass": { const o = organic(); return { size: 60, background: color, marks: [{ d: o.blades, fill: shade, alpha: 0.4 }, { d: o.bladesPale, fill: pale, alpha: 0.78 }] }; }
    case "fur": { const o = organic(); return { size: 60, background: color, marks: [{ d: o.hair, fill: shade, alpha: 0.5 }, { d: o.hairPale, fill: shine, alpha: 0.5 }] }; }
    case "fabric": return { size: 20, background: color, marks: [
      { d: "M0 0H10V10H0ZM10 10H20V20H10Z", fill: pale, alpha: 0.55 },
      { d: "M0 3H10V4H0ZM0 6.5H10V7.5H0ZM10 13H20V14H10ZM10 16.5H20V17.5H10Z", fill: shade, alpha: 0.28 },
      { d: "M13 0H14V10H13ZM16.5 0H17.5V10H16.5ZM3 10H4V20H3ZM6.5 10H7.5V20H6.5Z", fill: shade, alpha: 0.34 },
    ] };
    case "braid": {
      const strand = (cx: number, cy: number, rx: number, ry: number, angle: number) => `M${Array.from({ length: 18 }, (_, index) => {
        const at = (index / 18) * 6.283, x = Math.cos(at) * rx, y = Math.sin(at) * ry;
        return `${n1(cx + x * Math.cos(angle) - y * Math.sin(angle))} ${n1(cy + x * Math.sin(angle) + y * Math.cos(angle))}`;
      }).join("L")}Z`;
      const places: [number, number, number][] = [[10, 5, 0.61], [10, 25, 0.61], [10, 45, 0.61], [30, 15, -0.61], [30, 35, -0.61], [30, -5, -0.61]];
      const all = (dx: number, dy: number, rx: number, ry: number) => places.map(([x, y, angle]) => strand(x + dx, y + dy, rx, ry, angle)).join("");
      return { size: 40, background: light < 70 ? lighter(0.1) : darker(0.2), marks: [{ d: all(1, 1.8, 11.4, 6.6), fill: shade, alpha: 0.4 }, { d: all(0, 0, 11.4, 6.6), fill: light > 200 ? darker(0.05) : lighter(0.2) }, { d: all(-1.2, -1.6, 6.5, 1.5), fill: shine, alpha: 0.55 }] };
    }
    case "waves": {
      const wave = (y: number, thick: number) => `M0 ${y}Q12 ${y - 12} 24 ${y}T48 ${y}V${y + thick}Q36 ${y + thick + 12} 24 ${y + thick}T0 ${y + thick}Z`;
      return { size: 48, background: color, marks: [{ d: wave(17, 2.2) + wave(41, 2.2), fill: shade, alpha: 0.26 }, { d: wave(10, 7) + wave(34, 7), fill: pale }, { d: wave(8, 1.8) + wave(32, 1.8), fill: shine, alpha: 0.6 }] };
    }
    case "scales": {
      const places: Pair[] = [[0, 10], [-20, 30], [20, 30], [-20, -10], [20, -10]];
      const arcs = (dy: number, inner: number) => places.map(([x, y]) => `M${x} ${y + dy}A20 20 0 0 0 ${x + 40} ${y + dy}A20 ${inner} 0 0 1 ${x} ${y + dy}Z`).join("");
      return { size: 40, background: color, marks: [{ d: arcs(3.5, 14), fill: shade, alpha: 0.34 }, { d: arcs(0, 14.5), fill: pale }, { d: arcs(-0.8, 18.4), fill: shine, alpha: 0.5 }] };
    }
    case "bricks": {
      let mortar = "", top = "", bottom = "";
      for (let row = 0; row < 4; row++) {
        const y = row * 20;
        mortar += `M0 ${y}H80V${y + 3}H0Z`;
        top += `M0 ${y + 3}H80V${y + 4.8}H0Z`;
        bottom += `M0 ${y + 18}H80V${y + 20}H0Z`;
        for (const start of [0, 40]) { const x = start + (row % 2) * 20; mortar += `M${x} ${y + 3}H${x + 3}V${y + 20}H${x}Z`; }
      }
      return { size: 80, background: color, marks: [
        { d: "M3 3H40V20H3ZM63 23H80V40H63ZM0 23H20V40H0ZM43 43H80V60H43ZM23 63H60V80H23Z", fill: shade, alpha: 0.2 },
        { d: "M43 3H80V20H43ZM3 43H40V60H3Z", fill: shine, alpha: 0.18 },
        { d: top, fill: shine, alpha: 0.3 }, { d: bottom, fill: shade, alpha: 0.32 }, { d: mortar, fill: pale },
      ] };
    }
    case "wood": {
      const w = woodGrain();
      return { size: 120, background: color, marks: [
        { d: w.light, fill: shine, alpha: 0.3 }, { d: w.dark, fill: shade, alpha: 0.38 }, { d: w.knots, fill: shade, alpha: 0.46 },
        { d: "M0 0H120V2.2H0ZM0 60H120V62.2H0ZM84 2H86V60H84ZM30 62H32V120H30Z", fill: shade, alpha: 0.58 },
        { d: "M0 2.2H120V3.4H0ZM0 62.2H120V63.4H0Z", fill: shine, alpha: 0.36 },
      ] };
    }
    case "flowers": {
      const petals = (x: number, y: number, spread: number, r: number) => [0, 1, 2, 3, 4].map((petal) => circle(x + Math.cos(petal * 1.2566 - 1.5708) * spread, y + Math.sin(petal * 1.2566 - 1.5708) * spread, r)).join("");
      return { size: 56, background: color, marks: [{ d: petals(17.4, 18, 7.5, 5.5) + petals(44.2, 44.8, 6, 4.4), fill: shade, alpha: 0.26 }, { d: petals(16, 16, 7.5, 5.5) + petals(43, 43, 6, 4.4), fill: pale }, { d: circle(16, 16, 4.2) + circle(43, 43, 3.4), fill: "#F9C22E" }, { d: circle(14.8, 14.8, 1.3) + circle(42, 42, 1.1), fill: "#FFFFFF", alpha: 0.7 }] };
    }
    case "leaves": {
      const pair = (dx: number, dy: number) => `M${6 + dx} ${28 + dy}Q${7 + dx} ${9 + dy} ${26 + dx} ${6 + dy}Q${25 + dx} ${25 + dy} ${6 + dx} ${28 + dy}ZM${50 + dx} ${32 + dy}Q${31 + dx} ${33 + dy} ${30 + dx} ${52 + dy}Q${49 + dx} ${51 + dy} ${50 + dx} ${32 + dy}Z`;
      return { size: 56, background: color, marks: [{ d: pair(1.5, 2), fill: shade, alpha: 0.28 }, { d: pair(0, 0), fill: pale }, { d: "M6 28Q14 15 26 6Q17.5 18.5 6 28ZM50 32Q41.5 43.5 30 52Q38 39 50 32Z", fill: shade, alpha: 0.42 }] };
    }
    // The others have no pattern, or draw theirs over a blend.
    default: return { size: 120, background: color, marks: [] };
  }
}

const keepTile = recent<HTMLCanvasElement>(48);

/** One tile of a pattern as a picture, drawn at `sharpness` pixels for each unit. */
function drawTile(key: string, { size, background, marks }: Tile, sharpness: number) {
  const pixels = Math.max(8, Math.round(size * sharpness));
  return keepTile(`${key}|${pixels}`, () => {
    const { canvas, context } = makeCanvas(pixels, pixels);
    context.scale(pixels / size, pixels / size);
    if (background) { context.fillStyle = background; context.fillRect(0, 0, size, size); }
    for (const mark of marks) {
      context.globalAlpha = mark.alpha ?? 1;
      context.fillStyle = mark.fill;
      context.fill(new Path2D(mark.d));
    }
    return canvas;
  });
}

/** A pattern, and how it lies on the page: with that it can be moved. */
export type Laid = { pattern: CanvasPattern; lies: DOMMatrix };

/** Lays tiles side by side. `size` is how many page units one covers. */
export function layTiles(context: CanvasRenderingContext2D, tile: HTMLCanvasElement, size: number, turn = 0): Laid {
  const pattern = context.createPattern(tile, "repeat");
  if (!pattern) throw new Error("This browser cannot draw.");
  const lies = new DOMMatrix().rotate(turn).scale(size / tile.width);
  pattern.setTransform(lies);
  return { pattern, lies };
}

/** `unit` is how many pixels one page unit covers. */
function layPattern(context: CanvasRenderingContext2D, key: string, tile: Tile, scale: number, turn: number, unit: number) {
  const drawn = scale * (tile.scale ?? 1);
  // Lying straight, each of its pixels falls on one of the page's, and it stays sharp. Turned, it is drawn finer instead.
  if (turn % 90 === 0) { const made = drawTile(key, tile, unit * drawn); return layTiles(context, made, made.width / unit, turn); }
  return layTiles(context, drawTile(key, tile, Math.min(4, unit * drawn * 1.5)), drawn * tile.size, turn);
}

/** What some brushes leave on the paper: the dots of a pencil (dust), those of chalk (mist), and glitter. */
export function brushPattern(context: CanvasRenderingContext2D, kind: "dust" | "mist" | "glitter", color: string, scale: number, unit: number) {
  const tile: Tile = kind === "glitter" ? tileFor(kind, color) : { size: 110, scale: kind === "dust" ? 0.62 : 0.9, background: null, marks: [{ d: flakes()[kind], fill: color }] };
  return layPattern(context, `${kind}|${color}`, tile, scale, 0, unit);
}

/** The rainbow that runs over the whole page, from its top left corner on, again and again. */
export function rainbowPattern(context: CanvasRenderingContext2D, unit: number) {
  const length = Math.hypot(170, 90), turn = (Math.atan2(90, 170) * 180) / Math.PI;
  const made = keepTile(`rainbow|${unit}`, () => {
    const { canvas, context: tile } = makeCanvas(length * unit, 32);
    tile.fillStyle = withStops(tile.createLinearGradient(0, 0, canvas.width, 0), [...RAINBOW, RAINBOW[0]]);
    tile.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
  });
  return layTiles(context, made, length, turn);
}

// --- Filling -------------------------------------------------------------------------------------------------------

function withStops(gradient: CanvasGradient, colors: string[]) {
  colors.forEach((color, index) => gradient.addColorStop(index / (colors.length - 1), color));
  return gradient;
}

/** A gradient that runs back and forth along a line until it has covered the whole box. */
function mirrored(context: CanvasRenderingContext2D, from: Point, to: Point, colors: string[], box: Box) {
  const dx = to.x - from.x, dy = to.y - from.y, length2 = dx * dx + dy * dy || 1;
  const along = [[box.x0, box.y0], [box.x1, box.y0], [box.x0, box.y1], [box.x1, box.y1]].map(([x, y]) => ((x - from.x) * dx + (y - from.y) * dy) / length2);
  const first = Math.max(-20, Math.floor(Math.min(...along))), last = Math.min(20, Math.max(first + 1, Math.ceil(Math.max(...along))));
  const gradient = context.createLinearGradient(from.x + dx * first, from.y + dy * first, from.x + dx * last, from.y + dy * last);
  for (let run = first; run < last; run++) {
    const row = run % 2 ? [...colors].reverse() : colors;
    row.forEach((color, index) => gradient.addColorStop(Math.min(1, (run - first + index / (row.length - 1)) / (last - first)), color));
  }
  return gradient;
}

/**
 * Paints a box with a fill. `drag` is a line drawn with the finger: it sets which way a blend runs or a pattern lies.
 * `dots` is for stipple only.
 */
export function paintFill(context: CanvasRenderingContext2D, { kind, color, color2, scale }: FillStyle, box: Box, unit: number, { drag, dots }: { drag?: { from: Point; to: Point } | null; dots?: Dots } = {}) {
  const width = box.x1 - box.x0, height = box.y1 - box.y0, longest = Math.max(width, height);
  const lighter = (amount: number) => mix(color, "#FFFFFF", amount);
  const darker = (amount: number) => mix(color, "#1C1C21", amount);
  const reach = drag ? Math.hypot(drag.to.x - drag.from.x, drag.to.y - drag.from.y) : 0;
  const cover = (style: string | CanvasGradient | CanvasPattern) => { context.fillStyle = style; context.fillRect(box.x0 - 1, box.y0 - 1, width + 2, height + 2); };
  const down = (colors: string[]) => cover(withStops(drag ? context.createLinearGradient(drag.from.x, drag.from.y, drag.to.x, drag.to.y) : context.createLinearGradient(box.x0, box.y0, box.x0, box.y1), colors));
  const around = ({ x, y }: Point, radius: number, colors: string[]) => cover(withStops(context.createRadialGradient(x, y, 0, x, y, radius), colors));
  const angleOf = (line: { from: Point; to: Point }) => Math.round((Math.atan2(line.to.y - line.from.y, line.to.x - line.from.x) * 180) / Math.PI);

  switch (kind) {
    case "solid": return cover(color);
    case "gradient": return down([color, color2]);
    case "fade": return down([color, lighter(0.5), lighter(0.94)]);
    case "glow": return around(drag?.from ?? { x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 }, drag ? Math.max(70, reach * 1.15) : longest / 1.6, [lighter(0.92), lighter(0.5), color, darker(0.2)]);
    case "pillow": return around(drag?.from ?? { x: box.x0 + width * 0.4, y: box.y0 + height * 0.36 }, drag ? Math.max(70, reach * 1.3) : longest * 0.72, [lighter(0.62), lighter(0.3), color, darker(0.16), darker(0.34)]);
    case "shine": {
      const line = drag ?? { from: { x: box.x0, y: box.y0 }, to: { x: box.x1, y: box.y1 } };
      cover(mirrored(context, line.from, line.to, [darker(0.16), lighter(0.64), color, darker(0.32), lighter(0.8), color, darker(0.24)], box));
      const { hairLight, hairDark } = woodGrain(), shade = luminance(color) < 70 ? lighter(0.28) : darker(0.42);
      return cover(layPattern(context, `brushed|${shade}`, { size: 120, background: null, marks: [{ d: hairLight, fill: "#FFFFFF", alpha: 0.42 }, { d: hairDark, fill: shade, alpha: 0.2 }] }, scale, angleOf(line) + 90, unit).pattern);
    }
    case "grain": {
      // Its dots have no direction: only another tap turns them.
      const { level, taps } = dots ?? { level: 2, taps: 0 };
      return cover(level > 3 ? color : layPattern(context, `grain${level}|${color}`, tileFor(kind, color, level), scale, taps * 47, unit).pattern);
    }
    default: return cover(layPattern(context, `${kind}|${color}`, tileFor(kind, color), scale, drag ? angleOf(drag) : 0, unit).pattern);
  }
}
