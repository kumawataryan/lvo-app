import { BufferAttribute, BufferGeometry } from "three";

// How things are shaped. Tools are measured like the design draws them: the tip is at 0, and `down` counts the units from
// there along the body. In space the tip is the origin, the body hangs below it, and we look at its front.

export type Place = [x: number, y: number, z: number];
/** Half the width of a body, how far down that is, and how much the corner there is rounded. */
export type Corner = [half: number, down: number, round?: number];
/** The edge of a slice through a body, in every direction: angle 0 is the front, a quarter turn is the right side. */
export type Slice = (angle: number, half: number, down: number) => [x: number, z: number];

export const TURN = Math.PI * 2;
export const ease = (value: number) => { const t = Math.min(1, Math.max(0, value)); return t * t * (3 - 2 * t); };
export const between = (from: number, to: number, amount: number) => from + (to - from) * amount;

export const circle: Slice = (angle, half) => [Math.sin(angle) * half, Math.cos(angle) * half];
/** Wide and thin, with soft corners. `square` is 2 for an oval, and more the boxier it is. */
export const oblong = (thin: number, square: number): Slice => (angle, half) => {
  const bulge = (value: number) => Math.sign(value) * Math.abs(value) ** (2 / square);
  return [bulge(Math.sin(angle)) * half, bulge(Math.cos(angle)) * half * thin];
};

/**
 * A closed skin around the up and down axis: `at` tells where each spot of it is. `turn` goes around from 0 to 1, beginning
 * at the back, where the seam does not show. `wrap` tells which spot of a pattern lies there.
 */
export function skin(columns: number, rows: number, at: (turn: number, row: number) => Place, wrap: (place: Place, turn: number) => [number, number] = ([, y], turn) => [turn, -y / 100]) {
  const wide = columns + 1, count = wide * rows;
  const places = new Float32Array(count * 3), normals = new Float32Array(count * 3), uvs = new Float32Array(count * 2), index: number[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < wide; column++) {
      const here = row * wide + column, turn = column / columns, place = at(turn, row);
      places.set(place, here * 3);
      uvs.set(wrap(place, turn), here * 2);
      if (row + 1 < rows && column < columns) index.push(here, here + wide, here + 1, here + 1, here + wide, here + wide + 1);
    }
  }
  const poles: number[] = [];
  for (let row = 0; row < rows; row++) {
    const start = row * wide, above = Math.max(0, row - 1) * wide, below = Math.min(rows - 1, row + 1) * wide;
    for (let column = 0; column < wide; column++) {
      // The surface looks away from both ways along it: down, and around.
      const a = (above + column) * 3, b = (below + column) * 3, c = (start + (column ? column - 1 : columns - 1)) * 3, d = (start + (column < columns ? column + 1 : 1)) * 3, here = (start + column) * 3;
      const ax = places[b] - places[a], ay = places[b + 1] - places[a + 1], az = places[b + 2] - places[a + 2], bx = places[d] - places[c], by = places[d + 1] - places[c + 1], bz = places[d + 2] - places[c + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, length = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (length > 1e-6) { normals[here] = nx / length; normals[here + 1] = ny / length; normals[here + 2] = nz / length; }
      else if (column === 0) poles.push(row);
    }
  }
  // Where the skin closes, all columns meet in one spot that looks along the axis.
  for (const row of poles) for (let column = 0; column < wide; column++) normals.set([0, row < rows / 2 ? 1 : -1, 0], (row * wide + column) * 3);
  const form = new BufferGeometry();
  form.setAttribute("position", new BufferAttribute(places, 3));
  form.setAttribute("normal", new BufferAttribute(normals, 3));
  form.setAttribute("uv", new BufferAttribute(uvs, 2));
  form.setAttribute("open", new BufferAttribute(new Float32Array(count).fill(1), 1));
  form.setIndex(index);
  form.userData = { wide, rows };
  return form;
}

/** Rounds the corners of an outline, and adds steps on the straight parts near them, where the shade changes quickly. */
function smooth(corners: Corner[]) {
  const line: [half: number, down: number, curves: boolean][] = [];
  corners.forEach(([half, down, round = 0], index) => {
    const before = corners[index - 1], after = corners[index + 1];
    if (!round || !before || !after) { line.push([half, down, false]); return; }
    const toward = ([otherHalf, otherDown]: Corner) => { const length = Math.hypot(otherHalf - half, otherDown - down) || 1, reach = Math.min(round, length / 2) / length; return [between(half, otherHalf, reach), between(down, otherDown, reach)]; };
    const [fromHalf, fromDown] = toward(before), [toHalf, toDown] = toward(after), steps = round < 4 ? 3 : 6;
    for (let step = 0; step <= steps; step++) { const t = step / steps, u = 1 - t; line.push([u * u * fromHalf + 2 * u * t * half + t * t * toHalf, u * u * fromDown + 2 * u * t * down + t * t * toDown, step < steps]); }
  });
  return line.flatMap(([half, down, curves], index) => {
    const next = line[index + 1];
    if (!next || curves) return [[half, down]];
    const length = Math.hypot(next[0] - half, next[1] - down), near = [2, 5, 10, 20, 40, 80].filter((step) => step < length * 0.45);
    return [0, ...near, ...near.map((step) => length - step).reverse()].map((step) => { const t = length ? step / length : 0; return [between(half, next[0], t), between(down, next[1], t)]; });
  });
}

/** A body turned on a lathe from its outline, tip first. `bend` can push its spots around afterwards. */
export function turnedForm(corners: Corner[], { slice = circle, columns = 56, bend = (place) => place, wrap }: { slice?: Slice; columns?: number; bend?: (place: Place) => Place; wrap?: (place: Place, turn: number) => [number, number] } = {}) {
  const line = smooth(corners);
  return skin(columns, line.length, (turn, row) => { const [half, down] = line[row], [x, z] = slice((turn - 0.5) * TURN, half, down); return bend([x, -down, z]); }, wrap);
}

const far = (x: number, z: number) => Math.sqrt(x * x + z * z);

/** Less light gets into the corners where one part of a thing meets another. All parts have to be given together. */
export function shadeCorners(forms: BufferGeometry[], strength = 0.62) {
  const SIDES = 24, ABOVE = 60, slots = 1120;
  // How far the thing reaches out: in each direction, and for each unit along it.
  const widest = new Float32Array(SIDES * slots);
  const slotOf = (y: number) => Math.min(slots - 1, Math.max(0, Math.round(ABOVE - y)));
  for (const form of forms) {
    const { array } = form.getAttribute("position"), { wide, rows } = form.userData as { wide: number; rows: number };
    for (let side = 0; side < SIDES; side++) {
      const column = Math.round((side / SIDES) * (wide - 1)), start = side * slots;
      for (let row = 0; row + 1 < rows; row++) {
        const a = (row * wide + column) * 3, b = a + wide * 3, from = slotOf(array[a + 1]), to = slotOf(array[b + 1]), steps = Math.max(1, Math.abs(to - from));
        const begin = far(array[a], array[a + 2]), change = (far(array[b], array[b + 2]) - begin) / steps, way = to < from ? -1 : 1;
        for (let step = 0; step <= steps; step++) { const at = start + from + step * way, reach = begin + change * step; if (reach > widest[at]) widest[at] = reach; }
      }
    }
  }
  /** How much light the walls above and below a spot take away, in one direction. */
  const covered = (side: number, slot: number, outward: number, up: number) => {
    const start = (side % SIDES) * slots, own = widest[start + slot];
    let all = 0;
    for (let way = -1; way < 2; way += 2) {
      let wall = 0;
      for (const away of AWAY) {
        const other = slot + away * way, reach = other < 0 || other >= slots ? 0 : widest[start + other];
        if (reach) wall = Math.max(wall, ((reach - own) * outward - way * away * up) / far(reach - own, away) - 0.12);
      }
      all += wall;
    }
    return all;
  };
  for (const form of forms) {
    const { array } = form.getAttribute("position"), normals = form.getAttribute("normal").array, open = form.getAttribute("open").array, { wide } = form.userData as { wide: number };
    for (let index = 0; index < open.length; index++) {
      const at = index * 3, x = array[at], z = array[at + 2], outward = (normals[at] * x + normals[at + 2] * z) / (far(x, z) || 1), up = normals[at + 1], slot = slotOf(array[at + 1]);
      const turn = ((index % wide) / (wide - 1)) * SIDES, side = Math.floor(turn);
      open[index] *= Math.max(0.3, 1 - strength * between(covered(side, slot, outward, up), covered(side + 1, slot, outward, up), turn - side));
    }
  }
}
const AWAY = [2, 4, 7, 11, 17, 25];
