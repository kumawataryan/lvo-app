export type ColorName = "red" | "orange" | "yellow" | "lime" | "green" | "teal" | "sky" | "blue" | "navy" | "purple" | "lilac" | "pink" | "magenta" | "peach" | "tan" | "brown" | "grey" | "black" | "white";
export type PaletteId = "crayons" | "pastel" | "skin" | "nature" | "ocean" | "sunset" | "neon" | "greys";
export type Swatch = { hex: string; name?: ColorName };

const plain = (list: string): Swatch[] => list.split(" ").map((hex) => ({ hex: `#${hex}` }));

export const PALETTES: { id: PaletteId; swatches: Swatch[] }[] = [
  { id: "crayons", swatches: [
    { name: "red", hex: "#E23D3D" }, { name: "orange", hex: "#F47B20" }, { name: "yellow", hex: "#F9C22E" }, { name: "lime", hex: "#9BD448" }, { name: "green", hex: "#3FA34D" },
    { name: "teal", hex: "#1FA3A6" }, { name: "sky", hex: "#5BC0EB" }, { name: "blue", hex: "#2F66D0" }, { name: "navy", hex: "#1E2F78" }, { name: "purple", hex: "#6A45B8" },
    { name: "lilac", hex: "#B490E8" }, { name: "pink", hex: "#F58BB6" }, { name: "magenta", hex: "#D6338A" }, { name: "peach", hex: "#F9B98F" }, { name: "tan", hex: "#C98B5C" },
    { name: "brown", hex: "#8A5A34" }, { name: "grey", hex: "#8A909B" }, { name: "black", hex: "#1C1C21" }, { name: "white", hex: "#FFFFFF" },
  ] },
  { id: "pastel", swatches: plain("FFB3BA FFCBA4 FFE9A8 E3F5B0 BFEBC7 B5EAE0 BDE3F7 C2CCFA D9C7F5 F3C4E8 F9D5D3 EFE6DA") },
  { id: "skin", swatches: plain("FFE4CF FBD3B0 F2BF97 E3A77A CF8E5F B67748 9A5F37 7C4A2A 5E3622 3F2416") },
  { id: "nature", swatches: plain("5DAE3C 1F7A4A 7E8B45 A8DDB5 8FD3F4 35A7D6 E3CC98 7B5236 5A3D28 9AA0A6 F4C430 E8503A") },
  { id: "ocean", swatches: plain("0B3C5D 1D5F8A 2E86C1 5DADE2 A9DCF5 1ABC9C 76D7C4 F7DC6F FF7F6B F5E1B8") },
  { id: "sunset", swatches: plain("FFE27A FFC247 FF9F3D FF7A45 F0584E D9437A B03A93 7B3FA8 4B3A8F 2A2A6B") },
  { id: "neon", swatches: plain("FF2D6F FF6B1A FFE600 B6FF00 00E676 00E5FF 2979FF 7C4DFF E040FB FF4FD8") },
  { id: "greys", swatches: plain("FFFFFF E6E8EC C9CDD4 A4AAB4 7C838F 565C68 33373F 111114") },
];

/** Red, green and blue, each 0 to 255. */
export const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** `amount` of the way from one color to another. */
export function mix(from: string, to: string, amount: number) {
  const target = channels(to);
  return `#${channels(from).map((value, index) => Math.round(value + (target[index] - value) * amount).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** How light a color looks, 0 to 255. */
export function luminance(hex: string) {
  const [red, green, blue] = channels(hex);
  return red * 0.3 + green * 0.59 + blue * 0.11;
}

/** The same color from light to dark, itself in the middle. */
export const shades = (hex: string) => [mix(hex, "#FFFFFF", 0.62), mix(hex, "#FFFFFF", 0.32), hex.toUpperCase(), mix(hex, "#14141C", 0.3), mix(hex, "#14141C", 0.55)];

/** The color mixer: a hue around the rainbow (0 to 360) and how dark it is (0 to 1). */
export function mixerColor(hue: number, dark: number) {
  const light = 0.9 - dark * 0.75;
  const strength = 0.86 * Math.min(light, 1 - light);
  const channel = (n: number) => { const k = (n + hue / 30) % 12; return Math.round((light - strength * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, "0"); };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}
