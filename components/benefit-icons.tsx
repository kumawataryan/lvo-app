import type { ReactNode } from "react";

import type { BenefitIcon } from "@/lib/payments/offer";

/** Our own minimal icons for the plan's points: one idea each, thin outlines, drawn on a 24 × 24 grid. */
const GLYPHS: Record<BenefitIcon, ReactNode> = {
  // A price tag: what one activity costs elsewhere.
  tag: <><path d="M3 11.2V4.5A1.5 1.5 0 0 1 4.5 3h6.7l9.3 9.3-8.2 8.2z" /><circle cx="7.8" cy="7.8" r="1.2" /></>,
  // Infinity: unlimited crafts.
  unlimited: <path d="M12 12c-2-2.7-3.6-4-5.5-4a4 4 0 0 0 0 8c1.9 0 3.5-1.3 5.5-4zm0 0c2 2.7 3.6 4 5.5 4a4 4 0 0 0 0-8c-1.9 0-3.5 1.3-5.5 4z" />,
  // A crayon that draws a line: coloring on the screen.
  color: <path d="M16 3l5 5-8 8-5-5zM8 11l-1.8 5.2 1.6 1.6L13 16M13.5 5.5l5 5M3 21c2-1.5 3.5-1.5 5.2-.5s3.3 1 5.3-.5" />,
  // A sparkle: something new.
  fresh: <path d="M12 3l2 6.5L20.5 12 14 14l-2 6.5-2-6.5L3.5 12 10 9.5z" />,
  // A page with a folded corner: a real file.
  file: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></>,
  // A ruler: sizes set by hand.
  ruler: <><path d="M3.5 16.5L16.5 3.5l4 4-13 13z" /><path d="M7.5 12.5l2 2M10.5 9.5l2 2M13.5 6.5l2 2" /></>,
  // A printer.
  print: <><path d="M7 8.5V3h10v5.5M7 17.5H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><path d="M7 14h10v7H7z" /></>,
  // A play button: a video for every craft.
  video: <><circle cx="12" cy="12" r="9" /><path d="M10 8.5v7l5.5-3.5z" /></>,
};

/** A point's icon: a thin dark outline on a light grey tile, so the text stays the focus. */
export function BenefitGlyph({ icon, className = "h-6 w-6 rounded-[7px]", glyphClassName = "h-3.5 w-3.5" }: { icon: BenefitIcon; className?: string; glyphClassName?: string }) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center bg-[#f2f2f2] text-black/70 ${className}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={glyphClassName}>{GLYPHS[icon]}</svg>
    </span>
  );
}
