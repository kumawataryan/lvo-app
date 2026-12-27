import { PerspectiveCamera, Scene, WebGLRenderer, type Object3D } from "three";
import { BRUSH_KINDS, type BrushKind } from "../brushes";
import { dropCanvas, makeCanvas } from "../canvas";
import type { Thing } from "../things";
import { setLight } from "./light";
import type { Model } from "./model";
import { Sample } from "./samples";
import { makeSign, type SignName } from "./signs";
import { makeTool, type ToolName } from "./tools";

// Draws pictures of things into the canvases that show them. One hidden renderer does all of them, a few at a time, so
// that opening a tray never holds up a finger. Finished pictures are kept: trays open again and again.

/** Milliseconds of each frame that may go into pictures. */
const FRAME_MS = 8;
/** Pictures are drawn larger than they are shown: scaled down, thin lights and edges become smooth. */
const FINER = 2;
/** How many pixels of finished pictures are kept, about 30 MB. */
const KEEP = 8_000_000;

type Order = { thing: Thing; width: number; height: number; onDrawn?: () => void };

const RADIANS = Math.PI / 180;
/** Looks at a square of 100 units, or at the part of a tool that a picture shows. */
const camera = (high: number, away: number, middle = 0) => {
  const made = new PerspectiveCamera((2 * Math.atan(high / 2 / away)) / RADIANS, 1, away / 3, away * 3);
  made.position.set(0, middle, away);
  return made;
};

export class Easel {
  private renderer = new WebGLRenderer({ antialias: true, alpha: true });
  private scene = new Scene();
  private orders = new Map<HTMLCanvasElement, Order>();
  private waiting = new Set<HTMLCanvasElement>();
  private kept = new Map<string, HTMLCanvasElement>();
  private keptPixels = 0;
  private models = new Map<string, Model>();
  private sample: Sample | null = null;
  private frame = 0;
  /** The light has been prepared by the graphics chip. Before that, a picture would hold everything up. */
  private ready = false;
  // The picture shows 400 units of a tool, with its tip a little below the upper edge.
  private forTools = camera(400, 1500, -176);
  private forSigns = camera(100, 700);
  private sizes = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) this.measured(target as HTMLCanvasElement, contentRect.width, contentRect.height);
    this.work();
  });

  constructor() {
    this.forTools.aspect = 0.5;
    this.forTools.updateProjectionMatrix();
    const canvas = this.renderer.domElement;
    canvas.addEventListener("webglcontextlost", () => { this.ready = false; });
    canvas.addEventListener("webglcontextrestored", () => void this.prepare());
    // Zooming the site changes how many pixels a picture needs, but not its size.
    window.addEventListener("resize", () => { for (const target of this.orders.keys()) this.watch(target); });
    // Whoever opens the workshop wants the hand first.
    setTimeout(() => { void this.prepare(); this.warmUp([...BRUSH_KINDS]); });
  }

  /** The graphics chip only does all its work when something is drawn. So it draws something nobody sees, and the page does not wait for it. */
  private async prepare() {
    const { renderer, scene, forSigns } = this, { object } = this.sign("eraser"), context = renderer.getContext() as WebGL2RenderingContext;
    await renderer.compileAsync(object, forSigns);
    scene.add(object);
    renderer.render(scene, forSigns);
    scene.remove(object);
    const done = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
    context.flush();
    while (done && context.clientWaitSync(done, 0, 0) === context.TIMEOUT_EXPIRED) await new Promise((next) => setTimeout(next, 8));
    this.ready = true;
    this.work();
  }

  /** Makes the brushes one by one while nothing else happens, so their tray opens without a hitch. Safari has no idle moments to tell of. */
  private warmUp(kinds: BrushKind[]) {
    const next = () => { const kind = kinds.pop(); if (kind) { this.tool(kind); this.warmUp(kinds); } };
    if ("requestIdleCallback" in window) window.requestIdleCallback(next); else setTimeout(next, 150);
  }

  /** Being watched anew, a canvas reports its size as soon as it has one. */
  private watch(canvas: HTMLCanvasElement) { this.sizes.unobserve(canvas); this.sizes.observe(canvas); }

  draw(canvas: HTMLCanvasElement, thing: Thing, onDrawn?: () => void) {
    const order: Order = { thing, width: 0, height: 0, onDrawn };
    this.orders.set(canvas, order);
    this.waiting.delete(canvas);
    this.watch(canvas);
    return () => {
      if (this.orders.get(canvas) !== order) return;
      this.orders.delete(canvas);
      this.waiting.delete(canvas);
      this.sizes.unobserve(canvas);
    };
  }

  private measured(canvas: HTMLCanvasElement, wide: number, high: number) {
    const order = this.orders.get(canvas), sharp = Math.min(3, window.devicePixelRatio || 1);
    if (!order) return;
    order.width = Math.round(wide * sharp);
    order.height = Math.round(high * sharp);
    if (!order.width || !order.height) { this.waiting.delete(canvas); return; }
    const key = this.keyOf(order), kept = this.kept.get(key);
    if (kept) { this.keep(key, kept); this.show(canvas, order, kept); }
    else this.waiting.add(canvas);
  }

  private keyOf({ thing, width, height }: Order) { return `${JSON.stringify(thing)}${width}x${height}`; }

  private work = () => {
    window.cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (!this.ready) return;
    const began = performance.now();
    for (const canvas of this.waiting) {
      if (performance.now() - began > FRAME_MS) { this.frame = window.requestAnimationFrame(this.work); return; }
      const order = this.orders.get(canvas), key = order && this.keyOf(order);
      this.waiting.delete(canvas);
      if (!order || !key) continue;
      const picture = this.kept.get(key) ?? this.paint(order);
      // The graphics chip was taken away meanwhile: everything goes on when it is back.
      if (!picture) { this.waiting.add(canvas); return; }
      this.keep(key, picture);
      this.show(canvas, order, picture);
    }
  };

  private show(canvas: HTMLCanvasElement, order: Order, picture: HTMLCanvasElement) {
    this.waiting.delete(canvas);
    canvas.width = order.width;
    canvas.height = order.height;
    canvas.getContext("2d")?.drawImage(picture, 0, 0);
    order.onDrawn?.();
    order.onDrawn = undefined;
  }

  private keep(key: string, picture: HTMLCanvasElement) {
    if (!this.kept.delete(key)) this.keptPixels += picture.width * picture.height;
    this.kept.set(key, picture);
    for (const [oldest, old] of this.kept) {
      if (this.keptPixels <= KEEP) return;
      this.keptPixels -= old.width * old.height;
      this.kept.delete(oldest);
      dropCanvas(old);
    }
  }

  // --- The pictures ---------------------------------------------------------------------------------------------------

  private model(key: string, make: () => Model) {
    const model = this.models.get(key) ?? make();
    this.models.set(key, model);
    return model;
  }
  private tool(name: ToolName) { return this.model(`tool ${name}`, () => makeTool(name)); }
  private sign(name: SignName) { return this.model(name, () => makeSign(name)); }

  private paint({ thing, width, height }: Order) {
    switch (thing.thing) {
      case "brush": {
        const tool = this.tool(thing.kind);
        tool.load({ color: thing.color });
        // Its tip leans to the eye a little, so its round forms show.
        tool.object.rotation.set(12 * RADIANS, (thing.kind === "pencil" ? 13 : 0) * RADIANS, 0);
        return this.shoot(tool.object, this.forTools, width, height, { shadow: 0.05, dark: 0.2, light: 1.06 });
      }
      case "fill": {
        const sample = (this.sample ??= new Sample());
        sample.load(thing);
        sample.object.scale.setScalar(46.5);
        // Something round looks best with the window over its shoulder.
        return this.shoot(sample.object, this.forSigns, width, height, { shadow: 0.012, dark: 0.22, turn: -32 });
      }
      default: {
        const sign = this.sign(thing.thing);
        sign.load(thing.thing === "palette" ? { color: "#FFFFFF", colors: thing.colors } : { color: thing.thing === "eraser" ? "#FFFFFF" : thing.color });
        return this.shoot(sign.object, this.forSigns, width, height, { shadow: 0.03, dark: 0.22, light: 1.03 });
      }
    }
  }

  /** One picture, with a soft shadow behind it on the lower right. */
  private shoot(object: Object3D, from: PerspectiveCamera, width: number, height: number, { shadow, dark, light = 1, turn = 0 }: { shadow: number; dark: number; light?: number; turn?: number }) {
    const { renderer, scene } = this, { domElement } = renderer, wide = width * FINER, high = height * FINER;
    if (domElement.width < wide || domElement.height < high) renderer.setSize(Math.max(domElement.width, wide), Math.max(domElement.height, high), false);
    renderer.setViewport(0, 0, wide, high);
    setLight(turn, light);
    scene.add(object);
    renderer.render(scene, from);
    scene.remove(object);
    if (renderer.getContext().isContextLost()) return null;
    const { canvas, context } = makeCanvas(width, height);
    context.imageSmoothingQuality = "high";
    context.shadowColor = `rgba(28, 28, 50, ${dark})`;
    context.shadowBlur = width * shadow * 1.6;
    context.shadowOffsetX = width * shadow * 0.5;
    context.shadowOffsetY = width * shadow * 0.6;
    context.drawImage(domElement, 0, domElement.height - high, wide, high, 0, 0, width, height);
    return canvas;
  }
}
