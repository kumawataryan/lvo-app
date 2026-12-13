"use client";

import { useEffect, useRef } from "react";

import type { Template } from "@/components/craft-app";
import { armPrintDock, closePrintDock, dropPrintCard, getPrintDock, inPrintZone, liftPrintCard, pinPrintDock, wantPrintLayer, type PrintPayload, type PrintVerdict } from "@/lib/print-drag/store";

// The gesture: hold a craft card (touch) or drag it (mouse), carry it to the dock at the bottom, let go.
//
// One set of listeners on the document serves every card, so cards carry no handlers of their own and a long
// feed costs nothing more. They are native listeners on purpose: React's would also hear presses inside a card's
// gallery or menus (portals bubble to the card in React), and a drag there must not pick the card up.
//
// Touch uses touch events, not pointer events: a card has to stay scrollable until the hold is over, and only a
// touchmove that is refused after the hold stops the page from scrolling under the finger.

const HOLD_MS = 350; // Under Android's long-press menu (about 400ms) and the iPhone's own lift (about 500ms).
const PRESS_LOOK_MS = 120;
const TOUCH_SLOP = 8;
const MOUSE_SLOP = 8;
const PIN_TRAVEL = 10;
const ARM_TRAVEL = 48;
const NOT_DRAGGABLE = "button, [role=button], input, textarea, select, [role=dialog], [data-no-print-drag]";

const cards = new WeakMap<Element, PrintPayload>();
const noop = () => undefined;

/** Makes a craft card draggable to print: put the ref and `data-print-card` on the card's outer element. */
export function usePrintCard<T extends HTMLElement>(template: Template, subscribed: boolean) {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const card = ref.current;
    if (!card) return;
    cards.set(card, { template, subscribed });
    // iPhones only let a touchmove added mid-touch be refused when one that can refuse was already there when the
    // touch began. On the card, not the window, so only touches that start on a card wait for the page.
    card.addEventListener("touchmove", noop, { passive: false });
    install();
    wantPrintLayer();
    return () => { cards.delete(card); card.removeEventListener("touchmove", noop); };
  }, [template, subscribed]);
  return ref;
}

// The small picture that follows the finger. The dock renders it (components/print-dock.tsx); it is moved here,
// straight on the element, so a drag never re-renders anything.
let chip: HTMLElement | null = null;
export function setPrintChip(element: HTMLElement | null) { chip = element; }

type Press = {
  card: HTMLElement;
  payload: PrintPayload;
  input: "touch" | "mouse";
  /** Where the touch began: its later events are sent there, even if the element leaves the page. */
  target: EventTarget | null;
  touchId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  lifted: boolean;
  /** Picked up inside the drop zone (a card in the bottom row): it must travel before a release counts as a drop. */
  liftedInZone: boolean;
  travel: number;
  armed: boolean;
  verdict: PrintVerdict;
};

let press: Press | null = null;
let installed = false;
let lastTouch = 0;
/** When a list of cards last scrolled: a finger that lands to stop a moving page is not holding a card. */
let lastScroll = 0;
let lookTimer: number | undefined;
let holdTimer: number | undefined;
let guardTimer: number | undefined;
let chipTimer: number | undefined;
let frame = 0;

const root = () => document.documentElement;
const vibrate = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* Not on iPhones, and refused before a first tap. */ } };

function placeChip() {
  frame = 0;
  if (press && chip) chip.style.transform = `translate3d(${press.x}px, ${press.y}px, 0)`;
}

function hideChip() {
  window.clearTimeout(chipTimer);
  chip?.removeAttribute("data-state");
}

/** The chip plays its way out (shrinking into the dock, or flying home), then goes. */
function sendChip(state: "drop" | "back", ms: number) {
  if (!chip) return;
  chip.dataset.state = state;
  window.clearTimeout(chipTimer);
  chipTimer = window.setTimeout(hideChip, ms);
}

// A drag that ends must not also open the craft: the click that follows a release is swallowed here, before the
// card's link sees it. Clicks on the dock itself are let through.
function guardClick(event: MouseEvent) {
  if (event.target instanceof Element && event.target.closest("[data-print-ui]")) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  dropGuard();
}
function dropGuard() {
  window.clearTimeout(guardTimer);
  window.removeEventListener("mouseup", expireGuard, true);
  window.removeEventListener("click", guardClick, true);
}
/** The click that follows a release comes at once; after a moment the guard is no longer needed. */
function expireGuard() {
  window.removeEventListener("mouseup", expireGuard, true);
  window.clearTimeout(guardTimer);
  guardTimer = window.setTimeout(dropGuard, 400);
}

const preventMenu = (event: Event) => event.preventDefault();

/** Ends the press and leaves nothing behind: every way out goes through here, and every new press starts with it. */
function finish(stillDown = false) {
  window.clearTimeout(lookTimer);
  window.clearTimeout(holdTimer);
  if (frame) { window.cancelAnimationFrame(frame); frame = 0; }
  const ended = press;
  press = null;
  root().removeAttribute("data-print-drag");
  document.removeEventListener("scroll", onScroll, true);
  document.removeEventListener("contextmenu", preventMenu, true);
  window.removeEventListener("mousemove", onMouseMove, true);
  window.removeEventListener("mouseup", onMouseUp, true);
  if (!ended) return;
  ended.card.removeAttribute("data-print-lift");
  ended.target?.removeEventListener("touchmove", onTouchMove as EventListener);
  ended.target?.removeEventListener("touchend", onTouchEnd as EventListener);
  ended.target?.removeEventListener("touchcancel", cancel);
  if (!ended.lifted) return;
  // A drag that was stopped with the finger or button still down (Escape, the window losing focus): the release,
  // and the click it may bring, are still to come. The guard waits for them; the next press puts it away.
  if (!stillDown) expireGuard();
  else if (ended.input === "mouse") window.addEventListener("mouseup", expireGuard, true);
}

/** Stops a drag without doing anything: the card is simply back where it was. */
function cancel() {
  if (!press) return;
  if (press.lifted) { closePrintDock(); hideChip(); }
  finish(true);
}

function lift() {
  const current = press;
  // Without the dock on the page there would be nowhere to drop the card.
  if (!current || !chip || !current.card.isConnected) { finish(); return; }
  current.lifted = true;
  current.liftedInZone = inPrintZone(current.x, current.y);
  current.verdict = liftPrintCard(current.payload, current.input);
  current.card.dataset.printLift = "held";
  root().dataset.printDrag = current.input;
  dropGuard();
  window.addEventListener("click", guardClick, true);
  window.getSelection()?.removeAllRanges();
  if (current.input === "touch") vibrate(12);
  // The mouse press left the focus on the card's link, which would keep its hover buttons showing.
  else if (document.activeElement instanceof HTMLElement && current.card.contains(document.activeElement)) document.activeElement.blur();

  // The still picture, never the playing video: the one the card already shows (it is loaded, so the chip is not
  // empty while a file arrives), or else the craft's own.
  const { template } = current.payload;
  const picture = chip.querySelector("img");
  if (picture) {
    const shown = Array.from(current.card.querySelectorAll("img")).find((image) => image.complete && image.naturalWidth > 0)?.currentSrc;
    const source = shown || template.thumbnailUrl || template.galleryImages[0] || "";
    if (source) picture.src = source;
    else picture.removeAttribute("src");
  }
  window.clearTimeout(chipTimer);
  chip.dataset.input = current.input;
  chip.style.transform = `translate3d(${current.x}px, ${current.y}px, 0)`;
  chip.dataset.state = "on";
}

function moveTo(x: number, y: number) {
  const current = press;
  if (!current) return;
  current.x = x;
  current.y = y;
  current.travel = Math.max(current.travel, Math.hypot(x - current.startX, y - current.startY));
  if (!current.lifted) return;
  const armed = current.verdict !== "cannot" && inPrintZone(x, y, current.armed) && (!current.liftedInZone || current.travel >= ARM_TRAVEL);
  if (armed !== current.armed) {
    current.armed = armed;
    armPrintDock(armed);
    if (chip) chip.dataset.state = armed ? "armed" : "on";
    if (armed && current.input === "touch") vibrate(8);
  }
  if (!frame) frame = window.requestAnimationFrame(placeChip);
}

function release() {
  const current = press;
  if (!current) return;
  if (!current.lifted) { finish(); return; }
  if (current.armed) {
    // Into the feed slot on top of the dock, which is drawn as a printer.
    const slot = document.querySelector(".print-dock")?.getBoundingClientRect();
    if (chip && slot && slot.width) {
      // The chip's picture sits beside a mouse pointer and above a finger: the same offsets, undone.
      const [dx, dy] = current.input === "touch" ? [0, 76] : [-62, -78];
      chip.style.transform = `translate3d(${slot.left + slot.width / 2 + dx}px, ${slot.top - 10 + dy}px, 0)`;
    }
    sendChip("drop", 280);
    dropPrintCard();
  } else if (current.input === "touch" && current.travel < PIN_TRAVEL) {
    // Held and let go: the dock stays as a Print button, for anyone who would rather tap than drag.
    hideChip();
    pinPrintDock();
  } else {
    // Back to its card, if the card is still there.
    const home = current.card.isConnected ? current.card.getBoundingClientRect() : null;
    if (chip && home && home.width) {
      chip.style.transform = `translate3d(${home.left + home.width / 2}px, ${home.top + home.height / 2}px, 0)`;
      sendChip("back", 220);
    } else hideChip();
    closePrintDock();
  }
  finish();
}

function begin(card: HTMLElement, payload: PrintPayload, input: "touch" | "mouse", x: number, y: number, target: EventTarget | null, touchId: number) {
  finish();
  hideChip();
  press = { card, payload, input, target, touchId, startX: x, startY: y, x, y, lifted: false, liftedInZone: false, travel: 0, armed: false, verdict: "print" };
  document.addEventListener("contextmenu", preventMenu, true);
}

/** The card a press landed on, unless it landed on one of the card's own buttons or inside a popup. */
function cardAt(target: EventTarget | null) {
  if (!(target instanceof Element) || target.closest(NOT_DRAGGABLE)) return null;
  const card = target.closest<HTMLElement>("[data-print-card]");
  const payload = card ? cards.get(card) : undefined;
  return card && payload ? { card, payload } : null;
}

/** A press anywhere but on the dock puts a dock that was left as a button away. */
function leavePinnedDock(target: EventTarget | null) {
  const dock = getPrintDock();
  if (dock?.open && dock.pinned && !(target instanceof Element && target.closest("[data-print-ui]"))) closePrintDock();
}

// --- Touch -----------------------------------------------------------------------------------------------------

function onTouchStart(event: TouchEvent) {
  lastTouch = Date.now();
  leavePinnedDock(event.target);
  // A second finger (a pinch) ends whatever the first one was doing.
  if (press) { cancel(); return; }
  // A new touch: whatever the last drag left waiting has ended.
  dropGuard();
  if (event.touches.length !== 1 || Date.now() - lastScroll < 150) return;
  const found = cardAt(event.target);
  if (!found) return;
  const touch = event.touches[0];
  begin(found.card, found.payload, "touch", touch.clientX, touch.clientY, event.target, touch.identifier);
  event.target?.addEventListener("touchmove", onTouchMove as EventListener, { passive: false });
  event.target?.addEventListener("touchend", onTouchEnd as EventListener);
  event.target?.addEventListener("touchcancel", cancel);
  document.addEventListener("scroll", onScroll, true);
  lookTimer = window.setTimeout(() => { if (press && !press.lifted) press.card.dataset.printLift = "press"; }, PRESS_LOOK_MS);
  holdTimer = window.setTimeout(lift, HOLD_MS);
}

function onTouchMove(event: TouchEvent) {
  const current = press;
  if (!current) return;
  const touch = Array.from(event.touches).find((item) => item.identifier === current.touchId);
  if (!touch || event.touches.length > 1) { cancel(); return; }
  if (!current.lifted) {
    // Before the hold is over nothing is refused: a finger that moves is scrolling, and the page scrolls.
    if (Math.hypot(touch.clientX - current.startX, touch.clientY - current.startY) > TOUCH_SLOP) finish();
    return;
  }
  // The browser has already taken this touch for a scroll: the drag is lost.
  if (!event.cancelable) { cancel(); return; }
  event.preventDefault();
  moveTo(touch.clientX, touch.clientY);
}

function onTouchEnd(event: TouchEvent) {
  const current = press;
  if (!current) return;
  if (!current.lifted) { finish(); return; }
  // Refused, so the touch does not become a tap on the card's link.
  if (event.cancelable) event.preventDefault();
  const touch = Array.from(event.changedTouches).find((item) => item.identifier === current.touchId);
  if (touch) moveTo(touch.clientX, touch.clientY);
  release();
}

/** The page scrolled under a finger that had not yet held long enough: it was a scroll, not a hold. */
function onScroll() {
  if (press && !press.lifted) finish();
}

// --- Mouse -----------------------------------------------------------------------------------------------------

function onMouseDown(event: MouseEvent) {
  // Phones send a made-up mouse press after every touch.
  if (Date.now() - lastTouch < 800) return;
  leavePinnedDock(event.target);
  if (press) cancel();
  dropGuard();
  // Only a plain left press: Ctrl/Cmd-click (new tab) and the other buttons keep their meaning.
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const found = cardAt(event.target);
  if (!found) return;
  begin(found.card, found.payload, "mouse", event.clientX, event.clientY, null, -1);
  window.addEventListener("mousemove", onMouseMove, true);
  window.addEventListener("mouseup", onMouseUp, true);
}

function onMouseMove(event: MouseEvent) {
  const current = press;
  if (!current || current.input !== "mouse") return;
  // The button was let go somewhere this page could not see.
  if (event.buttons === 0) { cancel(); return; }
  if (!current.lifted) {
    if (Math.hypot(event.clientX - current.startX, event.clientY - current.startY) < MOUSE_SLOP) return;
    current.x = event.clientX;
    current.y = event.clientY;
    lift();
    if (!press) return;
  }
  // No text gets selected on the way to the dock.
  event.preventDefault();
  moveTo(event.clientX, event.clientY);
}

function onMouseUp(event: MouseEvent) {
  if (!press || press.input !== "mouse") return;
  if (press.lifted) moveTo(event.clientX, event.clientY);
  release();
}

// --- Always on -------------------------------------------------------------------------------------------------

function install() {
  if (installed) return;
  installed = true;
  document.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
  document.addEventListener("mousedown", onMouseDown, true);
  // The browser's own drag of a card's link or picture (its ghost image) would take the mouse away.
  document.addEventListener("dragstart", (event) => {
    if (event.target instanceof Element && event.target.closest("[data-print-card]")) event.preventDefault();
  }, true);
  document.addEventListener("scroll", (event) => {
    leavePinnedDock(null);
    // Only lists of cards count: something else moving by itself (a carousel) must not stop cards being held.
    const moved = event.target;
    if (moved === document || (moved instanceof Element && moved.querySelector("[data-print-card]"))) lastScroll = Date.now();
  }, { capture: true, passive: true });
  window.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    cancel();
    leavePinnedDock(null);
  });
  window.addEventListener("blur", cancel);
  // Phones resize the window whenever their toolbars slide in or out: a touch drag carries on, the drop zone is
  // read from the window as it is.
  window.addEventListener("resize", () => { if (press?.input !== "touch") cancel(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancel(); });
}
