"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { fetchTemplatePage } from "./client";
import { PAGE_SIZE } from "./page-query";
import type { PublishedTemplate, TemplatePage } from "./types";

type List = { items: PublishedTemplate[]; total: number; nextOffset: number | null };

/**
 * Where the next page starts. Pages are cached for a while, so one fetched before new templates were published can
 * still say "that's all". A full page is therefore always followed by a request for the next one; only a short
 * page ends the list.
 */
const nextOffsetOf = (offset: number, page: TemplatePage) => page.nextOffset ?? (page.data.length >= PAGE_SIZE ? offset + PAGE_SIZE : null);

function append(list: List | undefined, page: TemplatePage, offset: number): List {
  // A template published while someone scrolls shifts later pages by one, so repeats are dropped.
  const known = new Set(list?.items.map((item) => item.id));
  return { items: [...(list?.items ?? []), ...page.data.filter((item) => !known.has(item.id))], total: list?.total ?? page.total, nextOffset: nextOffsetOf(offset, page) };
}

/**
 * A list of templates loaded a page at a time. Lists already seen are kept, so switching a filter back and forth
 * doesn't ask the server again. `initial` is the server-rendered first page of `initialQuery`.
 */
export function usePagedTemplates(query: string, initialQuery: string, initial: TemplatePage | null) {
  const [lists, setLists] = useState<Record<string, List>>(() => (initial ? { [initialQuery]: append(undefined, initial, 0) } : {}));
  const [failedQuery, setFailedQuery] = useState<string | null>(null);
  const busy = useRef(new Set<string>());
  const list = lists[query];

  // `total` is the list size the first page reported. Later pages are asked for with it, so they are never an
  // older cached copy from before templates were added or removed.
  const load = useCallback(async (target: string, offset: number, total?: number) => {
    if (busy.current.has(target)) return;
    busy.current.add(target);
    try {
      const page = await fetchTemplatePage(target, offset, undefined, offset ? total : undefined);
      setLists((current) => ({ ...current, [target]: append(offset ? current[target] : undefined, page, offset) }));
      setFailedQuery((current) => (current === target ? null : current));
    } catch {
      setFailedQuery(target);
    } finally {
      busy.current.delete(target);
    }
  }, []);

  const missing = !list;
  useEffect(() => {
    if (!missing) return;
    // A moment's wait, so tapping through several filters only loads the last one.
    const timer = window.setTimeout(() => void load(query, 0), 120);
    return () => window.clearTimeout(timer);
  }, [missing, query, load]);

  const failed = failedQuery === query;
  const nextOffset = list?.nextOffset ?? null;
  const total = list?.total;
  const retry = useCallback(() => { setFailedQuery(null); void load(query, nextOffset ?? 0, total); }, [load, query, nextOffset, total]);
  // Stops by itself after a failure: continuing needs a tap, so a broken connection can't loop.
  const loadMore = useCallback(() => { if (nextOffset !== null && !failed) void load(query, nextOffset, total); }, [load, query, nextOffset, total, failed]);

  return { items: list?.items ?? null, total: list?.total ?? null, hasMore: nextOffset !== null, failed, retry, loadMore };
}
