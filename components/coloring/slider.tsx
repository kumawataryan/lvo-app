"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

import { playStep } from "@/lib/coloring/sound";

/** How often it ticks on its way from one end to the other. */
const TICKS = 10;

/**
 * A slider for small fingers. It can be touched anywhere: its knob jumps to the finger, and when the knob itself is taken
 * it stays under the finger as it lies. While it is moved, `preview` shows what comes of it.
 */
export function Slider({ label, value, min = 0, max, step = 0.05, standing = false, bar, knob, preview, onChange }: {
  label: string; value: number; min?: number; max: number; step?: number; standing?: boolean;
  /** What is seen on its bar and on its knob. */ bar: ReactNode; knob: ReactNode;
  preview?: ReactNode; onChange: (value: number) => void;
}) {
  const [sliding, setSliding] = useState(false);
  const knobRef = useRef<HTMLSpanElement>(null);
  /** Where on the knob the finger took it, from its middle. */
  const grip = useRef(0);
  const at = (value - min) / (max - min);

  const set = (wanted: number, ticking = false) => {
    const next = Math.min(max, Math.max(min, Number((min + Math.round((wanted - min) / step) * step).toFixed(3))));
    if (next === value) return;
    const share = (next - min) / (max - min);
    if (ticking && Math.round(share * TICKS) !== Math.round(at * TICKS)) playStep(share);
    onChange(next);
  };
  /** How far the finger is along the slider, and how far the knob can go, in pixels. */
  const measure = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect(), size = knobRef.current?.offsetWidth ?? 0;
    const [long, wide] = standing ? [box.height, box.width] : [box.width, box.height], edge = (wide - size) / 2 + size / 2;
    return { finger: (standing ? box.bottom - event.clientY : event.clientX - box.left) - edge, way: long - 2 * edge, size };
  };
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || sliding) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setSliding(true);
    const { finger, way, size } = measure(event), off = finger - at * way;
    grip.current = Math.abs(off) <= size / 2 ? off : 0;
    if (!grip.current) set(min + ((max - min) * finger) / way, true);
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!sliding || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const { finger, way } = measure(event);
    set(min + ((max - min) * (finger - grip.current)) / way, true);
  };
  const press = (event: KeyboardEvent) => {
    const steps = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[event.key];
    if (steps) set(value + steps * step);
    else if (event.key === "Home") set(min);
    else if (event.key === "End") set(max);
    else return;
    event.preventDefault();
  };

  return (
    <div
      role="slider" tabIndex={0} aria-label={label} aria-orientation={standing ? "vertical" : "horizontal"} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={`${Math.round(at * 100)}%`}
      data-sliding={sliding} className="coloring-slider" style={{ "--at": at } as CSSProperties}
      onPointerDown={down} onPointerMove={move} onLostPointerCapture={() => setSliding(false)} onKeyDown={press}
    >
      <span aria-hidden="true" className="coloring-slider-bar">{bar}</span>
      <span ref={knobRef} aria-hidden="true" className="coloring-slider-knob">{knob}</span>
      {sliding && preview ? <span aria-hidden="true" className="coloring-preview">{preview}</span> : null}
    </div>
  );
}
