"use client";

import { BackButton } from "@/components/back-button";
import { useRouter } from "@/i18n/navigation";

/**
 * A back button that goes to the page the person came from. When there is none (the page was opened from a link,
 * a bookmark or a new tab), it goes to `fallbackHref` instead.
 */
export function HistoryBackButton({ label, fallbackHref, className }: { label: string; fallbackHref: string; className?: string }) {
  const router = useRouter();
  return <BackButton label={label} className={className} onClick={() => { if (window.history.length > 1) router.back(); else router.push(fallbackHref); }} />;
}
