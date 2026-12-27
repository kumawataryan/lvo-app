import { Brush, type BrushKind } from "@/lib/coloring/brushes";
import { makeCanvas, seeded, type Point } from "@/lib/coloring/canvas";
import { loadWax } from "@/lib/coloring/wax";
import { openWorkshop } from "@/lib/coloring/workshop";

// Takes the pictures on the "Color online" button of a craft's page (components/coloring/button-tools.tsx): the tool's own
// crayons and brush, and a scribble that lies behind them. Saved as webp in public/coloring/button. It needs a browser with
// 3D graphics, so it runs on a page, not in Node.

/** Pixels for each unit of the button's drawing. A unit is a screen pixel on phones. */
const FINE = 3;

type Tool = { kind: BrushKind; color: string; /** How wide the workshop draws it, in units. */ wide: number; /** The part of that picture that is kept: its tip in the middle, a little below the upper edge. */ keep: { left: number; top: number; width: number; height: number } };
const crayon = (color: string): Tool => ({ kind: "crayon", color, wide: 68, keep: { left: 11, top: 5, width: 46, height: 118 } });

export const TOOLS = {
  red: crayon("#E23D3D"),
  sky: crayon("#5BC0EB"),
  pink: crayon("#D6338A"),
  paintbrush: { kind: "paint", color: "#3FA34D", wide: 98, keep: { left: 17, top: 8, width: 64, height: 150 } },
} satisfies Record<string, Tool>;

export function takeTool({ kind, color, wide, keep }: Tool) {
  const workshop = openWorkshop(), whole = document.createElement("canvas"), seen = FINE / window.devicePixelRatio;
  if (!workshop) throw new Error("There are no 3D graphics here.");
  whole.style.cssText = `position:absolute;width:${wide * seen}px;height:${wide * 2 * seen}px`;
  document.body.append(whole);
  return new Promise<HTMLCanvasElement>((done) => workshop.draw(whole, { thing: "brush", kind, color }, () => {
    const { canvas, context } = makeCanvas(keep.width * FINE, keep.height * FINE);
    context.drawImage(whole, -keep.left * FINE, -keep.top * FINE);
    whole.remove();
    done(canvas);
  }));
}

/** To and fro with a white crayon, a little unsteady. The button shows it 150 units wide. */
export async function drawScribble() {
  await loadWax();
  const width = 840, height = 300, rows = 13, lean = 90, edge = 40, random = seeded(3), wobble = () => (random() - 0.5) * 6;
  const step = (width - 2 * edge - lean) / rows, way: Point[] = [];
  for (let row = 0; row <= rows; row++) {
    const left = edge + step * row, up = row % 2 === 0;
    for (let part = 0; part <= 6; part++) {
      const t = part / 6, from = left + (up ? lean : 0), to = left + (up ? 0 : lean) + step / 2;
      way.push({ x: from + (to - from) * t + wobble(), y: (up ? edge + (height - 2 * edge) * t : height - edge - (height - 2 * edge) * t) + wobble() });
    }
  }
  const { canvas, context } = makeCanvas(width, height), brush = new Brush(context, "crayon", "#FFFFFF", 1.4, 1, seeded(7)), sheets = brush.sheets.map(() => makeCanvas(width, height));
  const piece = (from: Point, control: Point, to: Point, last = false) => { brush.follow(from, control, to, 1, last); sheets.forEach((sheet, index) => brush.draw(sheet.context, index)); };
  let last = way[0], middle = last;
  piece(last, last, last);
  for (const point of way.slice(1)) { const next = { x: (last.x + point.x) / 2, y: (last.y + point.y) / 2 }; piece(middle, last, next); [middle, last] = [next, point]; }
  piece(middle, last, last, true);
  sheets.forEach((sheet, index) => { context.globalAlpha = brush.sheets[index].opacity; context.drawImage(sheet.canvas, 0, 0); });
  return canvas;
}
