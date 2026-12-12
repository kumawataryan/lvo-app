/**
 * The floor plan of the login scene, shared by the artwork (play-scene.tsx) and the behaviour (director.ts):
 * where each area sits and the spots characters stand on.
 */

export type Pt = [number, number];

export const COS = 0.866;
export const SIN = 0.5;
export const STAGE = { w: 560, h: 472 };

/** Isometric projection: x runs down-right, y runs down-left, z goes up. */
export const P = (x: number, y: number, z = 0): Pt => [(x - y) * COS, (x + y) * SIN - z];
/** A spot on the stage, `gx`/`gy` steps along the floor grid from an anchor. */
export const o = (anchor: Pt, gx: number, gy: number): Pt => [anchor[0] + (gx - gy) * COS, anchor[1] + (gx + gy) * SIN];

// Anchors: the back corner of each area's floor, and the floor's size in grid steps.
export const STUDIO: Pt = [170, 64];
export const CLASS: Pt = [392, 128];
export const HOME: Pt = [130, 262];
export const LITTLE: Pt = [350, 332];
export const FLOORS = { studio: [150, 126], class: [164, 146], home: [130, 110], little: [120, 100] } as const;

const DESKS: Pt[] = [[22, 46], [88, 46], [22, 98], [88, 98]];
const AISLE = 76;

export const SPOTS = {
  // Lovely studio: the team's places (the last one is baby Rio's cot), and the board where the day's new craft goes up.
  team: [o(STUDIO, 66, 36), o(STUDIO, 94, 36), o(STUDIO, 72, 100), o(STUDIO, 122, 36), [o(STUDIO, 108, 106)[0], o(STUDIO, 108, 106)[1] - 8]] as Pt[],
  // Where Lovely stands to check on baby Rio in his cot.
  peek: o(STUDIO, 88, 104),
  board: o(STUDIO, 36, 16),
  boardTop: [o(STUDIO, 36, 2)[0], o(STUDIO, 36, 2)[1] - 44] as Pt,
  // Classroom
  desks: DESKS,
  seats: DESKS.map(([x, y]) => o(CLASS, x + 20, y + 29)),
  aisles: DESKS.map(([, y]) => o(CLASS, AISLE, y + 29)),
  take: o(CLASS, AISLE, 40),
  handout: o(CLASS, AISLE, 20),
  teach: o(CLASS, 10, 24),
  classPrinter: o(CLASS, 136, 38),
  classPrinterTop: [o(CLASS, 134, 12)[0], o(CLASS, 134, 12)[1] - 34] as Pt,
  // Home
  sofa: o(HOME, 42, 24),
  basket: o(HOME, 20, 54),
  kid: o(HOME, 34, 72),
  scold: o(HOME, 62, 58),
  drop: o(HOME, 64, 82),
  homePrinter: o(HOME, 106, 34),
  homePrinterTop: [o(HOME, 104, 8)[0], o(HOME, 104, 8)[1] - 30] as Pt,
  // Little ones
  tots: [o(LITTLE, 56, 28), o(LITTLE, 30, 58), o(LITTLE, 84, 60)] as Pt[],
  helper: [o(LITTLE, 84, 26), o(LITTLE, 22, 34), o(LITTLE, 100, 46)] as Pt[],
};

export type Face = "l" | "r" | "bl" | "br";
export type Act = "idle" | "wave" | "draw" | "paint" | "cut" | "glue" | "hold" | "read" | "clap" | "point" | "stack" | "type" | "walk" | "dangle";

/** What each arm does: [from, to] angles in degrees (0 hangs down, 90 reaches out), and how long one swing takes. */
export const ACTS: Record<Act, { near: [number, number, number]; far: [number, number] }> = {
  idle: { near: [10, 17, 2.4], far: [-10, -17] },
  wave: { near: [135, 165, 0.45], far: [-12, -15] },
  draw: { near: [62, 82, 0.45], far: [-38, -44] },
  paint: { near: [70, 100, 0.8], far: [-12, -16] },
  cut: { near: [68, 77, 0.22], far: [-58, -66] },
  glue: { near: [56, 72, 0.9], far: [-40, -46] },
  hold: { near: [78, 83, 1.2], far: [-78, -83] },
  read: { near: [66, 70, 1.6], far: [-66, -70] },
  clap: { near: [68, 96, 0.32], far: [-68, -96] },
  point: { near: [100, 112, 0.9], far: [-10, -14] },
  stack: { near: [60, 90, 1], far: [-30, -40] },
  type: { near: [62, 74, 0.18], far: [-74, -62] },
  walk: { near: [-26, 26, 0.3], far: [26, -26] },
  dangle: { near: [150, 172, 0.22], far: [-150, -172] },
};
