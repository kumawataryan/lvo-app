import "server-only";

import { unstable_cache } from "next/cache";
import sharp from "sharp";

import { colorParts } from "@/lib/coloring/color-map";
import { findPageShapes, inkOf, isLine } from "@/lib/coloring/lines";
import { openDrawing } from "@/lib/templates/coloring";

/** As wide as the small drawings: enough for a card in a grid, and too small to print. */
const WIDTH = 420;

/** Made once for each drawing and then kept: reading a whole page takes a moment. A new set of drawings has paths of its own. */
const make = unstable_cache(async (path: string) => {
  const { data, info: { width, height } } = await sharp(await (await openDrawing(path)).arrayBuffer()).toColourspace("b-w").removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const wall = new Uint8Array(width * height);
  for (let at = 0; at < wall.length; at++) if (isLine(inkOf(255 - data[at]))) wall[at] = 1;
  const down = Math.max(1, Math.round((WIDTH * height) / width));
  const lines = await sharp(data, { raw: { width, height, channels: 1 } }).resize(WIDTH, down, { fit: "fill" }).png().toBuffer();
  const colors = colorParts(findPageShapes(wall, width, height).ids, width, height, WIDTH, down);
  const picture = await sharp(colors, { raw: { width: WIDTH, height: down, channels: 4 } }).composite([{ input: lines, blend: "multiply" }]).removeAlpha().webp({ quality: 85 }).toBuffer();
  return picture.toString("base64");
}, ["coloring-colors-v1"], { revalidate: false });

/** A stored drawing with every part in a color of its own, as a WebP. */
export const colorsOf = async (path: string) => new Uint8Array(Buffer.from(await make(path), "base64"));
