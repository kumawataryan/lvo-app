import type { BrushKind } from "./brushes";
import type { Point } from "./canvas";
import { PAGE_WIDTH, type ColoringEngine } from "./engine";
import { textureScale, type FillKind } from "./textures";
import type { Hand, HeldTool } from "./things";

// Turns fingers, pencils and mice into coloring. One finger colors; two fingers zoom, move and turn the page.
// It is made for small hands: a hand resting on the screen, a wobbly tap or a second finger landing late must not
// spoil what the child is doing.

export type Tool = HeldTool["tool"];

export type Choices = {
  tool: Tool;
  brush: BrushKind;
  fill: FillKind;
  color: string;
  color2: string;
  /** How thick the brush is, from 0 to 3. */
  size: number;
  /** How large a fill's texture is, from 0 to 3. */
  texture: number;
  /** 1 covers what is under it; less lets it show through. */
  alpha: number;
  /** Color stays in the shape it starts in. */
  inside: boolean;
  /** The brush lies over the page while coloring. */
  showBrush: boolean;
};

export type StageEvents = {
  /** The page was touched: open trays make way. */
  onTouch: () => void;
  /** A fill or a stroke is finished and on the page. */
  onMade: (what: "fill" | "stroke") => void;
  /** The brush is moving over the paper. `speed` is in page units each millisecond. */
  onRub: (speed: number, tool: BrushKind | "eraser") => void;
  onLift: () => void;
  /** Whether the page is zoomed, moved or turned. */
  onView: (changed: boolean) => void;
};

type View = { zoom: number; turn: number; x: number; y: number };
type Finger = { x: number; y: number };
type Action =
  | { kind: "idle" }
  /** Down, and nothing made yet: it can become a tap, a fill with a direction, or a stroke that comes in from beside the page. */
  | { kind: "press"; id: number; began: number; start: Finger; point: Point; slip: number }
  | { kind: "stroke"; id: number; began: number; start: Finger; moved: number; last: Point; lastTime: number }
  /** A fill whose direction follows the finger. */
  | { kind: "aim"; id: number; point: Point }
  | { kind: "pinch"; ids: [number, number]; from: View; middle: Finger; distance: number; angle: number; turning: number }
  /** Waits for all fingers to leave the page. */
  | { kind: "rest" };

const HOME: View = { zoom: 1, turn: 0, x: 0, y: 0 };
const SMALLEST = 0.5, LARGEST = 6;
/** Room around the page, in screen pixels. */
const BESIDE = 6, ABOVE = 5;
/** How far a finger or a mouse may slip during a tap, in screen pixels. */
const SLIP_TOUCH = 13, SLIP_MOUSE = 6;
/** Degrees two fingers must turn before the page turns with them: zooming alone never tilts it. */
const TURN_FROM = 12;
/** A second finger within this time, or before the first has moved this far, means zooming. Later it is a resting hand. */
const SECOND_FINGER_MS = 260, SECOND_FINGER_MOVE = 26;
/** A finger that lay still for this long before another one lands is the resting hand, and the new one colors. */
const RESTING_MS = 550;
/** After a pencil was used, fingers are taken for the hand that holds it for this long. */
const PENCIL_MS = 900;
/** Where the brush lies waiting on a page nobody has touched yet, in page units. */
const REST: Point = { x: 470, y: 520 };
/** After a touch the brush goes away, so that the picture can be seen. */
const LEAVE_MS = 1200, LEAVE_FILL_MS = 900;

const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const spin = (x: number, y: number, degrees: number): Point => { const a = (degrees * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { x: x * c - y * s, y: x * s + y * c }; };

export class ColoringStage {
  private view: View = HOME;
  /** The page's size on screen before zooming. */
  private size = { width: 1, height: 1 };
  private fingers = new Map<number, Finger>();
  private action: Action = { kind: "idle" };
  private pencilAt = -Infinity;
  private changed = false;
  private stops: (() => void)[] = [];
  private still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** The brush over the page. It comes a little later than the page, and not at all on devices that cannot draw it. */
  private hand: Hand | null = null;
  /** It lies on the untouched page as an invitation. */
  private waiting = true;
  /** Where its tip was last. */
  private tip: Finger | null = null;
  /** Where the mouse is while it is over the page. */
  private mouse: Finger | null = null;
  /** It is painting a fill right now, by itself. */
  private sweeping = false;
  private away = 0;

  constructor(private root: HTMLElement, private page: HTMLElement, private engine: ColoringEngine, private choices: Choices, private events: StageEvents) {
    const listen = <Name extends keyof HTMLElementEventMap>(name: Name, handler: (event: HTMLElementEventMap[Name]) => void, options?: AddEventListenerOptions) => {
      root.addEventListener(name, handler, options);
      this.stops.push(() => root.removeEventListener(name, handler, options));
    };
    listen("pointerdown", this.down);
    listen("pointermove", this.move);
    listen("pointerup", this.up);
    listen("pointercancel", this.lost);
    listen("pointerleave", this.out);
    listen("wheel", this.wheel, { passive: false });
    // Safari zooms the whole site and shows its magnifier on a drawing hand unless the touches are taken over.
    listen("touchstart", (event) => event.preventDefault(), { passive: false });
    listen("touchmove", (event) => event.preventDefault(), { passive: false });
    listen("contextmenu", (event) => event.preventDefault());
    const resize = new ResizeObserver(() => this.fit());
    resize.observe(root);
    this.stops.push(() => resize.disconnect());
    this.fit();
  }

  choose(choices: Choices) {
    const { tool, brush, fill, showBrush } = this.choices;
    const another = choices.tool !== tool || choices.brush !== brush || choices.fill !== fill || choices.showBrush !== showBrush;
    this.choices = choices;
    this.dress();
    if (this.waiting) this.invite();
    // Another tool shows itself for a moment: this is what is in the hand now.
    else if (another && !this.covered && this.tip && this.action.kind === "idle" && !this.sweeping) { this.hold(this.tip, false, true); this.leaveIn(LEAVE_MS); }
  }

  /** Something is open over the page: the brush would stick out from under it, so it stays away. */
  cover(on: boolean) {
    if (on === this.covered) return;
    this.covered = on;
    if (on) { window.clearTimeout(this.away); this.hand?.leave(); }
    else if (this.waiting) this.invite();
  }
  private covered = false;

  /** Until then touches do nothing: the second tap of a quick finger must not color what a closing tray has uncovered. */
  rest(ms: number) { this.awake = performance.now() + ms; }
  private awake = 0;

  /** Gives it the brush to lay over the page. */
  take(hand: Hand) {
    this.hand?.close();
    this.hand = hand;
    this.root.append(hand.element);
    this.dress();
    if (this.waiting) this.invite();
  }

  close() {
    window.clearTimeout(this.away);
    window.clearTimeout(this.wheelTimer);
    this.stops.forEach((stop) => stop());
    this.stops = [];
    this.hand?.close();
    this.hand = null;
  }

  // --- Where the page is ---------------------------------------------------------------------------------------------

  /** Makes the page as large as fits its place, with a little room around it. */
  private fit() {
    const width = Math.max(40, this.root.clientWidth - BESIDE * 2), height = Math.max(40, this.root.clientHeight - ABOVE * 2);
    const scale = Math.min(width / this.engine.width, height / this.engine.height);
    const before = this.size.width;
    this.size = { width: this.engine.width * scale, height: this.engine.height * scale };
    this.page.style.width = `${this.size.width}px`;
    this.page.style.height = `${this.size.height}px`;
    // A zoomed page goes on showing the same part of the picture when the screen turns.
    const grown = before > 1 ? this.size.width / before : 1;
    this.show({ ...this.view, x: this.view.x * grown, y: this.view.y * grown });
    this.dress();
    if (this.waiting) this.invite();
  }

  private show(view: View, glide = false) {
    this.view = view;
    this.page.style.transition = glide && !this.still ? "transform 280ms cubic-bezier(0.32, 0.72, 0, 1)" : "none";
    this.page.style.transform = `translate(-50%, -50%) translate(${view.x}px, ${view.y}px) rotate(${view.turn}deg) scale(${view.zoom})`;
    const changed = Math.abs(view.zoom - 1) > 0.02 || Math.abs(view.turn) > 0.5 || Math.hypot(view.x, view.y) > 2;
    if (changed !== this.changed) { this.changed = changed; this.events.onView(changed); }
  }

  /** The whole picture, straight, in the middle. */
  home() { this.show(HOME, true); }

  /** How many screen pixels a page unit covers right now. */
  get unit() { return (this.size.width / PAGE_WIDTH) * this.view.zoom; }

  /** Closer or further away, around the middle of the screen. */
  zoomBy(factor: number) { this.waiting = false; this.hand?.leave(); this.zoomAt({ x: 0, y: 0 }, this.view.zoom * factor); this.settleView(); }

  private zoomAt(middle: Finger, wanted: number) {
    const zoom = between(wanted, SMALLEST, LARGEST), grown = zoom / this.view.zoom;
    this.show({ ...this.view, zoom, x: middle.x - (middle.x - this.view.x) * grown, y: middle.y - (middle.y - this.view.y) * grown });
  }

  /** After two fingers let go: nearly straight becomes straight, small becomes whole, and the page cannot get lost off screen. */
  private settleView() {
    const { zoom, turn } = this.view;
    const straight = ((turn + 180) % 360 + 360) % 360 - 180;
    const tilt = Math.abs(straight) < 7 ? 0 : straight;
    if (zoom < 1.08) { this.show({ ...HOME, turn: tilt }, true); return; }
    // Some part of the page always stays in the middle.
    const { width, height } = this.size, units = PAGE_WIDTH / width;
    const seen = this.onPage({ x: 0, y: 0 });
    const offset = spin((width / 2 - between(seen.x / units, 0, width)) * zoom, (height / 2 - between(seen.y / units, 0, height)) * zoom, tilt);
    this.show({ zoom, turn: tilt, x: offset.x, y: offset.y }, true);
  }

  /** Screen position, counted from the middle of the stage. */
  private fromMiddle(event: { clientX: number; clientY: number }): Finger {
    const box = this.root.getBoundingClientRect();
    return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 };
  }

  private onPage(finger: Finger): Point {
    const flat = spin(finger.x - this.view.x, finger.y - this.view.y, -this.view.turn);
    const units = PAGE_WIDTH / this.size.width;
    return { x: (flat.x / this.view.zoom + this.size.width / 2) * units, y: (flat.y / this.view.zoom + this.size.height / 2) * units };
  }

  /** The other way round: where a spot of the page is on the screen, from the middle of the stage. */
  private onScreen(point: Point): Finger {
    const units = PAGE_WIDTH / this.size.width;
    const turned = spin((point.x / units - this.size.width / 2) * this.view.zoom, (point.y / units - this.size.height / 2) * this.view.zoom, this.view.turn);
    return { x: turned.x + this.view.x, y: turned.y + this.view.y };
  }

  // --- The brush over the page ----------------------------------------------------------------------------------------

  /** Puts the chosen tool in the hand. */
  private dress() {
    const { tool, brush, fill, color, color2, texture, size, showBrush } = this.choices;
    this.root.style.cursor = this.hand && showBrush ? "none" : "crosshair";
    this.hand?.fit(this.size.width / PAGE_WIDTH);
    this.hand?.hold({ tool, brush, fill, color, color2, size, scale: textureScale(texture) });
  }

  /** The brush's end always points to where the hand that holds it would be: below the page, on the right. */
  private spot(finger: Finger, lifted = false) {
    const unit = this.size.width / PAGE_WIDTH, { clientWidth, clientHeight } = this.root;
    const across = 330 * unit - finger.x;
    const down = Math.max(this.size.height / 2 + 520 * unit, clientHeight / 2 + 200 * unit) - finger.y;
    return { x: finger.x + clientWidth / 2, y: finger.y + clientHeight / 2, angle: (-Math.atan2(across, down) * 180) / Math.PI, lifted };
  }

  private hold(finger: Finger, lifted = false, glide = false) {
    window.clearTimeout(this.away);
    this.waiting = false;
    this.tip = finger;
    if (this.choices.showBrush) this.hand?.place(this.spot(finger, lifted), glide);
    else this.hand?.leave();
  }

  private invite() {
    if (!this.choices.showBrush || this.covered) { this.hand?.leave(); return; }
    this.tip = this.onScreen(REST);
    this.hand?.invite(this.spot(this.tip));
  }

  private leaveIn(ms: number) {
    window.clearTimeout(this.away);
    this.away = window.setTimeout(() => this.hand?.leave(), ms);
  }

  /** Follows a fill that is being painted; at its end the brush goes back to the mouse, or away. */
  private sweep = (tip: Point | null) => {
    this.sweeping = tip !== null;
    if (tip) this.hold(this.onScreen(tip));
    else if (this.mouse) this.hold(this.mouse, true, true);
    else this.leaveIn(LEAVE_FILL_MS);
  };

  // --- Fingers -------------------------------------------------------------------------------------------------------

  private down = (event: PointerEvent) => {
    if ((event.pointerType === "mouse" && event.button !== 0) || performance.now() < this.awake) return;
    if (event.pointerType === "pen") this.pencilAt = event.timeStamp;
    // The side of the hand, while drawing with a pencil.
    else if (event.pointerType === "touch" && event.timeStamp - this.pencilAt < PENCIL_MS) return;
    const finger = this.fromMiddle(event);
    const { action } = this;
    if (this.fingers.size === 0) { this.start(event, finger); return; }
    if (this.fingers.size !== 1 || action.kind === "rest" || event.pointerType !== "touch") return;
    // Well into a stroke, another touch is a resting hand: it is left out, and the stroke goes on.
    if (action.kind === "stroke" && event.timeStamp - action.began > SECOND_FINGER_MS && action.moved > SECOND_FINGER_MOVE) return;
    // The other way round, a hand that was already lying there gives way to the finger that lands now.
    if ((action.kind === "press" || (action.kind === "stroke" && action.moved < SLIP_TOUCH)) && event.timeStamp - action.began > RESTING_MS) {
      if (action.kind === "stroke") this.engine.cancel();
      this.fingers.clear();
      this.start(event, finger);
      return;
    }
    this.follow(event, finger);
    this.startPinch();
  };

  private follow(event: PointerEvent, finger: Finger) {
    this.fingers.set(event.pointerId, finger);
    // Refused for a pointer that has already gone.
    try { this.root.setPointerCapture(event.pointerId); } catch { /* It is followed for as long as it is over the page. */ }
  }

  private start(event: PointerEvent, finger: Finger) {
    this.follow(event, finger);
    this.events.onTouch();
    // A fill that is still being painted is finished at once: the brush is needed here.
    this.engine.settle();
    this.mouse = event.pointerType === "mouse" ? finger : null;
    this.hold(finger);
    this.action = { kind: "press", id: event.pointerId, began: event.timeStamp, start: finger, point: this.onPage(finger), slip: event.pointerType === "touch" ? SLIP_TOUCH : SLIP_MOUSE };
    // A brush draws from the first touch on. Filling waits to see whether it is a tap.
    if (this.choices.tool !== "fill") this.startStroke(event, finger);
  }

  /** Beside the page nothing begins: then the stroke starts where the finger comes in. */
  private startStroke(event: PointerEvent, finger: Finger) {
    const { action } = this;
    if (action.kind !== "press") return;
    const { tool, brush, color, size, alpha, inside } = this.choices, eraser = tool === "eraser";
    const point = this.onPage(finger);
    if (this.engine.begin(point, { brush: eraser ? "eraser" : brush, color, size, alpha: eraser ? 1 : alpha, inside }, this.pressOf(event))) {
      this.action = { kind: "stroke", id: action.id, began: action.began, start: action.start, moved: 0, last: point, lastTime: event.timeStamp };
    }
  }

  /** Only pencils know how hard they are pressed. */
  private pressOf(event: PointerEvent) {
    return event.pointerType === "pen" && event.pressure > 0 ? between(0.5 + event.pressure, 0.62, 1.4) : 1;
  }

  private move = (event: PointerEvent) => {
    const finger = this.fromMiddle(event);
    if (!this.fingers.has(event.pointerId)) {
      // A mouse, or a pencil held just above the screen.
      if (event.pointerType === "touch" || this.fingers.size) return;
      this.mouse = finger;
      if (!this.sweeping) this.hold(finger, true);
      return;
    }
    if (event.pointerType === "pen") this.pencilAt = event.timeStamp;
    if (event.pointerType === "mouse") this.mouse = finger;
    this.fingers.set(event.pointerId, finger);
    if (this.action.kind === "pinch") { this.pinch(this.action); return; }
    if (this.action.kind === "idle" || this.action.kind === "rest" || this.action.id !== event.pointerId) return;
    this.hold(finger);

    if (this.choices.tool === "fill") { this.aim(finger); return; }
    // Every step in between, so a quick curve does not come out as corners.
    const steps = event.getCoalescedEvents?.() ?? [];
    for (const step of steps.length ? steps : [event]) {
      const place = this.fromMiddle(step);
      if (this.action.kind === "press") this.startStroke(step, place);
      else if (this.action.kind === "stroke") this.engine.extend(this.onPage(place), this.pressOf(step));
    }
    const { action } = this;
    if (action.kind !== "stroke") return;
    const point = this.onPage(finger);
    action.moved = Math.max(action.moved, Math.hypot(finger.x - action.start.x, finger.y - action.start.y));
    this.events.onRub(Math.hypot(point.x - action.last.x, point.y - action.last.y) / Math.max(1, event.timeStamp - action.lastTime), this.choices.tool === "eraser" ? "eraser" : this.choices.brush);
    action.last = point;
    action.lastTime = event.timeStamp;
  };

  /** Dragging with the fill tool: the color, or its texture, runs the way the finger goes. */
  private aim(finger: Finger) {
    if (this.action.kind === "press") {
      const { id, start, point, slip } = this.action;
      if (Math.hypot(finger.x - start.x, finger.y - start.y) < slip) return;
      this.action = this.engine.shapeAt(point) ? { kind: "aim", id, point } : { kind: "rest" };
    }
    if (this.action.kind === "aim") this.engine.preview(this.action.point, this.onPage(finger), this.fillStyle(), this.choices.alpha);
  }

  private fillStyle() {
    const { fill, color, color2, texture } = this.choices;
    return { kind: fill, color, color2, scale: textureScale(texture) };
  }

  private up = (event: PointerEvent) => {
    if (!this.fingers.delete(event.pointerId)) return;
    if (event.pointerType === "pen") this.pencilAt = event.timeStamp;
    this.finish(event, true);
  };

  /** The system took the touch away (a notification, a gesture of its own). What was drawn stays. */
  private lost = (event: PointerEvent) => {
    if (this.fingers.delete(event.pointerId)) this.finish(event, false);
  };

  private finish(event: PointerEvent, tapped: boolean) {
    const { action } = this;
    if (action.kind === "pinch") this.settleView();
    else if (action.kind !== "idle" && action.kind !== "rest" && action.id === event.pointerId) {
      if (action.kind === "stroke") { this.engine.end(); this.events.onLift(); this.events.onMade("stroke"); }
      if (action.kind === "aim" && this.engine.keepPreview()) this.events.onMade("fill");
      if (this.mouse) this.hold(this.mouse, true);
      else this.leaveIn(LEAVE_MS);
      if (action.kind === "press" && tapped && this.choices.tool === "fill" && this.engine.fill(action.point, this.fillStyle(), this.choices.alpha, { still: this.still, onSweep: this.sweep })) this.events.onMade("fill");
    }
    this.action = this.fingers.size ? { kind: "rest" } : { kind: "idle" };
  }

  /** The mouse, or a pencil held above the screen, left the page. */
  private out = () => {
    this.mouse = null;
    if (this.waiting || this.sweeping || this.fingers.size) return;
    window.clearTimeout(this.away);
    this.hand?.leave();
  };

  // --- Two fingers ---------------------------------------------------------------------------------------------------

  private startPinch() {
    // What the first finger began was the start of the pinch, not coloring.
    if (this.action.kind === "stroke" || this.action.kind === "aim") { this.engine.cancel(); this.events.onLift(); }
    const [[first, a], [second, b]] = [...this.fingers];
    this.action = {
      kind: "pinch", ids: [first, second], from: this.view,
      middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, distance: Math.max(20, Math.hypot(b.x - a.x, b.y - a.y)), angle: Math.atan2(b.y - a.y, b.x - a.x), turning: 0,
    };
    window.clearTimeout(this.away);
    this.hand?.leave();
  }

  private pinch(action: Extract<Action, { kind: "pinch" }>) {
    const a = this.fingers.get(action.ids[0]), b = this.fingers.get(action.ids[1]);
    if (!a || !b) return;
    const { from, middle } = action;
    const zoom = between((from.zoom * Math.hypot(b.x - a.x, b.y - a.y)) / action.distance, SMALLEST, LARGEST);
    const twist = (((((Math.atan2(b.y - a.y, b.x - a.x) - action.angle) * 180) / Math.PI + 180) % 360) + 360) % 360 - 180;
    // Once it turns, it goes on turning from where the fingers are, without a jump.
    if (!action.turning && Math.abs(twist) > TURN_FROM) action.turning = Math.sign(twist);
    const turned = action.turning ? twist - action.turning * TURN_FROM : 0;
    // The spot between the fingers stays between the fingers.
    const arm = spin(from.x - middle.x, from.y - middle.y, turned), grown = zoom / from.zoom;
    this.show({ zoom, turn: from.turn + turned, x: (a.x + b.x) / 2 + arm.x * grown, y: (a.y + b.y) / 2 + arm.y * grown });
  }

  /** Trackpad pinch and Ctrl + wheel zoom; a plain wheel moves a zoomed page. */
  private wheel = (event: WheelEvent) => {
    event.preventDefault();
    if (this.action.kind !== "idle") return;
    if (event.ctrlKey || event.metaKey) this.zoomAt(this.fromMiddle(event), this.view.zoom * Math.exp(-event.deltaY * 0.01));
    else if (this.view.zoom > 1.02) this.show({ ...this.view, x: this.view.x - event.deltaX, y: this.view.y - event.deltaY });
    else return;
    window.clearTimeout(this.wheelTimer);
    this.wheelTimer = window.setTimeout(() => { if (this.action.kind === "idle") this.settleView(); }, 220);
  };
  private wheelTimer = 0;
}
