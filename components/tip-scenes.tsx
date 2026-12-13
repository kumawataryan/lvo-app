import type { CSSProperties, ReactNode } from "react";

import { INVITE_BONUS } from "@/lib/invites/shared";

// The small moving pictures on the tips. Plain shapes, moved by the .tip-* rules in app/globals.css: every part is
// drawn where it makes sense standing still, which is what people who asked for less motion see.

export type SceneName = "print" | "pages" | "child" | "find" | "save" | "share" | "sets" | "again" | "invite" | "install";

const INK = "#1a1a1a";
const BRAND = "#992BF1";
const CRAFTS = ["#ffd166", "#7bdff2", "#ff9aa2", "#b5e48c"];

/** Starts the part's movement later, in seconds. */
const later = (seconds: number) => ({ "--tip-d": `${seconds}s` }) as CSSProperties;

/** A craft card with a simple shape on it. */
function Card({ x, y, w = 44, h = 58, color = 0 }: { x: number; y: number; w?: number; h?: number; color?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="8" fill="#fff" />
      <rect x={x + 4} y={y + 4} width={w - 8} height={h - 18} rx="5" fill={CRAFTS[color % 4]} />
      <circle cx={x + w / 2} cy={y + 4 + (h - 18) / 2} r={w / 6} fill="#fff" />
      <rect x={x + 6} y={y + h - 9} width={w / 2} height="4" rx="2" fill="#000" opacity="0.15" />
    </g>
  );
}

function Tick({ x, y, r = 8 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={BRAND} />
      <path d={`M${x - r * 0.42} ${y + r * 0.02} l${r * 0.3} ${r * 0.32} l${r * 0.56} ${-r * 0.62}`} fill="none" stroke="#fff" strokeWidth={r * 0.26} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/** Where the finger or the mouse presses. */
const Touch = ({ x, y }: { x: number; y: number }) => <g><circle cx={x} cy={y} r="13" fill={BRAND} opacity="0.22" /><circle cx={x} cy={y} r="7" fill={BRAND} stroke="#fff" strokeWidth="2" /></g>;

function Face({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={color} stroke="#fff" strokeWidth="3" />
      <circle cx={x - r * 0.3} cy={y - r * 0.08} r={r * 0.09} fill={INK} /><circle cx={x + r * 0.3} cy={y - r * 0.08} r={r * 0.09} fill={INK} />
      <path d={`M${x - r * 0.28} ${y + r * 0.25} q${r * 0.28} ${r * 0.3} ${r * 0.56} 0`} fill="none" stroke={INK} strokeWidth={r * 0.1} strokeLinecap="round" />
    </g>
  );
}

const Printer = () => (
  <g>
    <path d="M128 112 h64 l8 12 h-80 z" fill="#3a3a3a" />
    <rect x="104" y="122" width="112" height="32" rx="9" fill={INK} />
    <rect x="118" y="142" width="84" height="5" rx="2.5" fill="#000" />
    <circle cx="202" cy="132" r="3" fill="#34d399" />
    <rect x="118" y="130" width="38" height="5" rx="2.5" fill="#fff" opacity="0.35" />
  </g>
);

const Link = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect x="-34" y="-14" width="68" height="28" rx="14" fill={BRAND} />
    <path d="M-8 3 l-4 0 a5 5 0 0 1 0 -9 l6 0 M8 -6 l4 0 a5 5 0 0 1 0 9 l-6 0 M-5 -1.5 l10 0" transform="translate(0 1.5)" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
  </g>
);

const SCENES: Record<SceneName, ReactNode> = {
  print: (
    <>
      <Card x={58} y={18} color={1} /><Card x={218} y={18} color={2} />
      <rect x="138" y="18" width="44" height="58" rx="8" fill="#000" opacity="0.07" />
      <g className="tip-carry"><Card x={138} y={40} color={0} /><Touch x={170} y={84} /></g>
      <Printer />
    </>
  ),
  pages: (
    <>
      {[0, 1, 2, 3].map((index) => {
        const x = 40 + index * 62;
        const off = index === 1 || index === 3;
        return (
          <g key={index}>
            <g className={off ? "tip-page-off" : undefined} style={off ? later(index === 1 ? 0 : 0.8) : undefined} opacity={off ? 0.4 : 1}><Card x={x} y={44} w={54} h={72} color={index} /></g>
            {/* A page left out has no tick: it goes as the page fades. */}
            <g className={off ? "tip-tick-off" : undefined} style={off ? later(index === 1 ? 0 : 0.8) : undefined} opacity={off ? 0 : 1}><Tick x={x + 46} y={50} /></g>
          </g>
        );
      })}
    </>
  ),
  child: (
    <>
      <g className="tip-press"><rect x="104" y="14" width="112" height="38" rx="19" fill={BRAND} /><Face x={125} y={33} r={13} color="#ffd166" /><rect x="146" y="29" width="52" height="8" rx="4" fill="#fff" /></g>
      {[0, 1, 2, 3].map((index) => <g key={index} className="tip-pop" style={later(0.5 + index * 0.15)}><Card x={62 + index * 51} y={74} w={44} h={62} color={index} /></g>)}
    </>
  ),
  find: (
    <>
      {[0, 1, 2].map((index) => <g key={index}><rect x={52 + index * 74} y="18" width="66" height="30" rx="12" fill="#fff" /><rect x={68 + index * 74} y="30" width="34" height="6" rx="3" fill="#000" opacity="0.25" /></g>)}
      <g className="tip-choose"><rect x="52" y="18" width="66" height="30" rx="12" fill={BRAND} /><rect x="68" y="30" width="34" height="6" rx="3" fill="#fff" /></g>
      {[0, 1, 2, 3].map((index) => <g key={index} className="tip-pop" style={later(0.4 + index * 0.15)}><Card x={62 + index * 51} y={74} w={44} h={62} color={index + 1} /></g>)}
    </>
  ),
  save: (
    <>
      <path d="M104 78 a8 8 0 0 1 8 -8 h30 l10 12 h56 a8 8 0 0 1 8 8 v48 a8 8 0 0 1 -8 8 h-96 a8 8 0 0 1 -8 -8 z" fill="#6f1fb3" />
      <Card x={122} y={62} color={2} />
      <g className="tip-drop"><Card x={156} y={50} color={0} /></g>
      <rect x="104" y="98" width="112" height="48" rx="8" fill={BRAND} />
      <path d="M152 112 h16 v20 l-8 -6 l-8 6 z" fill="#fff" />
    </>
  ),
  share: (
    <>
      <Card x={40} y={42} w={50} h={72} color={1} /><Card x={54} y={50} w={50} h={72} color={0} />
      <path d="M116 84 H226" stroke="#000" strokeOpacity="0.18" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" />
      <Face x={258} y={84} r={26} color="#7bdff2" />
      <g className="tip-send"><Link x={170} y={84} /></g>
    </>
  ),
  sets: (
    <>
      {[0, 1, 2].map((index) => <g key={index}><Card x={58 + index * 72} y={34} w={60} h={84} color={index} /><g className="tip-pop" style={later(0.3 + index * 0.35)}><Tick x={110 + index * 72} y={42} r={10} /></g></g>)}
      <rect x="110" y="130" width="100" height="18" rx="9" fill={INK} /><rect x="138" y="136.5" width="44" height="5" rx="2.5" fill="#fff" />
    </>
  ),
  again: (
    <>
      <Card x={122} y={20} w={76} h={100} color={3} />
      <g className="tip-bounce"><circle cx="200" cy="112" r="21" fill={BRAND} stroke="#f2eee8" strokeWidth="4" /><path d="M200 102 v17 M192 112 l8 8 l8 -8" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></g>
    </>
  ),
  invite: (
    <>
      <Face x={122} y={88} r={34} color="#ffd166" /><Face x={198} y={88} r={34} color="#ff9aa2" />
      {[122, 198].map((x, index) => <g key={x} className="tip-pop" style={later(0.4 + index * 0.4)}><rect x={x - 2} y="38" width="40" height="26" rx="13" fill={BRAND} /><text x={x + 18} y="56" textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff">+{INVITE_BONUS}</text></g>)}
    </>
  ),
  install: (
    <>
      <rect x="116" y="10" width="88" height="160" rx="16" fill={INK} /><rect x="121" y="15" width="78" height="160" rx="12" fill="#fff" />
      {[0, 1, 2, 3, 4, 5].map((index) => (index === 4 ? null : <rect key={index} x={129 + (index % 3) * 22} y={34 + Math.floor(index / 3) * 26} width="18" height="18" rx="5" fill="#000" opacity="0.1" />))}
      <g className="tip-pop" style={later(0.5)}><rect x="147" y="56" width="26" height="26" rx="7" fill={BRAND} /><path d="M160 76 c-9 -6 -8 -12 -4 -12 c2 0 3.5 1 4 3 c0.5 -2 2 -3 4 -3 c4 0 5 6 -4 12 z" fill="#fff" /></g>
    </>
  ),
};

export function TipScene({ name }: { name: SceneName }) {
  return <svg aria-hidden="true" viewBox="0 0 320 160" className="mt-1 block w-full rounded-[22px] bg-[#f2eee8]">{SCENES[name]}</svg>;
}
