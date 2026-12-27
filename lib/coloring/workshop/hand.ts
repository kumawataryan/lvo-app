import { Camera, Scene, WebGLRenderer } from "three";
import { makeCanvas, once } from "../canvas";
import type { Hand, HeldTool, Spot } from "../things";
import { between, ease } from "./forms";
import { setLight } from "./light";
import type { Model } from "./model";
import { LENGTH, makeTool, reachOf, type ToolName } from "./tools";

// The tool that lies over the page and follows the finger. Its tip is where the finger is, in the same frame: that part is
// only moved, never drawn again. The body hangs behind on springs and leans and rolls with the speed of the hand, so the
// light plays over it. Only while it does, it is drawn again, into a canvas just large enough for it.

const RADIANS = Math.PI / 180;
/** How far the eye is from the paper, and how steeply the body leans to it: together they make the far end 1300 units long and wide, as in the design. */
const EYE = 1100, LEAN = 18;
/** What the canvas shows above the tip and below it, in units. */
const ABOVE = 34, BELOW = 1420;
/** Lifted, a tool is a little up, to the right, and larger. */
const LIFT = { x: 10, y: -22, grow: 0.06 };
/** Where the light throws the shadow: how far to the right and down for each unit above the paper. */
const SHADE = { x: 0.4, y: 0.36 };
/** The picture of a shadow, in units, with room above the tip. It is small and stretched: a shadow is soft anyway. */
const SHADOW = { wide: 280, long: LENGTH + 160, above: 40, fine: 0.4 };
const GLIDE_MS = 280, FADE_MS = 250, INVITE_MS = 3000, TAP_MS = 760;

const limit = (value: number, most: number) => Math.min(most, Math.max(-most, value));

/** A light, quick spring: at rest after about 250 ms, a little past its goal before that. */
class Spring {
  value = 0;
  private speed = 0;
  constructor(private stiff = 23, private damp = 0.68, /** This close to its goal it stops. */ private near = 0.04) {}
  push(by: number, most: number) { this.value = limit(this.value + by, most); }
  /** True as long as it moves. */
  step(seconds: number, goal = 0) {
    for (let left = seconds; left > 0; left -= 0.004) {
      const time = Math.min(0.004, left);
      this.speed += (this.stiff * this.stiff * (goal - this.value) - 2 * this.damp * this.stiff * this.speed) * time;
      this.value += this.speed * time;
    }
    if (Math.abs(this.value - goal) > this.near || Math.abs(this.speed) > this.near * 12) return true;
    this.settle(goal);
    return false;
  }
  settle(goal = 0) { this.value = goal; this.speed = 0; }
}

/** The shadow of a body that touches the paper with its tip and rises from there: sharp and dark first, then wide and faint. */
function drawShadow(reach: (down: number) => number, lifted: boolean) {
  const { canvas, context } = makeCanvas(SHADOW.wide * SHADOW.fine, SHADOW.long * SHADOW.fine), { width, height } = canvas, image = context.createImageData(width, height), dots = new Uint32Array(image.data.buffer);
  for (let row = 0; row < height; row++) {
    const down = row / SHADOW.fine - SHADOW.above, high = Math.max(0, down) * Math.sin(LEAN * RADIANS) + (lifted ? 90 : 0), soft = 5 + high * 0.13, half = reach(Math.min(LENGTH, Math.max(0, down)));
    const dark = 87 * Math.exp(-high / 330) * ease((down + soft) / (2 * soft)) * (1 - ease((down - LENGTH + soft) / (2 * soft)));
    // Both sides are alike. A pixel's four bytes are written at once: alpha, blue, green, red.
    for (let column = 0; column < width / 2; column++) {
      const alpha = Math.round(dark * (1 - ease((Math.abs((column + 0.5) / SHADOW.fine - SHADOW.wide / 2) - half + soft) / (2 * soft))));
      dots[row * width + column] = dots[row * width + width - 1 - column] = (alpha << 24) | 0x321c1c;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

const shadows = new Map<string, () => HTMLCanvasElement>();
/** Every tool throws its own. */
function shadowOf(name: ToolName, lifted: boolean) {
  const key = `${name}${lifted}`, made = shadows.get(key) ?? once(() => drawShadow(reachOf(name), lifted));
  shadows.set(key, made);
  return made();
}

export class HeldHand implements Hand {
  readonly element = document.createElement("div");
  private renderer = new WebGLRenderer({ antialias: true, alpha: true });
  private canvas = this.renderer.domElement;
  /** On the paper, and lifted: one fades into the other. */
  private shades = [false, true].map(() => makeCanvas(1, 1).canvas);
  private scene = new Scene();
  private camera = new Camera();
  private tools = new Map<ToolName, Model>();
  private tool: Model | null = null;
  private name: ToolName | null = null;
  private held = "";
  private size = 1;
  private unit = 0.31;
  /** Half of what the canvas shows across, in units. */
  private wide = 100;

  private spot: Spot = { x: 0, y: 0, angle: 0 };
  private swing = new Spring();
  private lean = new Spring();
  private roll = new Spring();
  private lift = new Spring(26, 0.8, 0.004);
  /** The pose that is in the canvas right now. */
  private drawn = { angle: NaN, lean: NaN, roll: NaN };
  private glide: { from: Spot; to: Spot; began: number } | null = null;
  private tap: number | null = null;
  /** The graphics chip prepares the light in the background. Before that is done, drawing would hold everything up, so the tool is not seen yet. */
  private prepared: Promise<void> | null = null;
  private ready = false;
  private frame = 0;
  private last = 0;
  private shown = false;
  private timer = 0;
  private closed = false;

  constructor(private still: boolean) {
    const { element, canvas, renderer, shades } = this;
    element.setAttribute("aria-hidden", "true");
    element.className = "coloring-hand";
    element.style.cssText = "position:absolute;inset:0;overflow:hidden;pointer-events:none;opacity:0;visibility:hidden";
    for (const layer of [...shades, canvas]) layer.style.cssText = "position:absolute;left:0;top:0;max-width:none;transform-origin:0 0;will-change:transform";
    element.append(...shades, canvas);
    this.scene.matrixWorldAutoUpdate = true;
    this.camera.position.z = EYE;
    canvas.addEventListener("webglcontextrestored", () => this.redraw());
    renderer.setPixelRatio(1);
  }

  // --- What it holds --------------------------------------------------------------------------------------------------

  hold({ tool, brush, fill, color, color2, scale, size }: HeldTool) {
    const name: ToolName = tool === "fill" ? "flat" : tool === "eraser" ? "eraser" : brush, key = JSON.stringify([name, size, name === "flat" ? [fill, color, color2, scale] : name === "eraser" ? 0 : color]);
    if (key === this.held) return;
    this.held = key;
    const model = this.tools.get(name) ?? makeTool(name);
    this.tools.set(name, model);
    model.load({ color, color2, fill, scale });
    if (name !== this.name || size !== this.size) {
      if (this.tool) this.scene.remove(this.tool.object);
      this.tool = model;
      this.scene.add(model.object);
      if (name !== this.name) this.shades.forEach((shade, index) => { const from = shadowOf(name, index === 1); shade.width = from.width; shade.height = from.height; shade.getContext("2d")?.drawImage(from, 0, 0); });
      this.name = name;
      this.size = size;
      this.resize();
    }
    this.prepared ??= this.renderer.compileAsync(this.scene, this.camera).then(() => { this.ready = true; this.redraw(); if (this.shown) this.element.style.visibility = "visible"; });
    this.redraw();
  }

  fit(unit: number) {
    if (Math.abs(unit - this.unit) < 1e-5) return;
    this.unit = unit;
    if (this.tool) { this.resize(); this.redraw(); }
  }

  /** Screen pixels for each unit of the design. */
  private get scale() { return this.unit * (1.05 + this.size * 0.1); }

  private resize() {
    if (!this.name) return;
    const { scale, canvas, camera } = this, near = 100, sharp = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    // The far end is closer to the eye, and looks wider than it is.
    this.wide = Math.max(reachOf(this.name)(LENGTH) * 1.52, reachOf(this.name)(200) * 1.2) + 14;
    const width = 2 * this.wide * scale, height = (ABOVE + BELOW) * scale;
    this.renderer.setSize(Math.ceil(width * sharp), Math.ceil(height * sharp), false);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    // The eye looks straight down at the tip, which is not in the middle of the canvas.
    const part = near / EYE;
    camera.projectionMatrix.makePerspective(-this.wide * part, this.wide * part, ABOVE * part, -BELOW * part, near, EYE * 2);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  // --- Where it is ----------------------------------------------------------------------------------------------------

  place(spot: Spot, glide = false) {
    window.clearTimeout(this.timer);
    this.tap = null;
    this.show();
    const now = performance.now();
    if (glide && !this.still) this.glide = { from: { ...this.spot }, to: spot, began: now };
    else { this.glide = null; this.move(spot); }
    this.wake();
  }

  /** The tip goes there now. The body stays behind for a moment, as if its far end were heavy. */
  private move(spot: Spot) {
    const from = this.spot, turn = ((spot.angle - from.angle + 540) % 360) - 180;
    this.spot = spot;
    if (!this.still) {
      const angle = spot.angle * RADIANS, dx = spot.x - from.x, dy = spot.y - from.y;
      const across = dx * Math.cos(angle) + dy * Math.sin(angle), along = dy * Math.cos(angle) - dx * Math.sin(angle), degrees = 1 / (RADIANS * 1300 * this.scale);
      this.swing.push(across * degrees * 0.8 - turn, 9);
      this.lean.push(along * degrees * 0.5, 4);
      this.roll.push(across * degrees * 2.4, 16);
    }
    this.layOut();
  }

  invite(spot: Spot) {
    window.clearTimeout(this.timer);
    this.glide = null;
    this.tap = null;
    this.spot = spot;
    for (const spring of [this.swing, this.lean, this.roll, this.lift]) spring.settle();
    this.show();
    this.layOut();
    this.wake();
    if (!this.still) this.timer = window.setTimeout(this.wave, INVITE_MS * 0.4);
  }

  private wave = () => {
    this.tap = performance.now();
    this.wake();
    this.timer = window.setTimeout(this.wave, INVITE_MS);
  };

  leave() {
    window.clearTimeout(this.timer);
    if (!this.shown) return;
    this.shown = false;
    this.tap = null;
    const { style } = this.element;
    style.transition = this.still ? "none" : `opacity ${FADE_MS}ms ease-out`;
    style.opacity = "0";
    this.timer = window.setTimeout(() => { style.visibility = "hidden"; this.rest(); }, this.still ? 0 : FADE_MS);
  }

  private show() {
    if (this.shown) return;
    this.shown = true;
    const { style } = this.element;
    style.transition = "none";
    style.opacity = "1";
    if (this.ready) style.visibility = "visible";
  }

  /** Puts the canvas and the shadows where they belong. Cheap: the graphics chip only moves finished pictures. */
  private layOut() {
    const { spot, scale, canvas, shades } = this, high = this.lift.value;
    // Pressed on the paper, the tip is on the spot at once, even if the tool is still coming down.
    const up = this.tap !== null || spot.lifted ? high : 0;
    const x = spot.x + LIFT.x * this.unit * up, y = spot.y + LIFT.y * this.unit * up, angle = spot.angle + this.swing.value, grow = 1 + (LIFT.grow * high) / (1.05 + this.size * 0.1);
    canvas.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${angle.toFixed(3)}deg) scale(${grow.toFixed(4)}) translate(${-this.wide * scale}px, ${-ABOVE * scale}px)`;
    // The far end is high above the paper, so its shadow lies further away.
    const lean = (LEAN + this.lean.value) * RADIANS, turn = angle * RADIANS, long = Math.cos(lean) * LENGTH, rise = Math.sin(lean) * LENGTH;
    const endX = -Math.sin(turn) * long + rise * SHADE.x, endY = Math.cos(turn) * long + rise * SHADE.y;
    const place = `translate(${(x + (4 + 70 * high) * SHADE.x * scale).toFixed(2)}px, ${(y + (4 + 70 * high) * SHADE.y * scale).toFixed(2)}px) rotate(${(Math.atan2(-endX, endY) / RADIANS).toFixed(3)}deg) scale(${scale / SHADOW.fine}, ${((scale * Math.hypot(endX, endY)) / LENGTH / SHADOW.fine).toFixed(4)}) translate(-50%, ${-SHADOW.above * SHADOW.fine}px)`;
    shades.forEach((shade, index) => { shade.style.transform = place; shade.style.opacity = `${between(1 - index, index, Math.min(1, Math.max(0, high)))}`; });
  }

  // --- Its movement ---------------------------------------------------------------------------------------------------

  private wake() {
    if (this.frame || this.closed) return;
    this.last = performance.now();
    this.frame = window.requestAnimationFrame(this.tick);
  }

  private rest() { window.cancelAnimationFrame(this.frame); this.frame = 0; }

  private tick = (now: number) => {
    this.frame = 0;
    const seconds = Math.min(0.04, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    let busy = false;
    if (this.glide) {
      const { from, to, began } = this.glide, t = Math.min(1, Math.max(0, (now - began) / GLIDE_MS)), way = 1 - (1 - t) ** 3;
      if (t === 1) this.glide = null; else busy = true;
      this.move({ x: between(from.x, to.x, way), y: between(from.y, to.y, way), angle: between(from.angle, to.angle, way), lifted: to.lifted });
    }
    if (this.tap !== null) {
      // Up, down on the paper, and a small hop after it.
      const t = (now - this.tap) / TAP_MS, hop = (from: number, to: number) => { const part = (t - from) / (to - from); return part > 0 && part < 1 ? 4 * part * (1 - part) : 0; };
      this.lift.settle(1.05 * hop(0, 0.58) + 0.3 * hop(0.58, 0.95));
      this.swing.settle(-3.4 * hop(0, 0.7));
      this.roll.settle(10 * hop(0, 0.8));
      this.lean.settle(1.6 * hop(0, 0.58));
      if (t >= 1) this.tap = null; else busy = true;
    } else if (this.still) this.lift.settle(this.spot.lifted ? 1 : 0);
    else for (const [spring, goal] of [[this.swing, 0], [this.lean, 0], [this.roll, 0], [this.lift, this.spot.lifted ? 1 : 0]] as const) busy = spring.step(seconds, goal) || busy;
    this.layOut();
    this.draw();
    if (busy && !this.closed) this.frame = window.requestAnimationFrame(this.tick);
  };

  /** Only when it would look different. */
  private draw() {
    const angle = this.spot.angle + this.swing.value, lean = LEAN + this.lean.value, roll = this.roll.value, { drawn } = this;
    if (!this.tool || !this.ready || (Math.abs(angle - drawn.angle) < 0.4 && Math.abs(lean - drawn.lean) < 0.08 && Math.abs(roll - drawn.roll) < 0.25)) return;
    this.drawn = { angle, lean, roll };
    setLight(angle, 0.95);
    this.tool.object.rotation.set(-lean * RADIANS, (this.name === "pencil" ? roll + 13 : roll) * RADIANS, 0);
    this.renderer.render(this.scene, this.camera);
  }

  private redraw() {
    this.drawn = { angle: NaN, lean: NaN, roll: NaN };
    if (this.closed) return;
    this.layOut();
    this.draw();
  }

  close() {
    this.closed = true;
    window.clearTimeout(this.timer);
    this.rest();
    this.element.remove();
    void Promise.resolve(this.prepared).then(() => {
      for (const tool of this.tools.values()) tool.dispose();
      this.renderer.dispose();
      this.renderer.forceContextLoss();
    });
  }
}
