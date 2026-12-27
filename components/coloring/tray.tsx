"use client";

import { useTranslations } from "next-intl";
import { useContext, useEffect, useRef, type ReactNode } from "react";

import { BRUSH_KINDS, type BrushKind } from "@/lib/coloring/brushes";
import { drawInto, drawLine } from "@/lib/coloring/sample-strokes";
import type { Tool } from "@/lib/coloring/stage";
import { FILL_KINDS, textureScale, type FillKind } from "@/lib/coloring/textures";

import { inkOn, isLight } from "./colors";
import { BrushIcon, Icon } from "./icons";
import { FlatFill, ThingPicture, WorkshopContext } from "./thing-picture";

/** The line this brush draws, in the chosen color. */
function Line({ kind, color }: { kind: BrushKind; color: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => (ref.current ? drawInto(ref.current, (context, sharp) => drawLine(context, kind, color, sharp)) : undefined), [kind, color]);
  return <canvas ref={ref} aria-hidden="true" className="coloring-line" />;
}

/**
 * All brushes, or all fills, over the page, and on short phones the sliders under them. Every one of them is in view: nobody
 * has to find out that there are more.
 */
export function Tray({ tool, brush, fill, color, color2, texture, slot, onBrush, onFill, onSlot, children }: {
  tool: Tool; brush: BrushKind; fill: FillKind; color: string; color2: string; texture: number;
  /** Which color of a blend is being chosen, or null when there is no blend to choose for. */ slot: 0 | 1 | null;
  onBrush: (kind: BrushKind) => void; onFill: (kind: FillKind) => void; onSlot: (slot: 0 | 1) => void;
  /** The sliders. */ children: ReactNode;
}) {
  const t = useTranslations("coloring");
  const flat = useContext(WorkshopContext) === null;
  const scale = textureScale(Math.round(texture * 4) / 4);
  return (
    <div role="group" aria-label={t(`trays.${tool}`)} data-tool={tool} className="coloring-tray">
      {tool === "eraser" ? null : (
        <div className="coloring-kinds">
          {tool === "brush"
            ? BRUSH_KINDS.map((kind) => (
              <button key={kind} type="button" aria-pressed={kind === brush} onClick={() => onBrush(kind)} className="coloring-tile">
                <span data-light={isLight(color)} className="coloring-tile-brush">
                  <Line kind={kind} color={color} />
                  <ThingPicture thing={{ thing: "brush", kind, color }}>{flat ? <BrushIcon color={color} size={48} /> : null}</ThingPicture>
                </span>
                <span className="coloring-tile-name">{t(`brushes.${kind}`)}</span>
              </button>
            ))
            : FILL_KINDS.map((kind) => (
              <button key={kind} type="button" aria-pressed={kind === fill} onClick={() => onFill(kind)} className="coloring-tile">
                <span className="coloring-tile-fill"><ThingPicture thing={{ thing: "fill", kind, color, color2, scale }}>{flat ? <FlatFill kind={kind} color={color} color2={color2} scale={scale} /> : null}</ThingPicture></span>
                <span className="coloring-tile-name">{t(`fills.${kind}`)}</span>
              </button>
            ))}
          {slot === null ? null : (
            <div role="group" aria-label={t("blend.label")} className="coloring-slots">
              {([[0, color, t("blend.firstColor")], [1, color2, t("blend.secondColor")]] as const).map(([number, hex, label]) => (
                <button key={number} type="button" aria-pressed={slot === number} aria-label={label} onClick={() => onSlot(number)} className="coloring-slot" style={{ background: hex, color: inkOn(hex) }} data-light={isLight(hex)}>{number + 1}</button>
              ))}
              <Icon name="arrow" size={26} />
            </div>
          )}
        </div>
      )}
      {children}
    </div>
  );
}
