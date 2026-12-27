import { Box3, BufferAttribute, ExtrudeGeometry, Path, Shape } from "three";
import { once } from "../canvas";
import { ease, oblong, shadeCorners, skin, TURN, turnedForm } from "./forms";
import { Model, type Part } from "./model";
import { always, BLUE, brushTip, FINISH, HANDLE, METAL, own, PINK, WHITE } from "./tools";

// The things in the tool bar. They are seen at the size of a thumbnail, so they are simple and bold: few parts, strong
// outlines, and as much of the chosen color as there is room for. A sign fills a square of 100 units around the middle.

export type SignName = "bucket" | "paintbrush" | "eraser" | "palette";

/** Paint that has run over the edge and hangs there: a round-ended strip that follows the wall. */
const drip = (from: number, wide: number, long: number) => skin(24, 26, (turn, row) => {
  const along = row / 25, angle = (turn - 0.5) * TURN;
  // Up from the paint, over the rim, then down.
  const path = along * (22 + long), over = Math.min(1, path / 22), arc = over * Math.PI * 0.5;
  const half = path < 22 ? 30 + 9.6 * Math.sin(arc) : 39.6 - (path - 22) * 0.09, high = path < 22 ? 1 + 4.4 * Math.sin(over * Math.PI) * 0.6 + 1.4 * (1 - over) : 1 - (path - 22);
  const outward = Math.sin(arc), up = Math.cos(arc), close = Math.sqrt(Math.max(0, 1 - Math.max(0, (along - 0.84) / 0.16) ** 2)), open = Math.min(1, along * 7);
  const across = Math.sin(angle) * wide * close * open * (path < 22 ? 1.25 - 0.25 * over : 1 + 0.12 * ease((along - 0.6) / 0.25)), thick = Math.cos(angle) * 4.2 * close * open;
  const reach = half + outward * thick, around = from + across / half;
  return [Math.sin(around) * reach, high + up * thick, Math.cos(around) * reach];
});

const bucket = (): Part[] => {
  const wall = turnedForm([[31, 14], [34, 0, 1.4], [39.6, -0.4, 1.6], [39.8, 6, 1.8], [37, 8, 1], [30, 62, 6], [0, 62.5]], { columns: 72 });
  const paint = turnedForm([[0, 1], [20, 1.4], [32, 2.8, 2], [34.4, 7]], { columns: 72 });
  const drips = [drip(0.6, 10.5, 35), drip(-0.2, 7.4, 15)];
  shadeCorners([wall], 0.5);
  // The rim keeps some light from the paint beside it.
  const places = paint.getAttribute("position"), open = paint.getAttribute("open");
  for (let index = 0; index < open.count; index++) open.setX(index, 1.04 - 0.3 * ease((Math.hypot(places.getX(index), places.getZ(index)) - 25) / 9));
  return [
    { form: wall, finish: { ...FINISH.metal, fibers: [1, 1, 0, 0], blur: 0.16 }, tint: always("#D5DAE3") },
    { form: paint, finish: FINISH.paint, tint: own },
    ...drips.map((form): Part => ({ form, finish: FINISH.paint, tint: own })),
  ];
};

/** The round brush, short and stout. */
const paintbrush = (): Part[] => {
  const parts = brushTip({ finish: FINISH.paint, tint: own });
  const ferrule = turnedForm([[28, 99], [32, 98, 2.4], [32, 112, 1.4], [29.6, 115, 1.4], [29.6, 119, 1.4], [32, 122, 1.4], [32, 140, 2.4], [28, 141]]);
  const handle = turnedForm([[29, 138], [31, 148, 6], [35, 190, 30], [29, 262, 40], [22, 290, 18], [0, 292]]);
  shadeCorners([...parts.map((part) => part.form), ferrule, handle]);
  return [...parts, { form: ferrule, finish: FINISH.metal, tint: always(METAL) }, { form: handle, finish: FINISH.wood, tint: always(HANDLE) }];
};

const eraser = (): Part[] => {
  const rubber = oblong(0.62, 5), sleeve = oblong(0.62, 5.6), columns = 72;
  const forms = [
    turnedForm([[0, 0], [18, 0], [29.5, 0, 8], [30, 46]], { slice: rubber, columns }),
    turnedForm([[29.6, 35], [32.6, 34, 1.4], [32.6, 94, 1.4], [29, 95]], { slice: sleeve, columns }),
    turnedForm([[31, 46.5], [33, 46.5, 0.5], [33, 58, 0.5], [31, 58]], { slice: sleeve, columns }),
    turnedForm([[29.6, 88], [29.5, 104, 7], [0, 104]], { slice: rubber, columns }),
  ];
  shadeCorners(forms);
  const [pink, blue, white] = [PINK, BLUE, WHITE].map(always), card = { shine: 0.5, blur: 0.16 };
  return [{ form: forms[0], finish: FINISH.rubber, tint: pink }, { form: forms[1], finish: card, tint: blue }, { form: forms[2], finish: card, tint: white }, { form: forms[3], finish: FINISH.rubber, tint: pink }];
};

const palette = (): Part[] => {
  // The outline of the design's palette, with its bay on the lower right.
  const board = new Shape();
  board.moveTo(0, 43);
  board.bezierCurveTo(28, 43, 47, 26, 47, 3);
  board.bezierCurveTo(47, -15, 34, -21, 20, -19);
  board.bezierCurveTo(9, -17, 6, -23, 9, -30);
  board.bezierCurveTo(12, -39, 5, -43, -5, -42);
  board.bezierCurveTo(-31, -40, -47, -21, -47, 2);
  board.bezierCurveTo(-47, 26, -26, 43, 0, 43);
  const hole = new Path();
  hole.absellipse(-9, -21, 8.6, 7, 0, TURN, true, 0.35);
  board.holes.push(hole);
  const wood = new ExtrudeGeometry(board, { depth: 5, bevelEnabled: true, bevelSize: 2.6, bevelThickness: 2.6, bevelSegments: 5, curveSegments: 28 });
  const places = wood.getAttribute("position");
  wood.setAttribute("open", new BufferAttribute(new Float32Array(places.count).fill(1), 1));
  const uv = wood.getAttribute("uv");
  for (let index = 0; index < uv.count; index++) uv.setXY(index, places.getY(index) / 130 + places.getX(index) / 400, places.getX(index) / 100);
  // Dabs of paint, squeezed out with a little tip on top.
  const dab = turnedForm([[0, 0], [2.6, 0.6, 1.4], [7, 4, 4], [11, 7.4, 4], [11.8, 11, 3], [10.6, 12.5]], { columns: 40 });
  const spots: [number, number][] = [[-29, 4], [-14.5, 25], [10.5, 28.5], [30, 11]];
  return [
    { form: wood, finish: { ...FINISH.wood, fibers: [2.4, 0.3, 0.16, 0] }, tint: always("#F0CB98") },
    ...spots.map(([x, y], index): Part => ({ form: dab, finish: FINISH.paint, tint: ({ colors = [] }) => colors[index % Math.max(1, colors.length)] ?? "#FFFFFF", at: [x, y, 18.5], turn: [Math.PI / 2, 0, 0] })),
  ];
};

const PARTS: Record<SignName, () => Part[]> = { bucket: once(bucket), paintbrush: once(paintbrush), eraser: once(eraser), palette: once(palette) };

/** How each of them is held into the light. */
const TURNS: Record<SignName, [x: number, y: number, z: number]> = { bucket: [0.68, 0, -0.32], paintbrush: [0.16, 0, 2.356], eraser: [0.55, -0.45, 0.82], palette: [-0.36, 0.1, 0] };
/** How much of its square a sign fills. The rest is for its shadow. */
const FILLED = 94;

export function makeSign(name: SignName) {
  const model = new Model(PARTS[name]()), { object } = model;
  object.rotation.set(...TURNS[name]);
  // As large as fits the square, and in its middle.
  const { min, max } = new Box3().setFromObject(object, true);
  object.scale.setScalar(FILLED / Math.max(max.x - min.x, max.y - min.y));
  object.position.set(-((min.x + max.x) / 2) * object.scale.x - 1, -((min.y + max.y) / 2) * object.scale.x + 1, 0);
  return model;
}
