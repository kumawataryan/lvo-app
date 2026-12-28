import { Path, Vector3, type BufferGeometry } from "three";
import { between, ease, oblong, TURN, turnedForm, type Corner, type Place, type Slice } from "@/lib/coloring/workshop/forms";
import type { Finish } from "@/lib/coloring/workshop/light";
import { Model, type Paint, type Part } from "@/lib/coloring/workshop/model";
import { makeSign } from "@/lib/coloring/workshop/signs";
import { always, FINISH, HANDLE } from "@/lib/coloring/workshop/tools";

export const PURPLE = "#992BF1", WHITE = "#FFFFFF", INK = "#241B33", STEEL = "#DCE0E8", YELLOW = "#F9C22E", SKY = "#5BC0EB", RED = "#E23D3D";
export const ENAMEL: Finish = FINISH.paint, METAL: Finish = { ...FINISH.metal, fibers: [1, 1, 0, 0], blur: 0.14 };

type Turn = [x: number, y: number, z: number];
export type Icon = { layers: (Part[] | Model)[]; turn: Turn; fill?: number; light?: number };

// --- Shapes ----------------------------------------------------------------------------------------------------------------

export const plank = (thick: number, square = 3): Slice => {
  const oval = oblong(1, square);
  return (angle, half) => { const [x, z] = oval(angle, 1, 0), near = Math.min(1, half / thick); return [x * half, z * thick * Math.sqrt(near * (2 - near))]; };
};

type Spot = [x: number, y: number];
/** A way through some spots, with round corners. */
export const way = (spots: Spot[], round = 0) => {
  const path = new Path().moveTo(...spots[0]);
  for (let index = 1; index < spots.length - 1; index++) {
    const [x, y] = spots[index], near = ([toX, toY]: Spot, reach: number): Spot => { const t = reach / Math.hypot(toX - x, toY - y); return [x + (toX - x) * t, y + (toY - y) * t]; };
    const before = spots[index - 1], after = spots[index + 1];
    path.lineTo(...near(before, round)).bezierCurveTo(...near(before, round * 0.45), ...near(after, round * 0.45), ...near(after, round));
  }
  return path.lineTo(...spots[spots.length - 1]);
};

/** Lays a straight body along a way, its tip at the beginning. */
export const along = (path: Path) => {
  const long = path.getLength();
  return ([x, y, z]: Place): Place => { const at = Math.min(1, Math.max(0, -y / long)), spot = path.getPointAt(at), ahead = path.getTangentAt(at); return [spot.x - ahead.y * x, spot.y + ahead.x * x, z]; };
};

const closeEnds = (form: BufferGeometry) => {
  const normals = form.getAttribute("normal"), { wide, rows } = form.userData as { wide: number; rows: number };
  for (const [end, next] of [[0, 1], [rows - 1, rows - 2]]) {
    const sum = new Vector3();
    for (let column = 1; column < wide; column++) sum.add(new Vector3().fromBufferAttribute(normals, next * wide + column));
    sum.normalize();
    for (let column = 0; column < wide; column++) normals.setXYZ(end * wide + column, sum.x, sum.y, sum.z);
  }
  return form;
};

/** Short pieces, so that it can bend. */
const steps = (half: number, from: number, to: number): Corner[] => { const list: Corner[] = []; for (let down = from; down < to; down += 3) list.push([half, down]); return list; };

type Stout = { half?: number; thick?: number; square?: number };
/** A bar with round ends. */
export const bar = (path: Path, { half = 8, thick = 8, square = 2.6, round = half * 0.95 }: Stout & { round?: number } = {}) => {
  const long = path.getLength();
  return closeEnds(turnedForm([[0, 0], [half, 0, round], ...steps(half, round + 1, long - round - 1), [half, long, round], [0, long]], { slice: plank(thick, square), bend: along(path), columns: 64 }));
};

/** An arrow, its tip at the beginning of the way. */
export const arrow = (path: Path, { head = 29, long = 35, half = 12, thick = 12, point = 6, square = 3 }: Stout & { head?: number; long?: number; point?: number } = {}) => {
  const total = path.getLength(), lean = Math.PI / 2 - Math.atan(head / long);
  const tip = [1, 2, 3, 4, 5].map((step): Corner => { const at = (step / 5) * lean; return [point * Math.sin(at), point - point * Math.cos(at)]; });
  return closeEnds(turnedForm([[0, 0], ...tip, [head, long, 9], [half, long, 3], ...steps(half, long + 5, total - half), [half, total, half * 0.9], [0, total]], { slice: plank(thick, square), bend: along(path), columns: 72 }));
};

export const FACE: Turn = [Math.PI / 2, 0, 0];
export const enamel = (form: BufferGeometry, color = PURPLE, at?: Place): Part => ({ form, finish: ENAMEL, tint: always(color), at });
export const steel = (form: BufferGeometry, color = STEEL, at?: Place): Part => ({ form, finish: METAL, tint: always(color), at });

export const BACK: Turn = [-0.4, 0, 0];

// --- Icons -----------------------------------------------------------------------------------------------------------------

const bent = (side: 1 | -1): Icon => ({ layers: [[enamel(arrow(way([[-46 * side, 19], [38 * side, 19], [38 * side, -24], [-13 * side, -24]], 21.4)))]], turn: BACK });

const camera = (): Icon => {
  const box = oblong(0.42, 5.4), columns = 88;
  const body = turnedForm([[0, 0], [46, 0, 9], [46, 60, 11], [0, 60]], { slice: box, columns });
  const top = turnedForm([[0, -0.6], [46.7, -0.6, 9], [46.7, 17, 1], [44, 17.4]], { slice: box, columns });
  const hump = turnedForm([[0, -12], [17, -12, 5], [21, 3]], { slice: oblong(0.72, 4.4), columns });
  const button = turnedForm([[0, -8], [8.4, -8, 2.4], [8.4, 2]]);
  const ring = turnedForm([[18, 5], [18.4, 0, 1.6], [24.6, 0, 2.6], [25.4, 9, 2], [25.4, 22]]);
  const glass = turnedForm([0, 0.2, 0.4, 0.6, 0.8, 1].map((t): Corner => [18.6 * t, 7 * t * t]));
  const flash = turnedForm([[0, 0], [7.6, 0, 1.6], [8, 6]], { slice: oblong(0.6, 5) });
  return {
    layers: [
      [
        enamel(button, YELLOW, [-29, 30, 0]), steel(hump, STEEL, [2, 30, 0]),
        { form: body, finish: FINISH.lacquer, tint: always(PURPLE), at: [0, 30, 0] },
        steel(top, STEEL, [0, 30, 0]),
      ],
      [{ ...steel(ring, "#E4E7EE", [2, -3, 32]), turn: FACE }, { form: glass, finish: { shine: 1.1, blur: 0.03 }, tint: always(INK), at: [2, -3, 32], turn: FACE }],
      [{ ...enamel(flash, "#FFF3C4", [33, 21, 21]), turn: FACE }],
    ],
    turn: [0.22, -0.26, 0], light: -20,
  };
};

/** A gear, seen from the front. Its hole is round, and from there on its edge follows the teeth. */
const gear = ({ teeth = 8, hole = 14, root = 34, tip = 47, thick = 18 } = {}) => {
  // Along each tooth: 0 is its middle, 0.5 the middle of the gap beside it.
  const edge = (angle: number) => { const at = Math.abs(((((angle / TURN) * teeth + 1.5) % 1) + 1) % 1 - 0.5); return between(root, tip, ease((0.35 - at) / 0.15)); };
  const slice: Slice = (angle, half) => { const reach = hole + ((half - hole) / (tip - hole)) * (edge(angle) - hole); return [Math.sin(angle) * reach, Math.cos(angle) * reach]; };
  return turnedForm([[hole, thick], [hole, 0, 4], [tip, 0, 5], [tip, thick]], { slice, columns: teeth * 32 });
};
const settings = (): Icon => ({ layers: [[{ ...enamel(gear()), turn: FACE }], [{ ...enamel(ring(16, 6.5), YELLOW, [0, 0, 5]), turn: FACE }]], turn: [-0.3, 0, 0] });

export const eyeShape = (ratio: number, soft = 1.55): Slice => (angle, half) => [Math.sin(angle) * half, Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** soft * half * ratio];
const eye = (): (Part[] | Model)[] => {
  const lid = turnedForm([[0, 0], [38, 0], [47, 0, 6], [48, 9, 5], [47, 18, 6], [0, 18]], { slice: eyeShape(0.68), columns: 96 });
  const white = turnedForm([0, 0.2, 0.4, 0.6, 0.8, 0.92, 1].map((t): Corner => [37 * t, 6 * t ** 3]), { slice: eyeShape(0.62), columns: 96 });
  const iris: Paint = (context) => {
    for (const [color, radius] of [[SKY, 20], ["#3FA3D6", 17.4], [SKY, 16], [INK, 9.6]] as const) { context.fillStyle = color; context.beginPath(); context.arc(20, 20, radius, 0, TURN); context.fill(); }
    context.fillStyle = WHITE; context.beginPath(); context.arc(14.5, 14, 4.4, 0, TURN); context.fill();
  };
  return [
    [{ ...enamel(lid), turn: FACE }, { form: white, finish: ENAMEL, tint: always(WHITE), at: [0, 0, 4], turn: FACE }],
    [{ form: turnedForm([0, 0.25, 0.5, 0.75, 0.9, 1].map((t): Corner => [18 * t, 6 * t * t]), { wrap: ([x, , z]) => [(x + 20) / 40, (z + 20) / 40] }), finish: ENAMEL, pattern: { width: 40, height: 40, fine: 8, paint: iris }, at: [0, 0, 9], turn: FACE }],
  ];
};
/** What is not there, or not wanted, has a bar across. */
export const across = (reach = 37) => enamel(bar(way([[-reach, reach], [reach, -reach]]), { half: 6.8, thick: 7 }), RED, [0, 0, 22]);

export const ring = (radius: number, half: number) => turnedForm([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((step): Corner => { const at = (step / 12) * Math.PI * 1.16 - Math.PI * 0.58; return [radius + half * Math.sin(at), half - half * Math.cos(at)]; }), { columns: 96 });
export const circleWith = (scribble: BufferGeometry, color = YELLOW, radius = 37): Icon => ({
  layers: [
    [{ form: turnedForm([[0, 0], [radius + 1, 0]]), finish: FINISH.paper, tint: always(WHITE), at: [0, 0, 0], turn: FACE }, { ...enamel(ring(radius, 7), PURPLE, [0, 0, 7]), turn: FACE }],
    [enamel(scribble, color, [0, 0, 12])],
  ],
  turn: [-0.24, 0, 0],
});

const cone = (): Part[] => [
  { form: turnedForm([[0, 0], [14, 0, 5], [14, 17, 2], [33, 41, 2], [35, 46, 2], [32, 47], [25, 41], [0, 34]]), finish: ENAMEL, tint: always(PURPLE), at: [-44, 0, 0], turn: [0, 0, Math.PI / 2] },
];

export const pageWith = (paint: Paint, wide: number, high: number, fine = 6) => ({ pattern: { width: wide, height: high, fine, paint } });
export const flat = (wide: number, high: number, thick: number, round: number, square = 7) => turnedForm([[0, 0], [wide / 2, 0, round], [wide / 2, high, round], [0, high]], { slice: plank(thick, square), columns: 96, wrap: ([x, y]) => [(x + wide / 2) / wide, -y / high] });

/** A flat piece with any outline that can be seen whole from its middle. Its front looks at us, `thick` above its back. */
const cutout = (outline: Spot[], thick: number, soft = 3) => {
  const reachAt = (x: number, y: number) => {
    let reach = 0;
    outline.forEach(([ax, ay], index) => {
      const [bx, by] = outline[(index + 1) % outline.length], wide = bx - ax, high = by - ay, cross = x * high - y * wide;
      if (Math.abs(cross) < 1e-9) return;
      const away = (ax * high - ay * wide) / cross, along = (ax * y - ay * x) / cross;
      if (away > 0 && along >= -1e-6 && along <= 1 + 1e-6) reach = Math.max(reach, away);
    });
    return reach;
  };
  // 100 is the outline itself, and the rounded edge begins at `flatTo`.
  const flatTo = 100 - soft * 2;
  const slice: Slice = (angle, half) => { const x = Math.sin(angle), y = Math.cos(angle), reach = reachAt(x, y), long = half < flatTo ? ((reach - soft * 2) * half) / flatTo : reach - (100 - half); return [x * long, y * long]; };
  return turnedForm([[0, 0], [flatTo, 0], [100, 0, soft], [100, thick, soft], [flatTo, thick], [0, thick]], { slice, columns: 480 });
};
const GOLD = "#FFCE3D";
/** The outline of a ticket: round corners, and a bite out of each side. */
const ticketShape = (wide: number, high: number, round: number, bite: number): Spot[] => {
  const arc = (x: number, y: number, radius: number, from: number, to: number) => Array.from({ length: 13 }, (_, step): Spot => { const at = between(from, to, step / 12); return [x + radius * Math.cos(at), y + radius * Math.sin(at)]; });
  const right = wide / 2, top = high / 2, quarter = Math.PI / 2;
  return [
    ...arc(right, 0, bite, 3 * quarter, quarter), ...arc(right - round, top - round, round, 0, quarter), ...arc(round - right, top - round, round, quarter, 2 * quarter),
    ...arc(-right, 0, bite, quarter, -quarter), ...arc(round - right, round - top, round, 2 * quarter, 3 * quarter), ...arc(right - round, round - top, round, 3 * quarter, 4 * quarter),
  ];
};
/** The golden ticket of components/coloring/golden-ticket.tsx, which writes the price on it. Its picture is 216 wide, and cut to the middle 150 of its height. */
const ticket = (): Icon => ({ layers: [[{ ...enamel(cutout(ticketShape(100, 64, 11, 8), 9, 2.6), GOLD), turn: FACE }]], turn: [-0.14, 0, 0], fill: 95 });

export const ICONS = {
  ticket,
  back: (): Icon => ({ layers: [[enamel(arrow(way([[-46, 0], [45, 0]]), { head: 37, long: 43, half: 15.5, thick: 14, point: 8 }))]], turn: BACK }),
  settings,
  undo: () => bent(1),
  redo: () => bent(-1),
  camera,
  whole: (): Icon => {
    const corner = (x: number, y: number) => enamel(bar(way([[44 * x, 15 * y], [44 * x, 44 * y], [15 * x, 44 * y]], 14), { half: 8, thick: 8 }));
    return { layers: [[corner(1, 1), corner(-1, 1), corner(1, -1), corner(-1, -1)], [{ form: flat(46, 46, 5, 8), finish: FINISH.paper, tint: always(YELLOW), at: [0, 23, 4] }]], turn: [-0.3, 0, 0] };
  },
  show: (): Icon => ({ layers: eye(), turn: [-0.2, 0, 0] }),
  hide: (): Icon => ({ layers: [...eye(), [across()]], turn: [-0.2, 0, 0] }),
  nobrush: (): Icon => ({ layers: [makeSign("paintbrush"), [across()]], turn: [0, 0, 0] }),
  inside: () => circleWith(bar(way([[-20, -10], [-11, 16], [0, -17], [11, 16], [20, -10]], 5), { half: 5.4, thick: 6 })),
  freehand: () => circleWith(bar(way([[-47, -22], [-23, 33], [0, -34], [23, 33], [47, -22]], 7), { half: 6, thick: 6 })),
  again: (): Icon => {
    const r = 29, from = 1.3, long = 27, x = Math.cos(from), y = Math.sin(from);
    const path = new Path().moveTo(r * x + long * y, r * y - long * x).lineTo(r * x, r * y).absarc(0, 0, r, from, from + 5, false);
    return { layers: [[enamel(arrow(path, { head: 23, long, half: 10.5, thick: 11, point: 5 }))]], turn: [-0.3, 0, 0] };
  },
  sound: (): Icon => {
    const wave = (radius: number, half: number) => enamel(bar(new Path().absarc(-2, 0, radius, -0.75, 0.75, false), { half, thick: 5 }), YELLOW, [6, 0, 0]);
    return { layers: [cone(), [wave(17, 5), wave(34, 5)]], turn: [0, -0.35, 0] };
  },
  mute: (): Icon => ({ layers: [cone(), [across(33)]], turn: [0, -0.35, 0] }),
  close: (): Icon => ({ layers: [[enamel(bar(way([[-31, 31], [31, -31]]), { half: 11, thick: 10 }), "#77708A"), enamel(bar(way([[31, 31], [-31, -31]]), { half: 11, thick: 10 }), "#77708A")]], turn: BACK, fill: 76 }),
  save: (): Icon => ({ layers: [[steel(bar(way([[-40, -8], [-40, -38], [40, -38], [40, -8]], 15), { half: 8.5, thick: 15 }), "#F4F5F8")], [enamel(arrow(way([[0, -20], [0, 46]]), { head: 27, long: 30, half: 11.5, thick: 11 }), PURPLE, [0, 0, 4])]], turn: [-0.24, 0, 0] }),
  share: (): Icon => ({ layers: [[steel(bar(way([[-20, 12], [-37, 12], [-37, -42], [37, -42], [37, 12], [20, 12]], 11), { half: 7.6, thick: 12 }))], [enamel(arrow(way([[0, 48], [0, -20]]), { head: 25, long: 28, half: 10.5, thick: 10 }), PURPLE, [0, 0, 4])]], turn: [-0.24, 0, 0] }),
  print: (): Icon => {
    const lines: Paint = (context) => { context.fillStyle = WHITE; context.fillRect(0, 0, 60, 46); context.fillStyle = "#C9CDD4"; for (const y of [20, 30]) context.fillRect(12, y, 36, 5); };
    return {
      layers: [
        [{ form: flat(56, 50, 3, 4), finish: FINISH.paper, tint: always(WHITE), at: [0, 46, -8] }],
        [enamel(flat(92, 48, 22, 11, 5), PURPLE, [0, 20, 0]), enamel(turnedForm([[0, 0], [5, 0, 2], [5, 5]]), YELLOW, [33, 8, 25])],
        [{ form: flat(60, 40, 3, 4), finish: FINISH.paper, ...pageWith(lines, 60, 40), at: [0, -8, 26] }],
      ],
      turn: [0.2, 0, 0],
    };
  },
  erase: (): Icon => {
    const key = closeEnds(turnedForm([[0, 0], [5, 1.4, 4], [33, 31, 9], [33, 92, 9], [0, 92]], { slice: plank(10, 6), bend: along(way([[-46, 0], [46, 0]])), columns: 88 }));
    const stroke = (y: number) => enamel(bar(way([[-6, y], [22, -y]]), { half: 5.4, thick: 5 }), WHITE, [0, 0, 11]);
    return { layers: [[enamel(key)], [stroke(14), stroke(-14)]], turn: [-0.36, 0, 0] };
  },
  arrow: (): Icon => ({ layers: [[enamel(arrow(way([[46, 0], [-45, 0]]), { head: 36, long: 42, half: 14, thick: 13, point: 8 }))]], turn: BACK }),
  mix: (): Icon => {
    const wheel: Paint = (context) => {
      const around = context.createConicGradient(-Math.PI / 2, 48, 48), colors = ["#E23D3D", "#F47B20", "#F9C22E", "#5DAE3C", "#2F9BD0", "#6A45B8", "#E8559A", "#E23D3D"];
      colors.forEach((color, index) => around.addColorStop(index / (colors.length - 1), color));
      context.fillStyle = around; context.fillRect(0, 0, 96, 96);
      const middle = context.createRadialGradient(48, 48, 0, 48, 48, 30); middle.addColorStop(0, "#FFFFFFFF"); middle.addColorStop(0.25, "#FFFFFFE0"); middle.addColorStop(1, "#FFFFFF00");
      context.fillStyle = middle; context.fillRect(0, 0, 96, 96);
    };
    return { layers: [[{ form: turnedForm([0, 0.15, 0.3, 0.45, 0.6, 0.72, 0.82, 0.9, 0.96, 0.99, 1].map((t): Corner => [46 * t, 20 - 20 * (1 - t ** 2.2) ** (1 / 2.2)]), { columns: 96, wrap: ([x, , z]) => [(x + 48) / 96, (z + 48) / 96] }), finish: { shine: 0.75, blur: 0.12, glow: 0.3 }, pattern: { width: 96, height: 96, fine: 5, paint: wheel }, turn: FACE }]], turn: [0, 0, 0], light: -32 };
  },
};
export type IconName = keyof typeof ICONS;
export const WOODEN = HANDLE;
