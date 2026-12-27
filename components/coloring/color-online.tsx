import { CORNER_TOOLS } from "@/lib/coloring/corner-tools";

/**
 * The crayons and the brush side by side, cut off by the lower edge of what they stand in: the yellow "Color online" filter
 * above the site's lists of crafts, the yellow tile between the crafts (ColorOnlineTile in ../home-tiles.tsx), and the yellow
 * card on the pages about one's plan (./in-plan.tsx).
 * `className` says where, and how wide. Styles: .tool-row in globals.css.
 */
export const ToolRow = ({ className }: { className: string }) => (
  <span aria-hidden="true" className={`tool-row ${className}`}>
    {/* eslint-disable-next-line @next/next/no-img-element -- small, and already in the size and format they need */}
    {CORNER_TOOLS.map(({ name, width, height }) => <img key={name} src={`/coloring/button/${name}.webp`} alt="" width={width} height={height} draggable={false} />)}
  </span>
);
