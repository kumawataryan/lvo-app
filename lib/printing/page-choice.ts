"use client";

import { useSyncExternalStore } from "react";

// The page picker (components/page-picker.tsx) as a question: here is a loaded PDF, which part of it should print?

export type PageChoice = { file: File; name: string; done: (file: File | null) => void };
let choice: PageChoice | null = null;
const listeners = new Set<() => void>();

function set(next: PageChoice | null) {
  choice = next;
  listeners.forEach((listener) => listener());
}

/** Shows the pages of a PDF. Resolves with a file of the chosen pages, or null when the picker was closed. */
export function choosePages(file: File, name: string) {
  choice?.done(null);
  return new Promise<File | null>((resolve) => set({ file, name, done: resolve }));
}

/** Ends the question with its answer. */
export function answerPageChoice(answered: PageChoice, file: File | null) {
  if (choice === answered) set(null);
  answered.done(file);
}

export function usePageChoice() {
  return useSyncExternalStore((listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => choice, () => null);
}
