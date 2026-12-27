import { findShapes } from "./shapes";

// How a drawing is read: which of it is ink, which is paper, and which shapes the ink closes in. The tool (engine.ts) and
// the admin's form, which shows beforehand what can be filled (lib/templates/make-coloring.ts), read it alike.

/** A page is this many units wide, however large its canvases or its place on the screen are. */
export const PAGE_WIDTH = 1200;
/** No page has a longer side than this, or more pixels than fit a small device's memory. */
const LONGEST_SIDE = 2048;
const MOST_PIXELS = 3_200_000;
/** Darkness up to this, out of 255, is paper. */
export const FAINTEST = 24;
/** A small place between lines that is thinner than this, in page units, is no shape of its own. On a phone that is 2 pixels. */
const THINNEST = 6.7;

export const pageScale = (width: number, height: number, most = MOST_PIXELS) => Math.min(LONGEST_SIDE / Math.max(width, height), Math.sqrt(most / (width * height)));

/** How dark a pixel is, from 0 to 255. */
export const darknessAt = (data: Uint8ClampedArray, at: number) => ((255 - (data[at] * 0.3 + data[at + 1] * 0.59 + data[at + 2] * 0.11)) * data[at + 3]) / 255;
/** Faint grey is paper. From there to dark grey, lines come out full and even. */
export const inkOf = (dark: number) => Math.min(255, Math.max(0, (dark - FAINTEST) * 1.45));
export const isLine = (ink: number) => ink > 120;

export const findPageShapes = (wall: Uint8Array, width: number, height: number) => findShapes(wall, width, height, Math.round(wall.length * 0.000034), (THINNEST * width) / PAGE_WIDTH);
