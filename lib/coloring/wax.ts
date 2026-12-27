import { loadImage, makeCanvas, recent } from "./canvas";
import { channels } from "./palettes";
import { layTiles } from "./textures";

// The wax of a crayon, as it catches on rough paper: three textures drawn for the design. They lie side by side in one file.

const FILE = "/coloring/wax.png";
/** The side of a texture in the file, in pixels, and what it covers on the page, in page units. */
const SIDE = 320, SIZE = 80;
/** How each of the three lies on the page. */
const LAYERS = [{ scale: 0.9, turn: 0 }, { scale: 1.15, turn: -38 }, { scale: 0.9, turn: 17 }];

/** How much wax there is at each pixel of the file, 0 to 255. */
let wax: Uint8Array | null = null;

/** Has to be done before the first crayon stroke. */
export async function loadWax() {
  if (wax) return;
  const image = await loadImage(FILE);
  const { context } = makeCanvas(SIDE * LAYERS.length, SIDE);
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, SIDE * LAYERS.length, SIDE);
  wax = Uint8Array.from({ length: data.length / 4 }, (_, pixel) => data[pixel * 4 + 3]);
}

const keepTile = recent<HTMLCanvasElement>(24);

/** One of the three in a color. Each pixel is the average of those it stands for in the file, so it comes out as dense as drawn. */
const waxTile = (layer: number, color: string, pixels: number) => keepTile(`${layer}|${color}|${pixels}`, () => {
  const { canvas, context } = makeCanvas(pixels, pixels);
  const image = context.createImageData(pixels, pixels), [red, green, blue] = channels(color);
  const edge = (place: number) => Math.round((place * SIDE) / pixels);
  for (let y = 0, at = 0; y < pixels; y++) {
    for (let x = 0; x < pixels; x++, at += 4) {
      let sum = 0, count = 0;
      for (let top = edge(y); top < Math.max(edge(y) + 1, edge(y + 1)); top++) for (let left = edge(x); left < Math.max(edge(x) + 1, edge(x + 1)); left++, count++) sum += wax?.[(top * LAYERS.length + layer) * SIDE + left] ?? 255;
      image.data.set([red, green, blue, sum / count], at);
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
});

/** Wax layer 0, 1 or 2 as a pattern. `unit` is how many pixels one page unit covers. */
export function waxPattern(context: CanvasRenderingContext2D, layer: number, color: string, unit: number) {
  const { scale, turn } = LAYERS[layer], pixels = SIZE * scale * unit;
  // Lying straight, its pixels fall on the page's own. Turned, it is made finer to stay sharp.
  if (!turn) return layTiles(context, waxTile(layer, color, Math.max(8, Math.round(pixels))), Math.max(8, Math.round(pixels)) / unit);
  return layTiles(context, waxTile(layer, color, Math.min(SIDE, Math.max(8, Math.round(pixels * 1.5)))), SIZE * scale, turn);
}
