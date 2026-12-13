"use client";

import { useSyncExternalStore } from "react";

// The little show that plays while a craft is being downloaded or got ready to print (components/making-show.tsx).
// The code that fetches the file reports here; the show only follows along and never holds a download back.

export type MakingKind = "print" | "download";
export type MakingCraft = { name: string; thumbnailUrl?: string | null; galleryImages?: string[] };
/** "working": the file is on its way. "ready": it is loaded, printing comes next. "done": downloading, or handed to the printer. */
export type Making = { id: number; kind: MakingKind; name: string; image: string | null; phase: "working" | "ready" | "done"; progress: number };

let making: Making | null = null;
let count = 0;
let afterwards: Array<() => void> = [];
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

function set(next: Making | null) {
  const ended = making && making.id !== next?.id;
  making = next;
  listeners.forEach((listener) => listener());
  if (!ended) return;
  const waiting = afterwards;
  afterwards = [];
  waiting.forEach((run) => run());
}

export const useMaking = () => useSyncExternalStore(subscribe, () => making, () => null);
export const isMaking = () => making !== null;

/** Takes the show away. The download or print goes on. */
export function endMaking(id: number) { if (making?.id === id) set(null); }

/** Runs something once the show is over, or now when there is none. */
export function afterMaking(run: () => void) { if (making) afterwards.push(run); else run(); }

const pause = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
/** Long enough to see what happened, when the file was there almost at once. */
const SHORTEST = 1300;

export function startMaking(kind: MakingKind, craft: MakingCraft) {
  const id = ++count;
  const started = performance.now();
  const change = (patch: Partial<Making>) => { if (making?.id === id) set({ ...making, ...patch }); };
  set({ id, kind, name: craft.name, image: craft.thumbnailUrl ?? craft.galleryImages?.[0] ?? null, phase: "working", progress: 0 });
  return {
    /** How much of the file is here, 0 to 1. */
    progress: (value: number) => change({ progress: Math.min(Math.max(value, 0), 1) }),
    /** The file is loaded. Resolves when its last sheet has come out, so the print window doesn't cut it off. */
    ready: async () => {
      if (making?.id !== id) return;
      change({ phase: "ready", progress: 1 });
      await pause(650);
    },
    done: () => { window.setTimeout(() => change({ phase: "done", progress: 1 }), Math.max(0, kind === "download" ? SHORTEST - (performance.now() - started) : 0)); },
    /** It did not work out, or was cancelled. */
    stop: () => endMaking(id),
  };
}

/** Reads a file that is being loaded, saying how far along it is when its size is known. */
export async function readWithProgress(response: Response, onProgress?: (value: number) => void): Promise<Blob> {
  const size = Number(response.headers.get("Content-Length"));
  if (!onProgress || !size || !response.body) return response.blob();
  const reader = response.body.getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let got = 0;
  let told = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.byteLength;
    // Not for every little piece: each one draws the show again.
    if (got / size - told >= 0.04) { told = got / size; onProgress(told); }
  }
  return new Blob(parts, { type: response.headers.get("Content-Type") ?? "" });
}
