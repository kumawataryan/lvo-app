// Finds the shapes of a line drawing: every area closed in by lines, so a tap can fill one and a brush can stay in it.

/** The smallest box around a shape, in pixels. x1 and y1 are just outside it. */
export type Shape = { x0: number; y0: number; x1: number; y1: number };

export type ShapeMap = {
  /** For each pixel, the number of its shape, counted from 1. Pixels under a line belong to the shape nearest to them. */
  ids: Uint16Array;
  /** The shapes by number. There is no shape 0. */
  shapes: (Shape | null)[];
};

/**
 * @param wall 1 where there is a line, 0 where there is paper.
 * @param smallest Areas of fewer pixels than this (specks between two lines) are not shapes of their own.
 * @param thinnest Neither are areas that are nowhere as many pixels thick as this. No finger could hit them: they get the
 * color of the shape next to them.
 */
export function findShapes(wall: Uint8Array, width: number, height: number, smallest: number, thinnest: number): ShapeMap {
  const total = width * height;
  const labels = new Int32Array(total);

  // First pass, row by row: paper takes the label of the paper to its left or above. Where two labels meet they are
  // one shape, which `parent` remembers.
  const parent = [0];
  const root = (label: number) => {
    while (parent[label] !== label) { parent[label] = parent[parent[label]]; label = parent[label]; }
    return label;
  };
  for (let y = 0, at = 0; y < height; y++) {
    for (let x = 0; x < width; x++, at++) {
      if (wall[at]) continue;
      const left = x ? labels[at - 1] : 0;
      const above = y ? labels[at - width] : 0;
      if (left && above) {
        labels[at] = left;
        if (left !== above) { const a = root(left), b = root(above); if (a !== b) parent[Math.max(a, b)] = Math.min(a, b); }
      } else if (left || above) labels[at] = left || above;
      else { labels[at] = parent.length; parent.push(parent.length); }
    }
  }

  // Second pass: how large each shape is.
  const sizes = new Int32Array(parent.length);
  for (let at = 0; at < total; at++) if (labels[at]) sizes[(labels[at] = root(labels[at]))]++;

  // Large ones get a number right away. The pixels of the others are looked at once more. (Something thin that runs across an
  // eighth of the page counts as large: there is enough of it to hit.)
  const large = (thinnest * width) / 8;
  const numbers = new Uint16Array(parent.length), ids = new Uint16Array(total);
  let count = 0, held = 0;
  for (let label = 1; label < sizes.length; label++) if (sizes[label] < large) held += sizes[label]; else numbers[label] = ++count;
  const few = new Int32Array(held);
  for (let at = 0, next = 0; at < total; at++) {
    const label = labels[at];
    if (!label) continue;
    if (numbers[label]) ids[at] = numbers[label]; else few[next++] = at;
  }

  // How far it is from their middle to the next line, in thirds of a pixel: a pass down and one up add three for each step, and
  // four for one across a corner. The page ends like a line.
  const depths = new Uint8Array(total), deepest = new Uint8Array(parent.length);
  for (const way of [1, -1]) {
    for (let index = 0; index < held; index++) {
      const at = few[way > 0 ? index : held - 1 - index], x = at % width;
      const edge = x === 0 || x === width - 1 || at < width || at >= total - width;
      const depth = edge ? 3 : Math.min(depths[at - way] + 3, depths[at - way * width] + 3, depths[at - way * (width + 1)] + 4, depths[at - way * (width - 1)] + 4);
      depths[at] = way > 0 ? depth : Math.min(depth, depths[at]);
      if (way < 0) deepest[labels[at]] = Math.max(deepest[labels[at]], depths[at]);
    }
  }

  // A number for those worth keeping too. The rest are places for a neighbor.
  for (let label = 1; label < sizes.length; label++) {
    if (!numbers[label] && sizes[label] >= smallest && deepest[label] * 2 >= thinnest * 3 && count < 65535) numbers[label] = ++count;
  }
  const places = new Map<number, number[]>();
  for (const at of few) {
    const label = labels[at], place = places.get(label);
    if (numbers[label]) ids[at] = numbers[label]; else if (place) place.push(at); else places.set(label, [at]);
  }

  // An empty page, or one that is all lines, is one shape.
  if (!count) return { ids: ids.fill(1), shapes: [null, { x0: 0, y0: 0, x1: width, y1: height }] };

  // The shapes grow under the lines around them until they meet, so no white edge is left beside a line.
  const queue = labels;
  let head = 0, tail = 0;
  for (let at = 0; at < total; at++) {
    if (!ids[at]) continue;
    const x = at % width;
    if ((x > 0 && !ids[at - 1]) || (x < width - 1 && !ids[at + 1]) || (at >= width && !ids[at - width]) || (at < total - width && !ids[at + width])) queue[tail++] = at;
  }
  while (head < tail) {
    const at = queue[head++], id = ids[at], x = at % width;
    if (x > 0 && !ids[at - 1]) { ids[at - 1] = id; queue[tail++] = at - 1; }
    if (x < width - 1 && !ids[at + 1]) { ids[at + 1] = id; queue[tail++] = at + 1; }
    if (at >= width && !ids[at - width]) { ids[at - width] = id; queue[tail++] = at - width; }
    if (at < total - width && !ids[at + width]) { ids[at + width] = id; queue[tail++] = at + width; }
  }
  // They have grown into the small places from all sides. Each of those goes to the one that got most of it.
  for (const place of places.values()) {
    const shares = new Map<number, number>();
    for (const at of place) shares.set(ids[at], (shares.get(ids[at]) ?? 0) + 1);
    const [[owner]] = [...shares].sort((a, b) => b[1] - a[1]);
    for (const at of place) ids[at] = owner;
  }

  const shapes: (Shape | null)[] = [null, ...Array.from({ length: count }, () => ({ x0: width, y0: height, x1: 0, y1: 0 }))];
  for (let y = 0, at = 0; y < height; y++) {
    for (let x = 0; x < width; x++, at++) {
      const shape = shapes[ids[at]];
      if (!shape) continue;
      if (x < shape.x0) shape.x0 = x;
      if (x >= shape.x1) shape.x1 = x + 1;
      if (y < shape.y0) shape.y0 = y;
      if (y >= shape.y1) shape.y1 = y + 1;
    }
  }
  return { ids, shapes };
}
