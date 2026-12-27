import { once } from "../canvas";
import type { Workshop } from "../things";
import { Easel } from "./easel";
import { HeldHand } from "./hand";

// The workshop draws the tools and the fills in 3D. It brings three.js along, so it is only loaded after the page is on
// the screen; until then, and on devices without 3D graphics, the page shows flat pictures.

/** Null on a device that cannot draw in 3D. After the first time it is always the same one. */
export const openWorkshop = once((): Workshop | null => {
  try {
    const easel = new Easel();
    return { draw: (canvas, thing, onDrawn) => easel.draw(canvas, thing, onDrawn), hand: ({ still }) => new HeldHand(still) };
  } catch {
    return null;
  }
});
