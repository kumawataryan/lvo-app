"use client";

import { useEffect, useState } from "react";

import { listWorks, onWorksChange, type Work } from "@/lib/coloring/works";

/** A work with an address its small picture can be shown from. */
export type ShownWork = Work & { address: string };

/** Everything colored on this device, the latest first. Null while it is being read; `failed` when this browser keeps nothing. */
export function useWorks() {
  const [works, setWorks] = useState<ShownWork[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    let shown: ShownWork[] = [];
    const forget = (list: ShownWork[]) => list.forEach(({ address }) => URL.revokeObjectURL(address));
    const read = () => void listWorks().then((list) => {
      if (gone) return;
      const before = shown;
      // One that did not change keeps its address, so its picture does not blink.
      shown = list.map((work) => before.find(({ id, updatedAt }) => id === work.id && updatedAt === work.updatedAt) ?? { ...work, address: URL.createObjectURL(work.preview) });
      setWorks(shown);
      setFailed(false);
      // Not before the new ones are on the screen, and the sheet that shows a deleted one has closed.
      window.setTimeout(() => forget(before.filter((work) => !shown.includes(work))), 1000);
    }, () => { if (!gone) { setWorks([]); setFailed(true); } });
    read();
    const stop = onWorksChange(read);
    // Colored meanwhile in another tab, or the page came back whole from the browser's memory.
    const again = () => { if (document.visibilityState === "visible") read(); };
    document.addEventListener("visibilitychange", again);
    return () => { gone = true; stop(); document.removeEventListener("visibilitychange", again); forget(shown); };
  }, []);
  return { works, failed };
}
