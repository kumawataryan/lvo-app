"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { DownloadQuota, PlanDay } from "@/lib/downloads/quota-shared";
import { afterMaking } from "@/lib/making/store";
import { bumpCountById } from "@/lib/templates/counts-client";

/** One shared copy of today's quota, so every download button and the navbar agree. Undefined until loaded; null when there is no limit. */
let quota: DownloadQuota | null | undefined;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

const isQuota = (value: unknown): value is DownloadQuota => Boolean(value) && typeof (value as DownloadQuota).left === "number" && typeof (value as DownloadQuota).limit === "number";

/** Takes the quota a server answer carried (a download, or the quota check) and shows it everywhere. */
export function setDownloadQuota(value: unknown) {
  const next = isQuota(value) ? value : value === null ? null : undefined;
  if (next === undefined) return;
  quota = next;
  listeners.forEach((listener) => listener());
}

/** Today's quota as last heard from the server, for code that runs outside a component (e.g. right after a download). */
export const getDownloadQuota = () => quota;

/** What someone with a plan has left today, as the last download answer said. Null for everyone else. */
let planDay: PlanDay | null = null;
export const getPlanDay = () => planDay;
const isPlanDay = (value: unknown): value is PlanDay => Boolean(value) && typeof (value as PlanDay).premiumLeft === "number" && typeof (value as PlanDay).freeLeft === "number";

/** Why the plan screen is showing: today's free downloads are used up ("limit"), the craft is a paid one ("paid"), or a whole set was asked for ("set"). Null while closed. */
export type PaywallReason = "limit" | "paid" | "set";
let limitOpen: PaywallReason | null = null;
export function openDownloadLimit(reason: PaywallReason = "limit") { limitOpen = reason; listeners.forEach((listener) => listener()); }
export function closeDownloadLimit() { limitOpen = null; listeners.forEach((listener) => listener()); }
export function useDownloadLimitOpen() { return useSyncExternalStore(subscribe, () => limitOpen, () => null); }

// The crafts this person has downloaded before: getting one again does not use a free download, so its buttons
// stay open even when today's free downloads are used up.
let downloaded = new Set<string>();
export function setDownloaded(ids: string[]) { downloaded = new Set(ids); listeners.forEach((listener) => listener()); }
export function noteDownloaded(id: string) { if (downloaded.has(id)) return; downloaded = new Set(downloaded).add(id); listeners.forEach((listener) => listener()); }
export function useHasDownloaded(id: string) { return useSyncExternalStore(subscribe, () => downloaded.has(id), () => false); }
/** Every craft downloaded before, as far as it is known yet. */
const NONE: ReadonlySet<string> = new Set();
export function useDownloadedIds(): ReadonlySet<string> { return useSyncExternalStore(subscribe, () => downloaded, () => NONE); }
/** Whether this craft was downloaded before, for code that runs outside a component. */
export const hasDownloaded = (id: string) => downloaded.has(id);

// While files are being got ready to print one after another (lib/print-drag/store.ts), the plan screen that
// follows the last free download waits: it would otherwise open over the print that is still on its way.
let limitPromptHeld = false;
let limitPromptOwed = false;
export function holdLimitPrompt(on: boolean) {
  limitPromptHeld = on;
  if (on || !limitPromptOwed) return;
  limitPromptOwed = false;
  window.setTimeout(() => afterMaking(() => openDownloadLimit("limit")), 600);
}

/**
 * Takes the answer of a download request. When it was refused for the day's limit the plan screen opens at once;
 * when it used the last free download, the plan screen follows a moment later, once the download has started.
 */
export function noteDownloadAnswer(data: { quota?: unknown; limitReached?: unknown; planDay?: unknown; templateId?: unknown }, what: "downloads" | "prints" = "downloads") {
  if (typeof data.templateId === "string") {
    noteDownloaded(data.templateId);
    bumpCountById(data.templateId, what, 1);
  }
  const before = quota;
  planDay = isPlanDay(data.planDay) ? data.planDay : null;
  setDownloadQuota(data.quota);
  if (data.limitReached) openDownloadLimit();
  else if (quota && quota.left === 0 && (!before || before.left > 0)) {
    if (limitPromptHeld) limitPromptOwed = true;
    else window.setTimeout(() => afterMaking(() => openDownloadLimit("limit")), 1600);
  }
}

export function refreshDownloadQuota() {
  loading ??= fetch("/api/downloads/quota")
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => { if (data) setDownloadQuota(data.quota); })
    .catch(() => undefined)
    .finally(() => { loading = null; });
  return loading;
}

/** Today's free downloads for this visitor. Undefined while loading (or for subscribers, who are never asked). */
export function useDownloadQuota(enabled: boolean) {
  const value = useSyncExternalStore(subscribe, () => quota, () => undefined);
  useEffect(() => {
    if (!enabled) return;
    // A new day brings new downloads: ask again once the reset time has passed, and when the tab is opened again.
    const stale = () => quota === undefined || (quota !== null && Date.parse(quota.resetsAt) <= Date.now());
    if (stale()) void refreshDownloadQuota();
    const onVisible = () => { if (document.visibilityState === "visible" && stale()) void refreshDownloadQuota(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [enabled]);
  return enabled ? value ?? undefined : undefined;
}
