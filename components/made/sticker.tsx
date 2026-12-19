import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";

import type { Sticker } from "@/lib/made/stickers";

/**
 * A round die-cut sticker: the emoji on its own colour, a thick white edge and a soft shadow, a little crooked like a
 * real one. One not yet earned is grey, with how to get it underneath.
 */
export function StickerBadge({ sticker, earned = true, size = 84, tilt = 0, pop = false, showName = true }: { sticker: Sticker; earned?: boolean; size?: number; /** Degrees: a row of stickers looks stuck on by hand. */ tilt?: number; /** Plays the "just earned" animation once. */ pop?: boolean; showName?: boolean }) {
  const t = useTranslations("made");
  const name = t(`stickers.${sticker.id}.name`);
  const how = t(`stickers.${sticker.id}.how`);
  return (
    <div className="flex min-w-0 flex-col items-center text-center" style={{ width: Math.max(size, 84) }}>
      <span
        aria-hidden="true"
        className={`relative flex shrink-0 items-center justify-center rounded-full ${earned ? "shadow-[0_8px_18px_-6px_rgba(0,0,0,0.35)] ring-[5px] ring-white" : "border-2 border-dashed border-black/15"} ${pop ? "sticker-pop" : ""}`}
        style={{ width: size, height: size, background: earned ? sticker.color : "#f2f2f2", transform: pop ? undefined : `rotate(${tilt}deg)`, ["--sticker-tilt" as string]: `${tilt}deg` }}
      >
        <span className={earned ? "" : "opacity-25 grayscale"} style={{ fontSize: Math.round(size * 0.46), lineHeight: 1 }}>{sticker.emoji}</span>
        {/* A glossy highlight, as on a real sticker. */}
        {earned ? <span className="pointer-events-none absolute left-[18%] top-[12%] h-[22%] w-[34%] -rotate-[25deg] rounded-full bg-white/45 blur-[1px]" /> : null}
        {earned ? null : <span className="absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm"><Lock className="h-3 w-3 text-black/45" /></span>}
      </span>
      {showName ? <span className={`mt-2.5 block text-[13px] font-semibold leading-tight ${earned ? "" : "text-black/55"}`}>{name}</span> : null}
      {showName && !earned ? <span className="mt-0.5 block text-[11px] leading-snug text-black/45">{how}</span> : null}
      <span className="sr-only">{earned ? t("stickerEarned", { name }) : t("stickerNotEarned", { name, how })}</span>
    </div>
  );
}
