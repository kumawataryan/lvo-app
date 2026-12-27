import type { ReactNode } from "react";

/** Each is a picture in /public/coloring/icons, taken of the 3D models in scripts/coloring-icons. */
export type IconName =
  | "back" | "settings" | "undo" | "redo" | "camera" | "whole" | "show" | "hide" | "nobrush" | "inside" | "freehand" | "again"
  | "sound" | "mute" | "close" | "save" | "share" | "print" | "erase" | "arrow" | "mix";

/** One of the tool's icons. The button around it says what it does. */
export const Icon = ({ name, size = 40 }: { name: IconName; size?: number }) => (
  // eslint-disable-next-line @next/next/no-img-element -- small, and already in the size and format it needs
  <img src={`/coloring/icons/${name}.webp`} alt="" width={size} height={size} draggable={false} className="coloring-icon" />
);

// --- Stand-ins for the tools, until they are drawn in 3D (./thing-picture.tsx) --------------------------------------------

type FlatProps = { size?: number; /** How thick the lines are, on a grid of 32. */ stroke?: number };
function Flat({ size, stroke, children }: Required<FlatProps> & { children: ReactNode }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{children}</svg>;
}

/** The bucket, with the color in it and a drop beside it. */
export const FillIcon = ({ size = 32, stroke = 2.3, color }: FlatProps & { color: string }) => (
  <Flat size={size} stroke={stroke}>
    <path d="M6 17H26L17 26Q15 28 13 26L6 19Q5 18 6 17Z" fill={color} stroke="none" />
    <path d="M16 6L27 17L17 26.5Q15 28 13 26.5L6 19.5Q4.5 18 6 16.5Z" />
    <path d="M16 6L12 2.5" />
    <path d="M28.5 21Q31 25 28.5 26.5Q26 25 28.5 21Z" fill={color} />
  </Flat>
);
export const BrushIcon = ({ size = 32, stroke = 2.3, color }: FlatProps & { color: string }) => (
  <Flat size={size} stroke={stroke}>
    <path d="M14 16L25 4.5Q27 3 28.5 4.5Q29.5 6 28 8L18 20" />
    <path d="M13 16Q18 17 18.5 21Q18 28 10 28Q6 28 3.5 26Q7 25 7.5 21Q8 16 13 16Z" fill={color} />
  </Flat>
);
export const EraserIcon = ({ size = 32, stroke = 2.3 }: FlatProps) => <Flat size={size} stroke={stroke}><path d="M18 5L28 15L17 26H10L4 20Z" /><path d="M11 12L21 22M8 28.5H27" /></Flat>;

/** A painter's palette with the first four colors of the one in use. */
export const PaletteIcon = ({ size = 34, colors }: { size?: number; colors: string[] }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32" className="shrink-0">
    <path d="M16 3.5C8.5 3.5 2.5 8.9 2.5 15.9C2.5 22.8 8.3 28.5 15.5 28.5C17.5 28.5 18.8 27.2 18.8 25.5C18.8 24.7 18.5 24 18 23.4C17.5 22.8 17.2 22.2 17.2 21.5C17.2 19.9 18.5 18.7 20.1 18.7H23.5C26.8 18.7 29.5 16 29.5 12.7C29.5 7.4 23.5 3.5 16 3.5Z" fill="#FFFFFF" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
    {[[8.9, 16.3], [12.1, 10.3], [18.5, 8.7], [24, 12.5]].map(([x, y], index) => <circle key={x} cx={x} cy={y} r="2.7" fill={colors[index] ?? "#E4E6EA"} />)}
  </svg>
);
