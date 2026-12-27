"use client";

import { useEffect, useRef, useState } from "react";

/** From the right to the left: where the words leave little room, the last ones are left out. */
const TOOLS = [{ name: "paintbrush", width: 192, height: 450 }, { name: "pink", width: 138, height: 354 }, { name: "sky", width: 138, height: 354 }, { name: "red", width: 138, height: 354 }];

/**
 * The tool's own crayons and brush on the "Color online" button of a craft's page, in the room beside its words. They are
 * pictures (made by scripts/coloring-icons/button.ts), so the page does not need three.js for them. How they stand and
 * move: .button-tools in globals.css.
 */
export function ButtonTools() {
  const ref = useRef<HTMLSpanElement>(null);
  const [loaded, setLoaded] = useState(false);
  // They come up together, not one by one as each arrives. If one can't be had, the button stays plain.
  useEffect(() => {
    let gone = false;
    const pictures = Array.from(ref.current?.querySelectorAll("img") ?? []);
    void Promise.allSettled(pictures.map((picture) => picture.decode())).then(() => { if (!gone && pictures.every((picture) => picture.naturalWidth)) setLoaded(true); });
    return () => { gone = true; };
  }, []);
  return (
    <span ref={ref} aria-hidden="true" data-loaded={loaded || undefined} className="button-tools">
      <span>
        {/* eslint-disable-next-line @next/next/no-img-element -- small, and already in the size and format it needs */}
        <img src="/coloring/button/scribble.webp" alt="" width={450} height={156} draggable={false} data-tool="scribble" />
        {/* eslint-disable-next-line @next/next/no-img-element -- the same */}
        {TOOLS.map(({ name, width, height }) => <img key={name} src={`/coloring/button/${name}.webp`} alt="" width={width} height={height} draggable={false} data-tool={name} />)}
      </span>
    </span>
  );
}
