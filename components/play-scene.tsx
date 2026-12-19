"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ACTS, CLASS, FLOORS, HOME, LITTLE, P, SPOTS, STAGE, STUDIO, o, type Act, type Face, type Pt } from "./scene/map";
import { startScene } from "./scene/director";

const INK = "#2b2540";
const SHADOW = "#8a7be0";
/** Shaded sides lean lilac, never grey. */
const SHADE = "#7d6be6";

function mix(a: string, b: string, t: number) {
  const parse = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [from, to] = [parse(a), parse(b)];
  return `#${from.map((value, i) => Math.round(value + (to[i] - value) * t).toString(16).padStart(2, "0")).join("")}`;
}
const lighter = (c: string, t = 0.4) => mix(c, "#ffffff", t);
const darker = (c: string, t = 0.2) => mix(c, "#000000", t);

const pts = (list: Pt[]) => list.map((point) => `${point[0].toFixed(1)},${point[1].toFixed(1)}`).join(" ");

type Box = { x: number; y: number; z: number; w: number; d: number; h: number; c: string; ghost?: boolean };
type Item = { box: Box } | { node: ReactNode; b?: Pt[] };
const B = (x: number, y: number, z: number, w: number, d: number, h: number, c: string): Item => ({ box: { x, y, z, w, d, h, c } });

function Cuboid({ b }: { b: Box }) {
  const { x, y, z, w, d, h, c } = b;
  const top = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)];
  const left = [P(x, y + d, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x, y + d, z)];
  const right = [P(x + w, y, z + h), P(x + w, y + d, z + h), P(x + w, y + d, z), P(x + w, y, z)];
  if (b.ghost) return null;
  const lc = c, rc = mix(c, SHADE, 0.17), tc = lighter(c, 0.42);
  return (
    <g strokeLinejoin="round" strokeWidth={1.2}>
      <polygon points={pts(left)} fill={lc} stroke={lc} />
      <polygon points={pts(right)} fill={rc} stroke={rc} />
      <polygon points={pts(top)} fill={tc} stroke={tc} />
    </g>
  );
}

/** Flat shapes painted onto a box: `face` on the front-left side (y fixed), `flat` on top. */
const face = (y: number, x: number, z: number, w: number, h: number, c: string): Item => ({ node: <polygon points={pts([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y, z), P(x, y, z)])} fill={c} /> });
const flat = (x: number, y: number, z: number, w: number, d: number, c: string): Item => ({ node: <polygon points={pts([P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)])} fill={c} /> });

/** An upright cylinder (table leg, pot, cup) or, with a small height, a round table top, cushion or rug. */
function cylinder(cx: number, cy: number, z: number, r: number, h: number, c: string): Item {
  const rx = r * 1.2247, ry = r * 0.7071;
  const [tx, ty] = P(cx, cy, z + h), [, by] = P(cx, cy, z);
  return {
    b: [[tx - rx, ty - ry], [tx + rx, by + ry]],
    node: (
      <g>
        <path d={`M${tx - rx} ${ty}L${tx - rx} ${by}A${rx} ${ry} 0 0 0 ${tx + rx} ${by}L${tx + rx} ${ty}Z`} fill={c} />
        <path d={`M${tx} ${ty + ry}L${tx} ${by + ry}A${rx} ${ry} 0 0 0 ${tx + rx} ${by}L${tx + rx} ${ty}A${rx} ${ry} 0 0 1 ${tx} ${ty + ry}Z`} fill={mix(c, SHADE, 0.15)} />
        <ellipse cx={tx} cy={ty} rx={rx} ry={ry} fill={lighter(c, 0.42)} />
      </g>
    ),
  };
}

/** An invisible footprint, so round props still get a floor shadow and a sensible stacking order. */
const pad = (r: number): Item => ({ box: { x: -r, y: -r, z: 0, w: r * 2, d: r * 2, h: 0.1, c: "#ffffff", ghost: true } });

function plant(cx: number, cy: number, z = 0): Item[] {
  const [tx, ty] = P(cx, cy, z + 8);
  const leaves = [[-62, "#3fbf7f"], [-28, "#57d08f"], [0, "#35b274"], [30, "#57d08f"], [62, "#3fbf7f"]] as const;
  return [cylinder(cx, cy, z, 5, 8, "#e58d5c"), {
    b: [[tx - 14, ty - 22], [tx + 14, ty]],
    node: <g>{leaves.map(([angle, c]) => <ellipse key={angle} cx={tx} cy={ty - 10} rx={3.4} ry={11} fill={c} transform={`rotate(${angle} ${tx} ${ty})`} />)}</g>,
  }];
}

const BRIGHT = ["#ff5f6d", "#2f8fff", "#ffc21a", "#19c7a0", "#9a6cf0", "#ff8a1f", "#ff5fa2", "#58c8ff"];

const TOP = "#fff4dc";
const LEG = "#f0c98f";


/** A printable on a surface: an outline that fills with colour as someone works on it. */
function sheet(id: string, x: number, y: number, z: number, c: string, fill: number): Item {
  const [cx, cy] = P(x + 7, y + 5.5, z + 0.2);
  return {
    node: (
      <g data-sheet={id}>
        <polygon points={pts([P(x, y, z), P(x + 14, y, z), P(x + 14, y + 11, z), P(x, y + 11, z)])} fill="#ffffff" stroke="#ffd3e2" strokeWidth={0.7} strokeLinejoin="round" />
        <ellipse cx={cx} cy={cy} rx={4.6} ry={2.7} fill="none" stroke={c} strokeWidth={0.9} strokeDasharray="1.6 1.2" />
        <ellipse data-fill cx={cx} cy={cy} rx={4.6} ry={2.7} fill={c} opacity={fill} />
      </g>
    ),
  };
}

/** A soft floor tile that marks out one area. */
const floor = (w: number, d: number, c: string): Item[] => [B(0, 0, -4, w, d, 4, c), flat(5, 5, 0.05, w - 10, d - 10, lighter(c, 0.45))];

/** A kid's desk with a template on it and that kid's own supplies. */
function desk(id: string, accent: string, fill: number, extra: Item[]): Item[] {
  return [
    B(2, 2, 0, 2, 2, 15, LEG), B(36, 2, 0, 2, 2, 15, LEG), B(2, 22, 0, 2, 2, 15, LEG), B(36, 22, 0, 2, 2, 15, LEG),
    B(0, 0, 15, 40, 26, 2.4, TOP), sheet(id, 19, 9, 17.5, accent, fill), ...extra,
  ];
}

/** A printer on its stand. The sheet slides out of the front when someone prints. */
function printer(id: string): Item[] {
  return [
    B(2, 2, 0, 2, 2, 14, LEG), B(38, 2, 0, 2, 2, 14, LEG), B(2, 24, 0, 2, 2, 14, LEG), B(38, 24, 0, 2, 2, 14, LEG), B(0, 0, 14, 42, 28, 2.4, TOP),
    { node: <g data-paper={id}><polygon points={pts([P(9, 14, 22), P(31, 14, 22), P(31, 30, 22), P(9, 30, 22)])} fill="#ffffff" stroke="#ffd3e2" strokeWidth={0.8} /><ellipse cx={P(20, 25, 22)[0]} cy={P(20, 25, 22)[1]} rx={4.6} ry={2.7} fill="none" stroke="#ff5f8f" strokeWidth={0.9} strokeDasharray="1.6 1.2" /></g> },
    B(4, 3, 16.4, 34, 20, 11, "#ffffff"), B(4, 3, 27.4, 34, 20, 3.5, "#bfe0ff"), face(23, 8, 19.5, 26, 2.6, "#7fb8ff"), face(23, 9, 24.4, 4, 1.8, "#19c7a0"), face(23, 15, 24.4, 4, 1.8, "#ffc21a"), face(23, 21, 24.4, 4, 1.8, "#ff5f8f"),
    flat(10, 6, 31, 22, 12, "#ffffff"),
  ];
}

type Nudge = "char" | "printer" | "prop" | "none";

/** Draws a prop in isometric view with a soft shadow. `at` is where its floor origin sits on the stage. */
function IsoProp({ at, items, kind = "prop", shadow = true, z }: { at: Pt; items: Item[]; kind?: Nudge; shadow?: boolean; z?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const boxes = items.flatMap((item) => ("box" in item ? [item.box] : []));
  const corners = boxes.flatMap((b) => [P(b.x, b.y, b.z + b.h), P(b.x + b.w, b.y, b.z + b.h), P(b.x + b.w, b.y + b.d, b.z + b.h), P(b.x, b.y + b.d, b.z + b.h), P(b.x, b.y + b.d, b.z), P(b.x + b.w, b.y + b.d, b.z), P(b.x + b.w, b.y, b.z), P(b.x, b.y, b.z)]);
  const all = [...corners, ...items.flatMap((item) => ("node" in item && item.b ? item.b : []))];
  const x0 = Math.min(...boxes.map((b) => b.x)), x1 = Math.max(...boxes.map((b) => b.x + b.w));
  const y0 = Math.min(...boxes.map((b) => b.y)), y1 = Math.max(...boxes.map((b) => b.y + b.d));
  const tall = Math.max(...all.map((p) => -p[1]), 0);
  const k = Math.min(50, tall) * 0.45;
  const cast: Pt[] = [P(x0, y1), P(x1, y1), P(x1 + k, y1 - 0.6 * k), P(x1 + k, y0 - 0.6 * k), P(x0 + k, y0 - 0.6 * k), P(x0, y0)];
  const margin = 14;
  const every = [...all, ...(shadow ? cast : [])];
  const minX = Math.min(...every.map((p) => p[0])) - margin, maxX = Math.max(...every.map((p) => p[0])) + margin;
  const minY = Math.min(...every.map((p) => p[1])) - margin, maxY = Math.max(...every.map((p) => p[1])) + margin;
  return (
    <div data-nudge={kind === "none" ? undefined : kind} className="pointer-events-none absolute touch-none select-none" style={{ left: at[0] + minX, top: at[1] + minY, width: maxX - minX, height: maxY - minY, zIndex: z ?? Math.round(at[1] + (y0 + y1 + x0 + x1) * 0.25) }}>
      <svg viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} width={maxX - minX} height={maxY - minY} className="pointer-events-none block overflow-visible">
        <defs><filter id={`blur${uid}`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3" /></filter></defs>
        {shadow ? <polygon points={pts(cast)} fill={SHADOW} opacity=".14" filter={`url(#blur${uid})`} /> : null}
        {/* Only the painted shapes take the pointer, so a prop's empty corners never steal a tap meant for a character. */}
        <g style={{ pointerEvents: kind === "none" ? "none" : "auto" }}>{items.map((item, i) => ("box" in item ? <Cuboid key={i} b={item.box} /> : <g key={i}>{item.node}</g>))}</g>
      </svg>
    </div>
  );
}

type Hat = "party" | "cap" | "beanie" | "bun" | "propeller" | "headphones" | "bow" | "none";
type Tool = "crayon" | "scissors" | "glue" | "brush" | "none";

function ToolInHand({ tool, colour }: { tool: Tool; colour: string }) {
  if (tool === "crayon") return <g><rect x={-1.5} y={9} width={3} height={8} rx={1} fill={colour} /><path d="M-1.5 17L0 20L1.5 17Z" fill={darker(colour, 0.2)} /></g>;
  if (tool === "scissors") return <g><path d="M0 11L-3.4 19M0 11L3.4 19" stroke="#8fd2ff" strokeWidth={1.5} strokeLinecap="round" /><circle cx={-1.8} cy={10} r={1.9} fill="none" stroke={colour} strokeWidth={1.3} /><circle cx={1.8} cy={10} r={1.9} fill="none" stroke={colour} strokeWidth={1.3} /></g>;
  if (tool === "glue") return <g><rect x={-2.4} y={10} width={4.8} height={8} rx={1.6} fill="#ffffff" stroke="#ffd3e2" strokeWidth={0.6} /><rect x={-2.4} y={12.6} width={4.8} height={3} fill={colour} /><path d="M-1.4 18H1.4L0.6 21H-0.6Z" fill="#ff9a3d" /></g>;
  if (tool === "brush") return <g><rect x={-0.9} y={8} width={1.8} height={10} rx={0.9} fill="#e9b872" /><path d="M-1.8 17.5H1.8L1.2 22Q0 23.4 -1.2 22Z" fill={colour} /></g>;
  return null;
}

type BuddyProps = {
  id: string; at: Pt; colour: string; size?: number; hat?: Hat; face?: Face; sit?: boolean; act?: Act; tool?: Tool;
  /** The colour of this character's crayon, and of the craft it makes. */
  asleep?: boolean; item?: string; carry?: "tool" | "sheet" | "craft" | "sheets" | "tablet" | "book" | "none"; glasses?: boolean; lanyard?: boolean; tag?: string; n?: number;
};

/**
 * A pear-shaped little character. What it shows here is its resting pose; the director re-poses it through data
 * attributes and CSS variables (see the "Login scene" block in globals.css), so it can walk, sit, carry and turn.
 */
function Buddy({ id, at, colour, size = 1, hat = "none", face: facing = "l", sit = false, act = "idle", tool = "none", item = "#ffc21a", carry, glasses = false, lanyard = false, asleep = false, tag, n = 0 }: BuddyProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const dark = darker(colour, 0.2);
  const hatColour = ["#b48cff", "#ff5f6d", "#2f8fff", "#ffc21a", "#19c7a0"][n % 5];
  const moves = ACTS[act];
  const delay = `${-(n % 9) * 0.37}s`;
  const w = 44 * size, h = 62 * size;
  const vars = { ["--a0"]: `${moves.near[0]}deg`, ["--a1"]: `${moves.near[1]}deg`, ["--b0"]: `${moves.far[0]}deg`, ["--b1"]: `${moves.far[1]}deg`, ["--at"]: `${moves.near[2]}s`, ["--ps-d"]: delay } as CSSProperties;
  return (
    <div
      data-actor={id} data-nudge="char" data-x={at[0]} data-y={at[1]} data-size={size} data-sit={sit ? "1" : "0"} data-face={facing} data-act={act} data-carry={carry ?? (tool === "none" ? "none" : "tool")}
      className="ps-actor absolute touch-none select-none" style={{ left: at[0] - 16 * size, top: at[1] - 60 * size, width: w, height: h, zIndex: Math.round(at[1]) + 2, ...vars }}
    >
      <div>
        <div className="ps-bob">
          <svg viewBox="0 -12 44 62" width={w} height={h} className="kav-anim pointer-events-none block overflow-visible">
            <defs>
              <linearGradient id={`g${uid}`} x1="0" y1="0" x2="1" y2="0.25"><stop offset="0" stopColor={lighter(colour, 0.16)} /><stop offset="0.55" stopColor={colour} /><stop offset="1" stopColor={dark} /></linearGradient>
              <filter id={`s${uid}`} x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="1.6" /></filter>
            </defs>
            <ellipse cx={25} cy={47} rx={14} ry={3.4} fill={SHADOW} opacity=".2" filter={`url(#s${uid})`} transform="rotate(-7 25 47)" />
            <g className="ps-flip">
              <g className="ps-body">
                <g className="ps-legs" fill={dark}><rect className="ps-leg-a" x={9.6} y={38} width={4.8} height={9.4} rx={2.4} /><rect className="ps-leg-b" x={17.6} y={38} width={4.8} height={9.4} rx={2.4} /></g>
                <g transform="translate(25.4 22)"><g className="ps-arm ps-far"><rect x={-2.3} y={-2} width={4.6} height={13} rx={2.3} fill={dark} /></g></g>
                <path d="M16 4C21.5 4 24 9 24.6 15C25.2 21 28.5 25 28.5 31.5C28.5 38 23 41 16 41C9 41 3.5 38 3.5 31.5C3.5 25 6.8 21 7.4 15C8 9 10.5 4 16 4Z" fill={`url(#g${uid})`} />
                {lanyard ? <path d="M8.2 19Q16 24.5 23.8 19" fill="none" stroke="#ffd84d" strokeWidth={1.5} strokeDasharray="1.6 1.4" strokeLinecap="round" /> : null}
                <g className="ps-face">
                  {asleep
                    ? <path d="M10.2 13.3Q11.4 14.5 12.6 13.5M15.4 14Q16.6 15.2 17.8 14.2" fill="none" stroke={INK} strokeWidth={0.9} strokeLinecap="round" />
                    : <g className="kav-blink" fill={INK}><circle cx={11.4} cy={13.4} r={1.05} /><circle cx={16.6} cy={14.1} r={1.05} /></g>}
                  <path d="M12.6 17Q14 18.2 15.6 17.4" fill="none" stroke={INK} strokeWidth={0.9} strokeLinecap="round" />
                  {glasses ? <g fill="none" stroke={INK} strokeWidth={0.8}><circle cx={11.4} cy={13.4} r={2.3} /><circle cx={16.8} cy={14.1} r={2.3} /></g> : null}
                </g>
                <g className="ps-reach"><g transform="translate(6.6 22)">
                  <g className="ps-arm">
                    <rect x={-2.3} y={-2} width={4.6} height={13} rx={2.3} fill={lighter(colour, 0.06)} />
                    <g data-hold="tool"><ToolInHand tool={tool} colour={item} /></g>
                    <g data-hold="sheet"><rect x={-5.5} y={8} width={11} height={12.5} rx={1} fill="#ffffff" stroke="#ffd3e2" strokeWidth={0.6} /><circle cx={0} cy={14.2} r={3} fill="none" stroke={item} strokeWidth={0.9} strokeDasharray="1.6 1.2" /></g>
                    <g data-hold="craft"><rect x={-5.5} y={8} width={11} height={12.5} rx={1} fill="#ffffff" stroke="#ffd3e2" strokeWidth={0.6} /><circle cx={0} cy={14.2} r={3.4} fill={item} /><circle cx={-1.1} cy={13.2} r={0.9} fill="#ffffff" opacity=".8" /></g>
                    <g data-hold="sheets"><rect x={-6.6} y={9.4} width={11} height={12.5} rx={1} fill="#ffe9f1" /><rect x={-5.6} y={8.6} width={11} height={12.5} rx={1} fill="#fff3c4" /><rect x={-4.6} y={7.8} width={11} height={12.5} rx={1} fill="#ffffff" stroke="#ffd3e2" strokeWidth={0.6} /><circle cx={0.9} cy={14} r={3} fill="none" stroke="#ff5f8f" strokeWidth={0.9} strokeDasharray="1.6 1.2" /></g>
                    <g data-hold="tablet"><rect x={-5.5} y={9} width={11} height={8} rx={1.6} fill="#5b8cff" /><rect x={-4.3} y={10.1} width={8.6} height={5.8} rx={0.7} fill="#cfe6ff" /><path d="M-1 11.5L2 13L-1 14.5Z" fill="#ffffff" /></g>
                    <g data-hold="book"><rect x={-5} y={9} width={10} height={8} rx={1} fill={item} /><rect x={-4} y={10} width={8} height={6} fill="#ffffff" /><path d="M0 10V16" stroke={item} strokeWidth={0.8} /></g>
                  </g>
                </g></g>
                {hat === "party" ? <g><path d="M10.6 7.6L16 -8L21.4 7.6Q16 9.6 10.6 7.6Z" fill={hatColour} /><path d="M12.6 2L19.2 0M14.2 -3L17.6 -4" stroke="#fff" strokeWidth={1.3} opacity=".75" /><circle cx={16} cy={-8.4} r={2} fill="#ff9a3d" /></g> : null}
                {hat === "cap" ? <g><path d="M8.8 9Q8.8 0.6 16 0.6Q23.2 0.6 23.2 9Q16 11 8.8 9Z" fill={hatColour} /><ellipse cx={9.4} cy={9.8} rx={6} ry={2.2} fill={darker(hatColour, 0.18)} /></g> : null}
                {hat === "beanie" ? <g><path d="M8.8 9Q8.8 0.6 16 0.6Q23.2 0.6 23.2 9Q16 11 8.8 9Z" fill={hatColour} /><path d="M9 7.4Q16 9.6 23 7.4" fill="none" stroke="#ffffff" strokeWidth={1.6} opacity=".7" /><circle cx={16} cy={0.4} r={2} fill="#ffffff" /></g> : null}
                {hat === "bun" ? <g fill="#ffd23d"><circle cx={16} cy={1.6} r={4.4} /><path d="M9.4 9.4Q9.4 3 16 3Q22.6 3 22.6 9.4Q16 8 9.4 9.4Z" /></g> : null}
                {hat === "propeller" ? <g><path d="M8.8 9Q8.8 0.6 16 0.6Q23.2 0.6 23.2 9Q16 11 8.8 9Z" fill="#ff5f6d" /><path d="M16 0.6Q19.6 0.6 21.6 3.4L16 9.8Z" fill="#2f8fff" /><path d="M16 0.6Q12.4 0.6 10.4 3.4L16 9.8Z" fill="#ffc21a" /><path d="M16 0.6V-3.4" stroke="#ff8a1f" strokeWidth={1} /><ellipse cx={12} cy={-3.8} rx={4} ry={1.3} fill="#ffc21a" /><ellipse cx={20} cy={-3.8} rx={4} ry={1.3} fill="#19c7a0" /></g> : null}
                {hat === "headphones" ? <g><path d="M8.6 12Q8.6 2 16 2Q23.4 2 23.4 12" fill="none" stroke="#ffc21a" strokeWidth={1.6} /><ellipse cx={8.6} cy={12.4} rx={2.2} ry={3.2} fill="#ff5f6d" /><ellipse cx={23.4} cy={12.4} rx={2.2} ry={3.2} fill="#ff5f6d" /></g> : null}
                {hat === "bow" ? <g fill="#ff5fa2"><path d="M16 4L9.6 -0.4V7.2Z" /><path d="M16 4L22.4 -0.4V7.2Z" /><circle cx={16} cy={4} r={1.8} fill="#ffa3cd" /></g> : null}
              </g>
            </g>
          </svg>
        </div>
      </div>
      {tag ? <span className="ps-tag" style={{ left: 16 * size, top: size < 0.7 ? -10 : 2 }}>{tag}</span> : null}
      {asleep ? <span className="ps-zzz" style={{ left: 27 * size, top: size < 0.7 ? 9 : -2 }}>z<i>z</i></span> : null}
    </div>
  );
}

const stool = (c: string): Item[] => [pad(5), cylinder(0, 0, 0, 2, 6, LEG), cylinder(0, 0, 6, 5, 1.6, c)];
const corner = (anchor: Pt, [w, d]: readonly [number, number]): Pt => { const p = o(anchor, w, d); return [p[0], p[1] + 8]; };

/**
 * The login side panel: Lovely in one picture. The team makes a new craft every day; teachers print it and hand it
 * out, kids make it at their desks while the how-to video plays; at home the tablet goes back in the basket and
 * the printer comes out. Everyone can be picked up and dropped anywhere: they walk back and carry on.
 */
export function PlayScene() {
  const t = useTranslations("play");
  const wrap = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const box = wrap.current;
    if (!box) return;
    const fit = () => setScale(Math.min(box.clientWidth / STAGE.w, box.clientHeight / STAGE.h, 1.7));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const root = stage.current;
    if (!root || !window.matchMedia("(min-width: 1033px)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let disposed = false;
    let cleanup = () => {};
    Promise.all([import("gsap"), import("gsap/Draggable")]).then(([{ gsap }, { Draggable }]) => {
      if (disposed) return;
      gsap.registerPlugin(Draggable);
      cleanup = startScene(root, gsap, Draggable);
    });
    return () => { disposed = true; cleanup(); };
  }, []);

  const [d0, d1, d2, d3] = SPOTS.desks;
  return (
    <>
      <div aria-hidden className="absolute inset-0 bg-white" />
      <div ref={wrap} className="absolute inset-x-0 bottom-28 top-16">
        <div ref={stage} className="absolute left-1/2 top-1/2" style={{ width: STAGE.w, height: STAGE.h, transform: `translate(-50%,-50%) scale(${scale})` }}>
          {/* Floors and their captions */}
          <IsoProp kind="none" z={0} at={STUDIO} items={floor(...FLOORS.studio, "#e3d9ff")} />
          <IsoProp kind="none" z={0} at={CLASS} items={floor(...FLOORS.class, "#cfe8ff")} />
          <IsoProp kind="none" z={0} at={HOME} items={floor(...FLOORS.home, "#ffd3e2")} />
          <IsoProp kind="none" z={0} at={LITTLE} items={floor(...FLOORS.little, "#ffe7a8")} />
          {([[STUDIO, FLOORS.studio, "studio"], [CLASS, FLOORS.class, "class"], [HOME, FLOORS.home, "home"], [LITTLE, FLOORS.little, "little"]] as const).map(([anchor, size, area]) => (
            <span key={area} className="ps-label" style={{ left: corner(anchor, size)[0], top: corner(anchor, size)[1] }}>{t(area)}</span>
          ))}

          {/* Lovely studio: Mansi, Mau, Lovely and Lakshya design, test and film a new craft every day; baby Rio naps in his cot */}
          <IsoProp z={Math.round(STUDIO[1]) + 4} at={o(STUDIO, 8, 0)} items={[
            B(3, 0, 0, 2, 2, 14, LEG), B(47, 0, 0, 2, 2, 14, LEG), B(0, 0, 14, 52, 3, 42, "#ffffff"), face(3, 0, 47, 52, 9, "#ff5f8f"),
            face(3, 5, 49.5, 3, 4, "#ffffff"), face(3, 10, 49.5, 3, 4, "#ffffff"), face(3, 15, 49.5, 3, 4, "#ffffff"), face(3, 22, 50, 24, 3, "#ffd3e2"),
            { node: <g data-new><polygon points={pts([P(4, 3.1, 43), P(20, 3.1, 43), P(20, 3.1, 22), P(4, 3.1, 22)])} fill="#fff4dc" /><polygon data-new-fill points={pts([P(7, 3.2, 39), P(17, 3.2, 39), P(17, 3.2, 28), P(7, 3.2, 28)])} fill="#ff5f6d" /><polygon points={pts([P(7, 3.2, 26), P(17, 3.2, 26), P(17, 3.2, 24.4), P(7, 3.2, 24.4)])} fill="#ffc21a" /></g> },
            face(3, 24, 31, 11, 12, "#eaf6ff"), face(3, 26, 34, 7, 7, "#2f8fff"), face(3, 38, 31, 11, 12, "#eafbf1"), face(3, 40, 34, 7, 7, "#19c7a0"),
            face(3, 24, 17, 11, 12, "#f3ecff"), face(3, 26, 20, 7, 7, "#9a6cf0"), face(3, 38, 17, 11, 12, "#fff0e0"), face(3, 40, 20, 7, 7, "#ff8a1f"),
          ]} />
          <IsoProp at={o(STUDIO, 72, -2)} items={[
            B(0, 0, 0, 50, 12, 30, "#ffe3b8"), face(12, 3, 3, 44, 24, "#fff4dc"),
            ...[4, 18, 32].flatMap((x, i) => [face(12, x, 4, 13, 10, BRIGHT[i]), face(12, x + 4, 9.6, 5, 2, "#ffffff"), face(12, x, 16, 13, 10, BRIGHT[i + 3]), face(12, x + 4, 21.6, 5, 2, "#ffffff")]),
            cylinder(9, 6, 30, 4, 6, "#ffffff"), B(7, 5, 36, 1.4, 1.4, 6, "#ff5f6d"), B(10, 6, 36, 1.4, 1.4, 8, "#2f8fff"), B(8.4, 7.4, 36, 1.4, 1.4, 5, "#19c7a0"),
            B(22, 3, 30, 14, 8, 2, "#ffd3e2"), B(23, 3.6, 32, 14, 8, 2, "#cfe8ff"), B(22, 3, 34, 14, 8, 2, "#fff3c4"), cylinder(43, 6, 30, 3.4, 8, "#ff9a3d"),
          ]} />
          <IsoProp at={o(STUDIO, 52, 40)} items={[
            B(2, 2, 0, 2, 2, 15, LEG), B(80, 2, 0, 2, 2, 15, LEG), B(2, 22, 0, 2, 2, 15, LEG), B(80, 22, 0, 2, 2, 15, LEG), B(0, 0, 15, 84, 26, 2.4, TOP),
            B(7, 12, 17.4, 15, 10, 1, "#dfeaff"), B(7, 10.6, 18.4, 15, 1.4, 10, "#bfe0ff"), face(12, 12.6, 21.6, 4, 3.6, "#ff5f8f"),
            flat(33, 9, 17.5, 14, 11, "#ffffff"), flat(36, 11.5, 17.6, 8, 6, "#ffd3e2"), B(49, 7, 17.4, 2, 9, 1.4, "#19c7a0"), B(52.4, 9, 17.4, 2, 9, 1.4, "#ffc21a"),
            flat(58, 7, 17.5, 20, 14, "#9be28a"), flat(61, 9.5, 17.6, 8, 6, "#ffffff"), flat(70, 12, 17.6, 6, 6, "#ff5f6d"), flat(71, 6.6, 17.6, 4, 3, "#2f8fff"),
          ]} />
          <IsoProp at={o(STUDIO, 26, 96)} items={[pad(12), cylinder(0, 0, 0, 3.5, 11, LEG), cylinder(0, 0, 11, 14, 2.4, TOP), flat(-7, -5, 13.6, 14, 11, "#ffffff"), flat(-4.4, -3, 13.7, 8, 6, "#9a6cf0"), cylinder(6, 5, 13.4, 2.4, 4, "#ff5f6d"), cylinder(-6, 7, 13.4, 2.4, 4, "#2f8fff")]} />
          <IsoProp at={o(STUDIO, 52, 98)} items={[pad(6), B(-5, -1, 0, 1.6, 1.6, 20, "#ffb3c7"), B(4, -1, 0, 1.6, 1.6, 20, "#ffb3c7"), B(-0.6, 4, 0, 1.6, 1.6, 20, "#ffb3c7"), B(-4, -3, 20, 9, 7, 6.5, "#ff5f8f"), B(5, -1.4, 21.4, 3, 3.6, 3.6, "#ffffff"), B(-2, -1.6, 26.5, 3, 3, 1.6, "#ffc21a")]} />
          <IsoProp at={o(STUDIO, 140, 10)} items={[pad(6), ...plant(0, 0)]} />
          <Buddy id="m0" tag="Lakshya" at={SPOTS.team[0]} colour="#2f8fff" size={1.08} glasses act="type" n={1} item="#ff5f6d" />
          <Buddy id="m1" tag="Mau" at={SPOTS.team[1]} colour="#19c7a0" size={1.08} hat="cap" act="draw" tool="crayon" item="#ff8a1f" n={2} />
          <Buddy id="m2" tag="Lovely" at={SPOTS.team[2]} colour="#ffc21a" size={1.08} hat="bow" act="hold" item="#9a6cf0" n={3} />
          <Buddy id="m3" tag="Mansi" at={SPOTS.team[3]} colour="#ff5fa2" size={1.08} hat="bun" act="cut" tool="scissors" item="#ff5f6d" n={4} />
          {/* Baby Rio, Lovely's little one, asleep in his cot beside her. The front rail is drawn over him. */}
          <IsoProp z={Math.round(SPOTS.team[4][1]) - 2} at={o(STUDIO, 98, 98)} items={[B(0, 0, 0, 2, 2, 6, LEG), B(18, 0, 0, 2, 2, 6, LEG), B(0, 14, 0, 2, 2, 6, LEG), B(18, 14, 0, 2, 2, 6, LEG), B(0, 0, 6, 20, 16, 3, "#ffffff"), B(0, 0, 9, 20, 1.4, 9, "#bfe0ff"), B(0, 0, 9, 1.4, 16, 9, "#bfe0ff"), B(3, 3, 9, 7, 6, 1.6, "#ffe08a")]} />
          <IsoProp shadow={false} kind="none" z={Math.round(SPOTS.team[4][1]) + 14} at={o(STUDIO, 98, 98)} items={[B(18.6, 0, 9, 1.4, 16, 2, "#bfe0ff"), B(0, 14.6, 9, 20, 1.4, 2, "#bfe0ff"), B(18.6, 0, 15.6, 1.4, 16, 1.4, "#bfe0ff"), B(0, 14.6, 15.6, 20, 1.4, 1.4, "#bfe0ff"), ...[0, 6, 12, 18.6].map((x) => B(x, 14.6, 11, 1.4, 1.4, 4.6, "#bfe0ff")), ...[4, 9].map((y) => B(18.6, y, 11, 1.4, 1.4, 4.6, "#bfe0ff"))]} />
          <Buddy id="m4" tag="Rio" at={SPOTS.team[4]} colour="#ff8a1f" size={0.56} hat="beanie" sit asleep n={5} />

          {/* Classroom: the how-to video plays up front, the teacher prints, and each kid makes their own */}
          <IsoProp z={Math.round(CLASS[1]) + 6} at={o(CLASS, 18, 0)} items={[
            B(6, 0, 0, 2.4, 2.4, 16, LEG), B(79, 0, 0, 2.4, 2.4, 16, LEG), B(0, 0, 16, 88, 3.4, 50, "#ffffff"), face(3.4, 3.5, 25, 81, 38, "#d6ecff"),
            { node: <g className="ps-screen"><polygon points={pts([P(9, 3.5, 34), P(27, 3.5, 34), P(27, 3.5, 56), P(9, 3.5, 56)])} fill="#ffffff" /><polygon points={pts([P(12, 3.6, 39), P(24, 3.6, 39), P(24, 3.6, 52), P(12, 3.6, 52)])} fill="#ff5f8f" /><polygon points={pts([P(62, 3.5, 32), P(80, 3.5, 32), P(80, 3.5, 46), P(62, 3.5, 46)])} fill="#ffe08a" /><polygon points={pts([P(64, 3.5, 50), P(78, 3.5, 50), P(78, 3.5, 58), P(64, 3.5, 58)])} fill="#9be28a" /></g> },
            { node: <g><ellipse cx={P(44, 3.6, 45)[0]} cy={P(44, 3.6, 45)[1]} rx={9} ry={10} fill="#ffffff" /><polygon points={pts([P(41, 3.7, 40), P(41, 3.7, 50), P(49, 3.7, 45)])} fill="#ff5f8f" /></g> },
            face(3.4, 8, 28, 72, 2, "#ffffff"), face(3.4, 8, 28, 30, 2, "#ff5f8f"),
          ]} />
          <IsoProp kind="printer" at={o(CLASS, 114, 2)} items={[...printer("class"), B(44, 4, 0, 14, 18, 4, "#ffffff"), B(45, 5, 4, 14, 18, 4, "#fff3c4"), B(44, 4, 8, 14, 18, 4, "#ffe9f1")]} />
          <IsoProp at={o(CLASS, d0[0], d0[1])} items={desk("s0", "#ff5f6d", 0.6, [B(5, 5, 17.4, 9, 6, 3, "#ffc21a"), B(6, 6, 20.4, 1.5, 4, 1.5, "#ff5f6d"), B(8.6, 6, 20.4, 1.5, 4, 1.5, "#2f8fff"), B(11.2, 6, 20.4, 1.5, 4, 1.5, "#19c7a0")])} />
          <IsoProp at={o(CLASS, d1[0], d1[1])} items={desk("s1", "#2f8fff", 0.35, [flat(4, 4, 17.5, 9, 7, "#ffd3e2"), flat(8, 13, 17.5, 6, 5, "#fff3c4"), flat(6, 18, 17.5, 4, 3, "#9be28a")])} />
          <IsoProp at={o(CLASS, d2[0], d2[1])} items={desk("s2", "#19c7a0", 0.75, [cylinder(8, 8, 17.4, 2.6, 6, "#ffffff"), cylinder(8, 8, 23.4, 1.4, 2, "#ff9a3d"), flat(5, 14, 17.5, 6, 5, "#9a6cf0")])} />
          <IsoProp at={o(CLASS, d3[0], d3[1])} items={desk("s3", "#ffc21a", 0.5, [cylinder(7, 7, 17.4, 2.6, 4, "#ff5f6d"), cylinder(13, 6, 17.4, 2.6, 4, "#2f8fff"), cylinder(9, 13, 17.4, 2.6, 4, "#19c7a0")])} />
          {SPOTS.desks.map(([x, y], i) => <IsoProp key={i} shadow={false} at={o(CLASS, x + 20, y + 27)} items={stool(BRIGHT[i + 3])} />)}
          <IsoProp at={o(CLASS, 152, 60)} items={[pad(6), ...plant(0, 0)]} />
          <Buddy id="t1" at={SPOTS.teach} colour="#6c63ff" size={1.15} hat="bun" face="r" act="point" glasses lanyard n={6} item="#ff5f8f" />
          <Buddy id="s0" at={SPOTS.seats[0]} colour="#19c7a0" size={0.9} hat="party" face="br" sit act="draw" tool="crayon" item="#ff5f6d" n={7} />
          <Buddy id="s1" at={SPOTS.seats[1]} colour="#ff8a1f" size={0.9} hat="headphones" face="br" sit act="cut" tool="scissors" item="#2f8fff" n={8} />
          <Buddy id="s2" at={SPOTS.seats[2]} colour="#9a6cf0" size={0.9} hat="bow" face="br" sit act="glue" tool="glue" item="#19c7a0" n={9} />
          <Buddy id="s3" at={SPOTS.seats[3]} colour="#ff5fa2" size={0.9} hat="cap" face="br" sit act="paint" tool="brush" item="#ffc21a" n={10} />

          {/* Home: the tablet lives in the basket; the printer and crayons come out instead */}
          <IsoProp at={o(HOME, 14, 4)} items={[B(0, 0, 0, 54, 8, 24, "#ff8f7a"), B(0, 8, 0, 8, 20, 17, "#ff8f7a"), B(8, 8, 0, 38, 20, 11, "#ffa493"), B(46, 8, 0, 8, 20, 17, "#ff8f7a"), B(12, 9, 11, 10, 6, 7, "#ffe08a")]} />
          <IsoProp at={o(HOME, 4, 44)} items={[pad(7), cylinder(0, 0, 0, 7, 8, "#ffd08a"), { node: <g data-tablet><polygon points={pts([P(-4, 1, 8), P(4, 1, 8), P(4, 1, 17), P(-4, 1, 17)])} fill="#5b8cff" /><polygon points={pts([P(-3, 1.1, 9), P(3, 1.1, 9), P(3, 1.1, 16), P(-3, 1.1, 16)])} fill="#cfe6ff" /></g> }]} />
          <IsoProp kind="printer" at={o(HOME, 84, 2)} items={printer("home")} />
          <IsoProp shadow={false} at={o(HOME, 44, 76)} items={[pad(8), sheet("home", -7, -5.5, 0.3, "#19c7a0", 0.45), B(10, -4, 0, 2, 8, 1.6, "#ff5f6d"), B(-12, 0, 0, 2, 8, 1.6, "#2f8fff"), B(8, 7, 0, 7, 2, 1.6, "#ffc21a")]} />
          <IsoProp shadow={false} at={o(HOME, 98, 78)} items={[B(0, 0, 0, 10, 10, 10, "#2f8fff"), B(11, 8, 0, 10, 10, 10, "#ffc21a"), B(4, 4, 10, 10, 10, 10, "#ff5f6d")]} />
          <IsoProp at={o(HOME, 76, 4)} items={[pad(6), ...plant(0, 0)]} />
          <Buddy id="parent" at={SPOTS.sofa} colour="#9a6cf0" size={1.15} hat="bun" sit act="read" carry="book" item="#ff5f8f" n={11} />
          <Buddy id="kid" at={SPOTS.kid} colour="#19c7b0" size={0.85} hat="propeller" face="r" sit act="draw" tool="crayon" item="#19c7a0" n={12} />

          {/* Little ones: chunky crayons, a low table and a helping hand */}
          <IsoProp shadow={false} z={1} kind="none" at={o(LITTLE, 56, 52)} items={[pad(30), cylinder(0, 0, 0, 40, 1.2, "#ffc98f"), cylinder(0, 0, 1.2, 31, 0.4, "#ffe0bd")]} />
          <IsoProp at={o(LITTLE, 56, 52)} items={[pad(16), cylinder(0, 0, 0, 4, 8, "#ff9cc9"), cylinder(0, 0, 8, 19, 2.4, "#ff9cc9"), sheet("l0", -7, -17, 10.5, "#ff5fa2", 0.5), sheet("l1", -17, -3, 10.5, "#2f8fff", 0.15), sheet("l2", 4, -2, 10.5, "#9a6cf0", 0.8), cylinder(-1, 11, 10.4, 2.6, 4, "#19c7a0")]} />
          <IsoProp at={o(LITTLE, 6, -2)} items={[B(0, 0, 0, 44, 11, 22, "#ffe3b8"), face(11, 3, 3, 38, 16, "#fff4dc"), ...[4, 16, 28].map((x, i) => face(11, x, 4, 11, 13, BRIGHT[i + 2])), cylinder(10, 5.5, 22, 4.4, 5, "#ff5f6d"), B(22, 2, 22, 8, 8, 8, "#2f8fff"), cylinder(38, 5.5, 22, 3.6, 8, "#ffc21a")]} />
          <IsoProp shadow={false} at={o(LITTLE, 100, 12)} items={[B(0, 0, 0, 11, 11, 11, "#19c7a0"), B(-13, 6, 0, 11, 11, 11, "#ff5fa2"), B(-5, 3, 11, 11, 11, 11, "#ffc21a")]} />
          <Buddy id="l0" at={SPOTS.tots[0]} colour="#ff5fa2" size={0.74} hat="bow" sit act="draw" tool="crayon" item="#ff5fa2" n={13} />
          <Buddy id="l1" at={SPOTS.tots[1]} colour="#58c8ff" size={0.74} hat="party" face="r" sit act="paint" tool="brush" item="#2f8fff" n={14} />
          <Buddy id="l2" at={SPOTS.tots[2]} colour="#8fd630" size={0.74} hat="propeller" sit act="draw" tool="crayon" item="#9a6cf0" n={15} />
          <Buddy id="t2" at={SPOTS.helper[0]} colour="#17a56b" size={1.12} hat="cap" act="point" glasses lanyard item="#ffc21a" n={16} />

          {/* The day's new craft, on its way from the studio to a printer */}
          <div data-fly className="pointer-events-none absolute left-0 top-0 opacity-0" style={{ zIndex: 2600, marginLeft: -9, marginTop: -11 }}>
            <svg viewBox="0 0 18 22" width={18} height={22}><rect x={1} y={1} width={16} height={20} rx={2.4} fill="#ffffff" stroke="#ffd3e2" strokeWidth={1} /><circle cx={9} cy={10} r={4.4} fill="#ff5f8f" /><rect x={5} y={16.4} width={8} height={1.8} rx={0.9} fill="#ffc21a" /></svg>
          </div>
        </div>
      </div>

      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-28 bg-gradient-to-t from-white via-white/85 to-transparent" />
      <Image src="/lovely-logo.png" alt="Lovely" width={400} height={126} sizes="102px" preload className="absolute left-12 top-10 z-10 h-8 w-auto" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-12">
        <p className="text-[34px] font-bold leading-[1.1] tracking-tight">{t.rich("headline", { br: () => <br /> })}</p>
      </div>
    </>
  );
}
