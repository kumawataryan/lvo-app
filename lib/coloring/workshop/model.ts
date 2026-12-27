import { CanvasTexture, Group, LinearMipmapLinearFilter, Mesh, MirroredRepeatWrapping, SRGBColorSpace, type BufferGeometry, type Texture } from "three";
import { makeCanvas } from "../canvas";
import type { FillKind } from "../textures";
import { Coat, type Finish } from "./light";

// A thing is made of parts: each has a form, a finish, and a color or a pattern that depends on what the thing is loaded with.

/** What a thing is loaded with. */
export type Look = { color: string; color2?: string; fill?: FillKind; scale?: number; colors?: string[] };
export type Paint = (context: CanvasRenderingContext2D, look: Look) => void;
/** A picture that is wrapped around a part. `fine` is how many pixels a unit of it gets. */
export type Pattern = { width: number; height: number; fine: number; repeats?: boolean; paint: Paint };
export type Part = {
  form: BufferGeometry;
  finish: Finish;
  tint?: (look: Look) => string;
  pattern?: Pattern;
  /** Where it lies in the thing, and how it is turned. */
  at?: [x: number, y: number, z: number];
  turn?: [x: number, y: number, z: number];
};

export function canvasTexture(canvas: HTMLCanvasElement, repeats = false) {
  const texture = new CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  if (repeats) texture.wrapS = texture.wrapT = MirroredRepeatWrapping;
  return texture;
}

/** One thing, ready to be shown. It can be loaded with something else at any time. The forms are shared, its colors are its own. */
export class Model {
  readonly object = new Group();
  private loaded = "";
  private parts: { part: Part; coat: Coat; texture?: Texture; context?: CanvasRenderingContext2D }[];

  constructor(parts: Part[]) {
    this.parts = parts.map((part) => {
      const coat = new Coat(part.finish), mesh = new Mesh(part.form, coat);
      if (part.at) mesh.position.set(...part.at);
      if (part.turn) mesh.rotation.set(...part.turn);
      this.object.add(mesh);
      if (!part.pattern) return { part, coat };
      const { width, height, fine, repeats } = part.pattern, { canvas, context } = makeCanvas(width * fine, height * fine);
      const texture = canvasTexture(canvas, repeats);
      coat.wear(texture);
      return { part, coat, texture, context };
    });
  }

  load(look: Look) {
    const key = JSON.stringify(look);
    if (key === this.loaded) return;
    this.loaded = key;
    for (const { part, coat, texture, context } of this.parts) {
      if (part.tint) coat.tint(part.tint(look));
      if (!part.pattern || !context || !texture) continue;
      context.setTransform(part.pattern.fine, 0, 0, part.pattern.fine, 0, 0);
      part.pattern.paint(context, look);
      texture.needsUpdate = true;
    }
  }

  dispose() { for (const { coat, texture } of this.parts) { coat.dispose(); texture?.dispose(); } }
}
