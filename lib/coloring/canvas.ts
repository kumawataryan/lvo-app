// Small helpers shared by the coloring tool's drawing code. Browser only.

export type Point = { x: number; y: number };
/** Corners of an area, in the units of whoever uses it. */
export type Box = { x0: number; y0: number; x1: number; y1: number };

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw.");
  return { canvas, context };
}

/** Gives a canvas's memory back at once. Safari allows only so much of it, and frees it late on its own. */
export function dropCanvas(canvas: HTMLCanvasElement) {
  canvas.width = canvas.height = 0;
}

export function canvasBlob(canvas: HTMLCanvasElement, type = "image/png", quality?: number) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture could not be made."))), type, quality));
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`${src} could not be loaded.`));
    image.src = src;
  });
}

/** The same "random" numbers every time, so a pattern looks alike in its sample and on the page. */
export function seeded(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** The value at a place in a row of numbers: 1.5 lies halfway between the second and the third. */
export function lerp(row: number[], place: number) {
  const index = Math.max(0, Math.min(row.length - 2, Math.floor(place)));
  return row[index] + (row[index + 1] - row[index]) * (place - index);
}

/** Works something out the first time it is asked for, and keeps it. */
export function once<Value>(make: () => Value) {
  let made: { value: Value } | null = null;
  return () => (made ??= { value: make() }).value;
}

/** Keeps the last few of something that takes time to make. */
export function recent<Value>(limit: number) {
  const kept = new Map<string, Value>();
  return (key: string, make: () => Value) => {
    const value = kept.get(key) ?? make();
    kept.delete(key);
    kept.set(key, value);
    if (kept.size > limit) kept.delete(kept.keys().next().value as string);
    return value;
  };
}
