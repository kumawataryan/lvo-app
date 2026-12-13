"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Files, LoaderCircle } from "lucide-react";

import { makePreviews } from "@/lib/templates/make-previews";

/**
 * On "Your templates": makes the page previews of every craft that has none yet, one after the other in this browser.
 * Shows nothing when all have them. Leaving the page stops it; what is done stays done.
 */
export function PreviewMaker() {
  const [missing, setMissing] = useState<Array<{ id: string; title: string }>>([]);
  const [progress, setProgress] = useState<{ at: number; total: number } | null>(null);
  const [made, setMade] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const stopRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/templates/previews", { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { missing?: Array<{ id: string; title: string }> } | null) => setMissing(data?.missing ?? []))
      .catch(() => undefined);
    return () => { controller.abort(); stopRef.current?.abort(); };
  }, []);

  const run = async () => {
    const stop = new AbortController();
    stopRef.current = stop;
    setFailed([]);
    setMade(0);
    const list = missing;
    for (const [index, craft] of list.entries()) {
      setProgress({ at: index + 1, total: list.length });
      try {
        await makePreviews(craft.id, undefined, stop.signal);
        setMissing((current) => current.filter((item) => item.id !== craft.id));
        setMade((count) => count + 1);
      } catch {
        if (stop.signal.aborted) break;
        setFailed((current) => [...current, craft.title]);
      }
    }
    setProgress(null);
  };

  if (!missing.length && !made) return null;
  const crafts = (count: number) => `${count} ${count === 1 ? "craft" : "crafts"}`;
  return (
    <section aria-label="Page previews" className="mt-4 rounded-2xl bg-[#f2eee8] p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white">{missing.length ? <Files className="h-5 w-5" aria-hidden="true" /> : <Check className="h-5 w-5" aria-hidden="true" />}</span>
        <p aria-live="polite" className="min-w-0 flex-1 text-sm">
          <span className="block font-semibold">{progress ? `Making previews: ${progress.at} of ${progress.total}` : missing.length ? `${crafts(missing.length)} without page previews` : "All crafts show their pages"}</span>
          <span className="block text-xs text-black/60">{progress ? "Keep this page open until it’s done." : missing.length ? "Shows small, watermarked pages on each craft." : `${crafts(made)} updated.`}</span>
        </p>
        {missing.length ? (
          <button type="button" onClick={() => { if (progress) stopRef.current?.abort(); else void run(); }} className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-black px-4 text-sm font-semibold text-white transition active:scale-95">
            {progress ? <><LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />Stop</> : failed.length ? "Try again" : "Make previews"}
          </button>
        ) : null}
      </div>
      {failed.length && !progress ? <p role="alert" className="mt-3 text-xs text-red-700">Couldn’t make: {failed.join(", ")}</p> : null}
    </section>
  );
}
