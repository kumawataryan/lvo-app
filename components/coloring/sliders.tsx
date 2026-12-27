"use client";

import { useTranslations } from "next-intl";
import { useContext, useEffect, useRef, type CSSProperties } from "react";

import { drawInto, drawPreview } from "@/lib/coloring/sample-strokes";
import type { Choices } from "@/lib/coloring/stage";
import { hasTexture, textureScale } from "@/lib/coloring/textures";

import { isLight } from "./colors";
import { Slider } from "./slider";
import { FlatFill, ThingPicture, WorkshopContext } from "./thing-picture";

/**
 * The sliders never take from the page's width on a phone held upright. "beside" the page they stand on tablets and on phones
 * lying on their side; "below" it they lie on tall phones; where that would make the page smaller they are in the tools' "tray".
 * The stylesheet shows one of the three.
 */
export type SlidersPlace = "beside" | "below" | "tray";
/** Where they are always in view, so that no tray has to open for them. */
export const SLIDERS_AT_HAND = "(min-width: 700px) and (min-height: 560px), (min-width: 560px) and (max-height: 559px), (max-width: 699px) and (max-aspect-ratio: 48/100)";

/** The next stroke or fill, as it will be on the page. */
function Preview({ choices, unit, through = false }: { choices: Choices; unit: () => number; through?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => (ref.current ? drawInto(ref.current, (context, sharp) => drawPreview(context, choices, unit() * sharp, sharp, through)) : undefined), [choices, unit, through]);
  return <canvas ref={ref} />;
}

/** Dots from small to large. */
const Dots = ({ standing }: { standing: boolean }) => (
  <svg width="100%" height="100%">{[[12, 3], [37, 4.5], [63, 6.5], [88, 9]].map(([at, r]) => <circle key={at} cx={standing ? "50%" : `${at}%`} cy={standing ? `${100 - at}%` : "50%"} r={r} fill="#9AA1AD" />)}</svg>
);

/** How large and how strong the color is. */
export function Sliders({ place, choices, unit, onSize, onTexture, onAlpha }: {
  place: SlidersPlace; choices: Choices; /** How many screen pixels a page unit covers now. */ unit: () => number;
  onSize: (size: number) => void; onTexture: (texture: number) => void; onAlpha: (alpha: number) => void;
}) {
  const t = useTranslations("coloring");
  const flat = useContext(WorkshopContext) === null;
  const { tool, fill, color, color2, size, texture, alpha } = choices;
  const standing = place === "beside";
  const scale = textureScale(Math.round(texture * 4) / 4), ink = tool === "eraser" ? "#FFFFFF" : color;
  const sized = tool !== "fill" || hasTexture(fill), strong = tool !== "eraser";
  return (
    <div data-place={place} className="coloring-sliders" style={{ "--color": ink } as CSSProperties} data-light={isLight(ink)}>
      {/* Standing, one that a tool has no use for leaves its place empty, so the other never moves. */}
      {sized || standing ? (
        <div style={{ visibility: sized ? undefined : "hidden" }}>
          {tool === "fill" ? (
            <Slider
              standing={standing} label={t("sliders.texture")} value={texture} max={3} onChange={onTexture} preview={<Preview choices={choices} unit={unit} />} bar={<Dots standing={standing} />}
              knob={<span className="coloring-knob-fill"><ThingPicture thing={{ thing: "fill", kind: fill, color, color2, scale }}>{flat ? <FlatFill kind={fill} color={color} color2={color2} scale={scale} /> : null}</ThingPicture></span>}
            />
          ) : (
            <Slider standing={standing} label={t("sliders.stroke")} value={size} max={3} onChange={onSize} preview={<Preview choices={choices} unit={unit} />} bar={<span className="coloring-wedge"><span /></span>} knob={<span className="coloring-bead" style={{ scale: 0.22 + (0.78 * size) / 3 }} />} />
          )}
        </div>
      ) : null}
      {strong || standing ? (
        <div style={{ visibility: strong ? undefined : "hidden" }}>
          <Slider standing={standing} label={t("sliders.opacity")} value={alpha} min={0.1} max={1} onChange={onAlpha} preview={<Preview choices={choices} unit={unit} through />} bar={<span className="coloring-through" />} knob={<span className="coloring-glass"><span style={{ opacity: alpha }} /></span>} />
        </div>
      ) : null}
    </div>
  );
}
