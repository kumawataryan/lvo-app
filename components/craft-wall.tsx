"use client";

import Image from "next/image";

import type { PublishedTemplate } from "@/lib/templates/types";

export const craftImage = (craft: PublishedTemplate) => craft.thumbnailUrl ?? craft.galleryImages[0]?.url ?? null;

const WALL_SHAPES = ["aspect-[4/5]", "aspect-square", "aspect-[3/4]", "aspect-[5/6]", "aspect-[4/3]"];
const PLACEHOLDERS = ["bg-[#ffe3ec]", "bg-[#dff0ff]", "bg-[#e4f7d9]", "bg-[#fff0c9]", "bg-[#ece4ff]"];

/**
 * A calm, straight wall of crafts in three columns that glide in opposite directions. Each tile carries the craft's
 * name on a small label, and the top and bottom dissolve into the page instead of ending in hard edges.
 */
export function CraftWall({ crafts }: { crafts: PublishedTemplate[] }) {
  const columns = [0, 1, 2].map((column) => crafts.filter((_, index) => index % 3 === column));
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden">
      <div className="absolute -left-24 top-10 h-96 w-96 rounded-full bg-[#ffd9e6] opacity-70 blur-3xl" />
      <div className="absolute -right-24 bottom-20 h-96 w-96 rounded-full bg-[#d6e8ff] opacity-80 blur-3xl" />
      <div className="absolute inset-0 flex gap-4 px-6 [mask-image:linear-gradient(to_bottom,transparent_4%,black_24%,black_55%,transparent_82%)]">
        {columns.map((column, index) => {
          const tiles = column.length ? column : [null, null, null, null, null];
          // Two identical copies, so shifting by half the height loops without a jump.
          return (
            <div key={index} className="min-w-0 flex-1 overflow-hidden" style={{ marginTop: index === 1 ? -60 : index === 2 ? 30 : 0 }}>
              <div className={`ob-marquee ${index === 1 ? "ob-marquee-reverse" : ""}`} style={{ ["--ob-speed" as string]: `${[110, 140, 125][index]}s`, animationDelay: `-${index * 27}s` }}>
                {[0, 1].map((copy) => (
                  <div key={copy} className="flex flex-col gap-4 pb-4">
                    {[...tiles, ...tiles].map((craft, tile) => (
                      <div key={tile} className={`relative w-full shrink-0 overflow-hidden rounded-3xl ring-1 ring-black/5 shadow-[0_18px_40px_-22px_rgba(40,30,70,.45)] ${craft ? "bg-white" : PLACEHOLDERS[(tile + index) % PLACEHOLDERS.length]} ${WALL_SHAPES[(tile * 2 + index) % WALL_SHAPES.length]}`}>
                        {craft ? (
                          <>
                            <Image src={craftImage(craft)!} alt="" fill sizes="16vw" className="object-cover" />
                            <span className="absolute inset-x-3 bottom-3 w-fit max-w-[calc(100%-1.5rem)] truncate rounded-full bg-white/90 px-3 py-1.5 text-[12px] font-semibold text-black/75 shadow-sm">{craft.title}</span>
                          </>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
