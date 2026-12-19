import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

/** A small pile of pictures over a craft's video, the size of the other buttons there. It opens them full screen: the photos, or the (watermarked) sheets people will get. */
export function StackButton({ label, stack, onOpen }: { /** For screen readers, and on hover. */ label: string; stack: ReactNode; onOpen: () => void }) {
  return (
    <button type="button" aria-haspopup="dialog" aria-label={label} title={label} onClick={onOpen} className="video-icon flex h-14 w-14 touch-manipulation items-center justify-center rounded-2xl bg-black/20 backdrop-blur-xl transition active:scale-90 hover:bg-black/30">
      <span aria-hidden="true" className="relative h-12 w-12 shrink-0">{stack}</span>
    </button>
  );
}

/** "Unlock all 4 sheets", in the visitor's language. In a component: `const unlockLabel = useUnlockLabel();` then `unlockLabel(pageCount)`. */
export function useUnlockLabel() {
  const t = useTranslations("printing");
  return (pageCount: number) => t("unlockSheets", { count: pageCount });
}

/** @deprecated English only. Use `useUnlockLabel()`. */
export const unlockLabel = (pageCount: number) => (pageCount === 1 ? "Unlock this sheet" : `Unlock all ${pageCount} sheets`);
