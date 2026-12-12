"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle, Search, X } from "lucide-react";

import { useStoryPlayer } from "@/components/story-player";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { RecentSearches } from "@/components/recent-searches";
import { SearchAlerts } from "@/components/search-alerts";
import { SEARCH_ALERTS_ENABLED } from "@/lib/search/config";
import { trackSearch } from "@/lib/search/client";
import { rememberSearch } from "@/lib/search/recent";
import { startNavigationProgress } from "@/lib/navigation/progress";
import { searchTemplates } from "@/lib/templates/client";
import type { PublishedTemplate } from "@/lib/templates/types";

const RESULT_LIMIT = 8;

type ResultState = { query: string; items: PublishedTemplate[]; failed: boolean };

/** On the search page the popup opens with the term being shown. (Only runs in the browser, when it opens.) */
function currentSearchTerm() {
  return window.location.pathname === "/search" ? (new URLSearchParams(window.location.search).get("q") ?? "").slice(0, 80) : "";
}

/** A quick search popup: live results as you type, without leaving the page. */
export function SearchDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    // Phones: the popup hangs from the top, so the box and its results stay above the keyboard, and it is flicked up to close.
    <Drawer open={open} onOpenChange={onOpenChange} swipeDirection={typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches ? "up" : "down"}>
      <DrawerContent widthClassName="max-w-[560px]" placement="top" className="max-md:max-h-[62dvh] max-md:pt-5">
        {/* The body mounts each time the popup opens, so it starts fresh (or with the prefilled term). */}
        {open ? <SearchDialogBody onClose={() => onOpenChange(false)} /> : null}
      </DrawerContent>
    </Drawer>
  );
}

function SearchDialogBody({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const player = useStoryPlayer();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState(currentSearchTerm);
  const [result, setResult] = useState<ResultState>({ query: "", items: [], failed: false });
  const [highlighted, setHighlighted] = useState(0);

  const trimmed = query.trim().slice(0, 80);
  // Results belong to the text they were fetched for, so stale results never show for new text.
  const loading = Boolean(trimmed) && result.query !== trimmed;
  const items = trimmed && result.query === trimmed ? result.items : [];

  useEffect(() => {
    if (!trimmed) return;
    const controller = new AbortController();
    // Wait for a short pause in typing before searching.
    const timer = window.setTimeout(() => {
      searchTemplates(trimmed, RESULT_LIMIT, controller.signal)
        .then((items) => {
          setResult({ query: trimmed, items, failed: false });
          setHighlighted(0);
        })
        .catch((error: unknown) => {
          if ((error as { name?: string }).name === "AbortError") return;
          setResult({ query: trimmed, items: [], failed: true });
        });
    }, 220);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  // Counted once someone settles on a term, not on every keystroke.
  useEffect(() => {
    if (!trimmed || result.query !== trimmed || result.failed) return;
    const timer = window.setTimeout(() => void trackSearch(trimmed, result.items.length > 0), 1500);
    return () => window.clearTimeout(timer);
  }, [trimmed, result]);

  const go = (href: string, remembered?: string) => {
    if (remembered) {
      rememberSearch(remembered);
      if (result.query === remembered && !result.failed) void trackSearch(remembered, result.items.length > 0);
    }
    // A story that is open keeps playing in the corner, as it does when switching tabs.
    if (player.story && !player.minimized) player.minimize();
    onClose();
    startNavigationProgress(href);
    router.push(href);
  };
  const openTemplate = (template: PublishedTemplate) => go(`/t/${template.slug}`, trimmed || undefined);
  const seeAll = () => {
    if (!trimmed) return;
    go(`/search?q=${encodeURIComponent(trimmed)}`, trimmed);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && items.length) {
      event.preventDefault();
      setHighlighted((index) => (index + 1) % items.length);
    } else if (event.key === "ArrowUp" && items.length) {
      event.preventDefault();
      setHighlighted((index) => (index - 1 + items.length) % items.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (items[highlighted]) openTemplate(items[highlighted]);
      else seeAll();
    }
  };

  return (
    <>
      <DrawerTitle className="sr-only">Search templates</DrawerTitle>
      <DrawerDescription className="sr-only">Type to see matching templates. Use the arrow keys and Enter to open one.</DrawerDescription>

      <label className="flex h-14 items-center gap-3 rounded-2xl bg-[#f2f2f2] px-4 ring-black/10 focus-within:ring-2">
        {loading ? <LoaderCircle aria-hidden="true" className="h-5 w-5 shrink-0 animate-spin text-black/55" /> : <Search aria-hidden="true" className="h-5 w-5 shrink-0 text-black/55" />}
        <input
          ref={inputRef}
          autoFocus
          // A prefilled term is selected, so typing replaces it and arrow keys can still edit it.
          onFocus={(event) => event.currentTarget.select()}
          type="search"
          enterKeyHint="search"
          maxLength={80}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search crafts, coloring pages, worksheets…"
          aria-label="Search templates"
          aria-controls="search-dialog-results"
          aria-activedescendant={items[highlighted] ? `search-result-${items[highlighted].id}` : undefined}
          className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-black/55 [&::-webkit-search-cancel-button]:hidden"
        />
        {query ? (
          <button type="button" aria-label="Clear search" onClick={() => { setQuery(""); inputRef.current?.focus(); }} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-black/55 transition hover:bg-black/[0.05] hover:text-black">
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </label>

      <div className="mt-3 min-h-40">
        {!trimmed ? (
          <RecentSearches onPick={setQuery} empty={<p className="px-2 py-10 text-center text-sm text-black/55">Start typing to find a template.</p>} />
        ) : result.failed && result.query === trimmed ? (
          <p className="px-2 py-10 text-center text-sm text-black/55">Search isn&apos;t working right now. Please try again.</p>
        ) : !loading && items.length === 0 ? (
          <p className="px-2 py-10 text-center text-sm text-black/55">No templates match &ldquo;{trimmed}&rdquo;.</p>
        ) : (
          <ul id="search-dialog-results" role="listbox" aria-label="Search results" className="max-h-[46dvh] overflow-y-auto">
            {items.map((template, index) => {
              const image = template.thumbnailUrl ?? template.galleryImages[0]?.url ?? null;
              return (
                <li key={template.id} id={`search-result-${template.id}`} role="option" aria-selected={index === highlighted}>
                  <button
                    type="button"
                    onClick={() => openTemplate(template)}
                    onPointerEnter={() => setHighlighted(index)}
                    className={`flex w-full items-center gap-3 rounded-xl p-2 text-left transition ${index === highlighted ? "bg-black/[0.05]" : ""}`}
                  >
                    <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#f2eee8]">
                      {image ? <Image src={image} alt="" fill sizes="48px" className="object-cover" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-black">{template.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-black/55">
                        {template.category.name} · {template.durationMinutes} min{template.isFree ? " · Free" : ""}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {SEARCH_ALERTS_ENABLED && trimmed.length >= 3 && !loading ? <div className="mt-3"><SearchAlerts term={trimmed} /></div> : null}
      {trimmed ? (
        <button type="button" onClick={seeAll} className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#f2f2f2] text-sm font-semibold text-black transition hover:bg-[#e9e9e9] active:scale-[0.99]">
          See all results for &ldquo;{trimmed}&rdquo;
          <ArrowRight className="h-4 w-4" />
        </button>
      ) : null}
    </>
  );
}
