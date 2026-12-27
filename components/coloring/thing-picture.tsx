"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { paintFill, type FillStyle } from "@/lib/coloring/textures";
import type { Thing, Workshop } from "@/lib/coloring/things";

/** What draws the tools in 3D: null until it is loaded, and for good on devices without 3D graphics. */
export const WorkshopContext = createContext<Workshop | null>(null);

/** Only fetches it, so it is at hand when `openWorkshop` asks for it: three.js is by far the largest part of the page. */
export const fetchWorkshop = () => import("@/lib/coloring/workshop");
export const openWorkshop = () => fetchWorkshop().then(({ openWorkshop: open }) => open()).catch(() => null);

/** A tool or a fill, drawn in 3D. `children` stand in for it until it is there. It fills the element around it. */
export function ThingPicture({ thing, children }: { thing: Thing; children?: ReactNode }) {
  const workshop = useContext(WorkshopContext);
  const ref = useRef<HTMLCanvasElement>(null);
  const [drawn, setDrawn] = useState(false);
  const wanted = JSON.stringify(thing);
  useEffect(() => {
    if (workshop && ref.current) return workshop.draw(ref.current, JSON.parse(wanted) as Thing, () => setDrawn(true));
  }, [workshop, wanted]);
  return (
    <>
      {drawn || !children ? null : <span className="coloring-stand-in">{children}</span>}
      <canvas ref={ref} aria-hidden="true" />
    </>
  );
}

/** A flat sample of a fill, for devices without 3D graphics. */
export function FlatFill({ kind, color, color2, scale }: FillStyle) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const context = ref.current?.getContext("2d");
    if (!context) return;
    const unit = context.canvas.width / 80;
    context.setTransform(unit, 0, 0, unit, 0, 0);
    context.clearRect(0, 0, 80, 80);
    paintFill(context, { kind, color, color2, scale: scale * 0.76 }, { x0: 0, y0: 0, x1: 80, y1: 80 }, unit);
  }, [kind, color, color2, scale]);
  return <canvas ref={ref} width={160} height={160} aria-hidden="true" />;
}
