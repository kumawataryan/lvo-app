// A page to color where every part that can be filled has a soft color of its own. The admin's form shows it when the pages
// are picked (lib/templates/make-coloring.ts), and the craft's page in its grid (lib/templates/coloring-colors.ts).

const softColor = (id: number) => {
  const hue = (id * 137.508) % 360, channel = (shift: number) => { const k = (shift + hue / 30) % 12; return Math.round(255 * (0.8 - 0.17 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return [channel(0), channel(8), channel(4)];
};

/** The colors alone, as RGBA pixels of a picture `across` by `down`. `ids` are the parts of the page (findPageShapes). The paper around the drawing stays white. */
export function colorParts(ids: Uint16Array, width: number, height: number, across: number, down: number) {
  const pixels = new Uint8ClampedArray(across * down * 4), paper = ids[3 * width + 3];
  for (let y = 0, at = 0; y < down; y++) for (let x = 0; x < across; x++, at += 4) {
    const id = ids[Math.floor(((y + 0.5) * height) / down) * width + Math.floor(((x + 0.5) * width) / across)];
    const [red, green, blue] = !id || id === paper ? [255, 255, 255] : softColor(id);
    pixels.set([red, green, blue, 255], at);
  }
  return pixels;
}
