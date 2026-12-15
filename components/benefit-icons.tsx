import type { ReactNode } from "react";

import type { BenefitIcon } from "@/lib/payments/offer";

/** Our own minimal icons for the plan's points: one idea each, heavy strokes, drawn on a 24 × 24 grid. */
const GLYPHS: Record<BenefitIcon, ReactNode> = {
  // A price tag: what one activity costs elsewhere.
  tag: <><path d="M3 11.2V4.5A1.5 1.5 0 0 1 4.5 3h6.7l9.3 9.3-8.2 8.2z" /><circle cx="7.8" cy="7.8" r="1.4" fill="currentColor" stroke="none" /></>,
  // Infinity: unlimited crafts.
  unlimited: <path d="M12 12c-2-2.7-3.6-4-5.5-4a4 4 0 0 0 0 8c1.9 0 3.5-1.3 5.5-4zm0 0c2 2.7 3.6 4 5.5 4a4 4 0 0 0 0-8c-1.9 0-3.5 1.3-5.5 4z" />,
  // A sparkle and a small one: something new.
  fresh: <><path d="M10 3.5l1.9 5.6 5.6 1.9-5.6 1.9L10 18.5l-1.9-5.6L2.5 11l5.6-1.9z" fill="currentColor" /><path d="M18.5 15v6M15.5 18h6" /></>,
  // A magnifier with a cross: no more searching.
  "no-search": <><circle cx="10.5" cy="10.5" r="7" /><path d="M15.5 15.5L21 21M8.3 8.3l4.4 4.4M12.7 8.3l-4.4 4.4" /></>,
  // A printer.
  print: <><path d="M7 8.5V3h10v5.5M7 17.5H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M7 14h10v7H7z" /></>,
  // A play button: a video for every craft.
  video: <path d="M8 4.8v14.4L19.5 12z" fill="currentColor" />,
};

/** A point's icon: white on a black tile. */
export function BenefitIconTile({ icon, className = "h-7 w-7 rounded-[9px]", glyphClassName = "h-4 w-4" }: { icon: BenefitIcon; className?: string; glyphClassName?: string }) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center bg-black text-white ${className}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.75} strokeLinecap="round" strokeLinejoin="round" className={glyphClassName}>{GLYPHS[icon]}</svg>
    </span>
  );
}
