import type { BrushKind } from "./brushes";
import type { FillKind } from "./textures";

// What the workshop can draw in 3D: the tools a child colors with, and samples of the fills. These are only the shapes of
// it: the workshop itself (./workshop) brings three.js along, so it is loaded after the page is on the screen.

export type Thing =
  /** A brush standing upright, tip up, that runs off the bottom of the picture. The picture is twice as high as wide. */
  | { thing: "brush"; kind: BrushKind; color: string }
  /** A round sample of a fill. The picture is square, like all that follow. */
  | { thing: "fill"; kind: FillKind; color: string; color2: string; /** How large its texture is: 1 is the texture's own size. */ scale: number }
  | { thing: "bucket"; color: string }
  | { thing: "paintbrush"; color: string }
  | { thing: "eraser" }
  | { thing: "palette"; colors: string[] };

/** What lies on the page and follows the hand. */
export type HeldTool = { tool: "fill" | "brush" | "eraser"; brush: BrushKind; fill: FillKind; color: string; color2: string; scale: number; /** From 0 to 3, like the size slider. */ size: number };

/** Where its tip is, in screen pixels inside the element it lies in, and which way its body points: 0 is straight down, less than 0 leans to the right. */
export type Spot = { x: number; y: number; angle: number; /** Held above the paper, by a mouse that is not pressed. */ lifted?: boolean };

export interface Hand {
  /** To put over the page. It covers its parent, and takes no touches. */
  readonly element: HTMLElement;
  hold(tool: HeldTool): void;
  /** How many screen pixels a page unit covers (a page is 1200 units wide), before zooming. */
  fit(unit: number): void;
  /** Puts the tip exactly there, at once; the body follows a little later, like a real one. `glide` moves it there smoothly. */
  place(spot: Spot, glide?: boolean): void;
  /** Lies waiting, and moves a little now and then as an invitation, until it is placed somewhere. */
  invite(spot: Spot): void;
  /** Goes away softly. */
  leave(): void;
  close(): void;
}

export interface Workshop {
  /** Draws a thing into a canvas, in the size the canvas has on the screen. Pictures are made a few at a time, between frames. Returns a way to call it off. */
  draw(canvas: HTMLCanvasElement, thing: Thing, onDrawn?: () => void): () => void;
  hand(options: { /** The device asks for less movement. */ still: boolean }): Hand;
}
