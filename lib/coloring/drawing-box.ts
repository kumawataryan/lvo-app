import { makeCanvas, type Box } from "./canvas";
import { darknessAt, FAINTEST } from "./lines";

const SCAN_WIDTH = 160;
/** So much of the page is always in view, or a small drawing would become a very large one. */
const LEAST = 0.6;

/** Where the drawing is on its page, in parts of the page's width and height, without the empty paper around it. Browser only. */
export function drawingBox(image: HTMLImageElement): Box {
  const whole = { x0: 0, y0: 0, x1: 1, y1: 1 };
  try {
    const { canvas, context } = makeCanvas(SCAN_WIDTH, (SCAN_WIDTH * image.naturalHeight) / image.naturalWidth), { width, height } = canvas;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    let x0 = width, y0 = height, x1 = 0, y1 = 0;
    for (let y = 0, at = 0; y < height; y++) for (let x = 0; x < width; x++, at += 4) {
      if (darknessAt(data, at) <= FAINTEST) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
    }
    if (x1 <= x0) return whole;
    const across = (x1 - x0) / width, down = (y1 - y0) / height, more = (Math.max(1, LEAST / Math.max(across, down)) - 1) / 2;
    return { x0: x0 / width - across * more, y0: y0 / height - down * more, x1: x1 / width + across * more, y1: y1 / height + down * more };
  } catch {
    return whole;
  }
}
