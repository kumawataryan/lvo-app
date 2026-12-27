"use client";

import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";

import { useRouter } from "@/i18n/navigation";
import type { Box } from "@/lib/coloring/canvas";
import { CORNER_TOOLS } from "@/lib/coloring/corner-tools";
import { drawingBox } from "@/lib/coloring/drawing-box";
import { wallRules } from "@/lib/coloring/picture-wall";
import { goBack } from "@/lib/go-back";

import { ColoringShelf, PictureCard, useWorkSheet } from "./shelf";
import { useWorks } from "./use-works";

/** A page of a craft. `ratio` is its width by its height, `picture` a small one of it, and `drawing` the one that is colored. */
type Page = { id: string; page: number; ratio: number; picture: string; drawing: string };

/** Where the drawings are on their pages, as found out so far. */
const boxes = new Map<string, Box>();

/** The small picture may be stretched so far. The drawing itself is ten times as much to send. */
const MOST_STRETCHED = 1.5;

/** The page they opened last, to have it in view again when they come back. */
let opened: string | null = null;

/** A page's drawing, as large as its card has room for, with their colors if they began it. */
function PageDrawing({ picture, drawing, ratio, colors, index }: { /** The address of their work so far. */ colors?: string; index: number } & Pick<Page, "picture" | "drawing" | "ratio">) {
  const [box, setBox] = useState(() => boxes.get(picture));
  // The small picture first. The drawing itself follows only where it stands so large that the small one would look soft.
  const [large, setLarge] = useState(false);
  const find = (image: HTMLImageElement | null) => {
    if (!image?.complete || !image.naturalWidth) return;
    if (box) {
      if (image.clientWidth * Math.min(window.devicePixelRatio, 2) > image.naturalWidth * MOST_STRETCHED) setLarge(true);
      return;
    }
    const found = drawingBox(image);
    boxes.set(picture, found);
    setBox(found);
  };
  const tool = CORNER_TOOLS[index % CORNER_TOOLS.length];
  const { x0, y0, x1, y1 } = box ?? { x0: 0, y0: 0, x1: 1, y1: 1 }, across = x1 - x0, down = y1 - y0;
  return (
    <span className="absolute inset-0 bg-white [container-type:size]">
      <span data-placed={box ? true : undefined} className="page-drawing" style={{ "--ratio": (across / down) * ratio } as CSSProperties}>
        <span className="absolute block" style={{ width: `${100 / across}%`, aspectRatio: ratio, left: `${(-100 * x0) / across}%`, top: `${(-100 * y0) / down}%` }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a picture made in this browser */}
          {colors ? <img src={colors} alt="" draggable={false} className="absolute inset-0 size-full" /> : null}
          {/* The lines lie over the colors: they are sharper than those of the small picture with the colors. */}
          {/* eslint-disable-next-line @next/next/no-img-element -- already in the size and format it needs */}
          <img ref={find} src={large ? drawing : picture} alt="" draggable={false} loading={index < 12 ? "eager" : "lazy"} onLoad={(event) => find(event.currentTarget)} className="absolute inset-0 size-full mix-blend-multiply" />
        </span>
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element -- small, and already in the size and format it needs */}
      <img src={`/coloring/button/${tool.name}.webp`} alt="" width={tool.width} height={tool.height} draggable={false} className="page-tool" />
    </span>
  );
}

/** The pages of a craft that has several, to choose one from. One that was begun shows its colors. */
export function ColoringPages({ title, slug, pages, subscribed }: { title: string; slug: string; pages: Page[]; subscribed: boolean }) {
  const t = useTranslations("coloring");
  const router = useRouter();
  const { works } = useWorks();
  const { sheet, look } = useWorkSheet(() => {});
  const wall = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const card = wall.current?.children[pages.findIndex(({ id }) => id === opened)], scroller = wall.current?.parentElement;
    opened = null;
    if (!card || !scroller) return;
    const { top, height } = card.getBoundingClientRect(), view = scroller.getBoundingClientRect();
    if (top < view.top || top + height > view.bottom) scroller.scrollTop += top - view.top - (view.height - height) / 2;
  }, [pages]);
  // Upright, lying, or square, as most of the pages are.
  const middle = pages.map(({ ratio }) => ratio).sort((one, other) => one - other)[pages.length >> 1];
  const shape = middle < 0.9 ? 0.8 : middle > 1.1 ? 1.25 : 1;
  return (
    <>
      <ColoringShelf title={title} subscribed={subscribed} onBack={() => goBack(router, "/color-online")}>
        <style>{wallRules(".picture-wall", pages.length, shape)}</style>
        <div ref={wall} className="picture-wall" style={{ "--shape": shape } as CSSProperties}>
          {pages.map(({ id, page, ratio, picture, drawing }, index) => {
            const begun = works?.find((work) => work.picture === id);
            return (
              <div key={id} onClickCapture={() => { opened = id; }}>
                <PictureCard href={`/color-online/${slug}?page=${page}`} label={t("colorNamed", { name: t("pageOf", { name: title, page }) })} begun={begun} onBegun={look} className="h-full">
                  <PageDrawing picture={picture} drawing={drawing} ratio={ratio} colors={begun?.address} index={index} />
                </PictureCard>
              </div>
            );
          })}
        </div>
      </ColoringShelf>
      {sheet}
    </>
  );
}
