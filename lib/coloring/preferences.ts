"use client";

import { useSyncExternalStore } from "react";

// What a family set in the coloring tool, kept on this device.

export type Preferences = {
  sound: boolean;
  /** Color stays in the shape it starts in ("Automatic"). Otherwise it goes anywhere ("Freehand"). */
  inside: boolean;
  /** No picture of the brush over the page. */
  hideBrush: boolean;
  /** The picture that explains zooming with two fingers has been shown. */
  zoomShown: boolean;
  /** Colors they mixed themselves, the latest first. */
  mixed: string[];
};

const KEY = "lovely:coloring";
const DEFAULTS: Preferences = { sound: true, inside: true, hideBrush: false, zoomShown: false, mixed: [] };
const MOST_MIXED = 12;

let current: Preferences | null = null;
const listeners = new Set<() => void>();

function read(): Preferences {
  if (current) return current;
  let saved: Partial<Record<keyof Preferences, unknown>> = {};
  try { saved = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { /* Kept for this visit only. */ }
  const yes = (name: "sound" | "inside" | "hideBrush" | "zoomShown") => { const value = saved[name]; return typeof value === "boolean" ? value : DEFAULTS[name]; };
  current = {
    sound: yes("sound"), inside: yes("inside"), hideBrush: yes("hideBrush"), zoomShown: yes("zoomShown"),
    mixed: Array.isArray(saved.mixed) ? saved.mixed.filter((hex): hex is string => typeof hex === "string" && /^#[0-9A-F]{6}$/i.test(hex)).slice(0, MOST_MIXED) : [],
  };
  return current;
}

export function setPreferences(change: Partial<Preferences>) {
  current = { ...read(), ...change };
  try { window.localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* Kept for this visit only. */ }
  listeners.forEach((listener) => listener());
}

/** Keeps a color they mixed, so it is there for the next picture too. */
export function keepMixed(hex: string) {
  const { mixed } = read();
  if (mixed[0] !== hex) setPreferences({ mixed: [hex, ...mixed.filter((other) => other !== hex)].slice(0, MOST_MIXED) });
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

export const usePreferences = () => useSyncExternalStore(subscribe, read, () => DEFAULTS);
