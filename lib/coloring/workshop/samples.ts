import { Group, Mesh, type BufferGeometry, type Texture } from "three";
import { makeCanvas, once, recent } from "../canvas";
import { paintFill, type FillKind } from "../textures";
import { ease, skin, TURN } from "./forms";
import { Coat } from "./light";
import { canvasTexture } from "./model";

// Samples of the fills: a smooth, slightly domed pebble that is painted with the fill. Fills that look like something
// (bricks, scales, hearts) stand out from it a little.

const SIZE = 384;
/** The part of a page that a sample shows, in page units. */
const BOX = { x0: 30, y0: 5, x1: 110, y1: 85 }, UNIT = SIZE / (BOX.x1 - BOX.x0);

const pebble = once((): BufferGeometry => {
  const rows = 34;
  const form = skin(96, rows, (turn, row) => {
    const out = Math.sin((row / (rows - 1)) * (Math.PI / 2)), angle = (turn - 0.5) * TURN;
    return [Math.sin(angle) * out, 0.44 * (1 - out ** 2.2) ** (1 / 2.2), Math.cos(angle) * out];
  }, ([x, , z]) => [(x + 1) / 2, (z + 1) / 2]);
  // Darker where it lies on the table: this keeps even a white one visible.
  const places = form.getAttribute("position"), open = form.getAttribute("open");
  for (let index = 0; index < open.count; index++) open.setX(index, 1 - 0.3 * ease((Math.hypot(places.getX(index), places.getZ(index)) - 0.84) / 0.16));
  return form;
});

/** How a fill stands out: the gray that lies lowest and the one that lies highest when it is painted in gray, and by how much. */
const RELIEF: Partial<Record<FillKind, [low: number, high: number, depth: number]>> = {
  bricks: [0.72, 0.58, 0.08], stone: [0.74, 0.62, 0.09], crackle: [0.34, 0.48, 0.08], braid: [0.36, 0.7, 0.08], scales: [0.4, 0.85, 0.07], waves: [0.42, 0.85, 0.07], wood: [0.36, 0.52, 0.03],
  fabric: [0.4, 0.66, 0.03], flowers: [0.48, 0.78, 0.06], leaves: [0.44, 0.78, 0.06], grass: [0.38, 0.72, 0.045], fur: [0.38, 0.72, 0.045], glitter: [0.4, 0.8, 0.02], grain: [0.96, 0.6, 0.03],
};
const GRAY = "#808080";

const paint = (context: CanvasRenderingContext2D, kind: FillKind, color: string, color2: string, scale: number) => {
  context.setTransform(UNIT, 0, 0, UNIT, -BOX.x0 * UNIT, -BOX.y0 * UNIT);
  context.fillStyle = "#FFFFFF";
  context.fillRect(BOX.x0, BOX.y0, SIZE / UNIT, SIZE / UNIT);
  paintFill(context, { kind, color, color2, scale: scale * 0.76 }, BOX, UNIT);
};

/** The one pebble, painted anew for each picture. */
export class Sample {
  readonly object = new Group();
  private coat = new Coat({ shine: 0.55, blur: 0.16, glow: 0.4 });
  private canvas = makeCanvas(SIZE, SIZE);
  private map = canvasTexture(this.canvas.canvas);
  private reliefs = recent<Texture>(24);

  constructor() {
    this.coat.wear(this.map);
    const mesh = new Mesh(pebble(), this.coat);
    mesh.rotation.x = Math.PI / 2;
    this.object.add(mesh);
  }

  load({ kind, color, color2, scale }: { kind: FillKind; color: string; color2: string; scale: number }) {
    paint(this.canvas.context, kind, color, color2, scale);
    this.map.needsUpdate = true;
    const relief = RELIEF[kind];
    // The same for every color.
    this.coat.emboss(relief ? this.reliefs(`${kind}|${scale.toFixed(2)}`, () => { const { canvas, context } = makeCanvas(SIZE, SIZE); paint(context, kind, GRAY, GRAY, scale); const texture = canvasTexture(canvas); texture.colorSpace = ""; return texture; }) : null, ...(relief ?? [0, 1, 0]));
  }
}
