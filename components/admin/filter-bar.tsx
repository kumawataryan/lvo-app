"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";

/** Builds a link to this page with some query values changed; the page number resets unless it is one of them. */
function useHref() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (changes: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams);
    if (!("page" in changes)) params.delete("page");
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") params.delete(key);
      else params.set(key, value);
    }
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  };
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-center gap-2">{children}</div>;
}

/** A row of pills for one filter, e.g. Status: All · Active · Ended. */
export function FilterPills({ name, value, options }: { name: string; value: string; options: { value: string; label: ReactNode; count?: number }[] }) {
  const href = useHref();
  return (
    <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-lg bg-[#f2f2f2] p-1 [scrollbar-width:none]">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Link key={option.value} href={href({ [name]: option.value || null })} scroll={false} aria-current={selected ? "true" : undefined} className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-semibold transition ${selected ? "bg-white shadow-sm" : "text-black/60"}`}>
            {option.label}
            {option.count !== undefined ? <span className="text-xs tabular-nums text-black/45">{option.count}</span> : null}
          </Link>
        );
      })}
    </div>
  );
}

/** A search box that updates the URL a moment after typing stops, so the server filters the list. */
export function SearchBox({ value, placeholder }: { value: string; placeholder: string }) {
  const router = useRouter();
  const href = useHref();
  const [text, setText] = useState(value);
  useEffect(() => {
    if (text.trim() === value) return;
    const timer = setTimeout(() => router.replace(href({ q: text.trim() || null }), { scroll: false }), 350);
    return () => clearTimeout(timer);
  }, [text, value, router, href]);
  return (
    <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-lg bg-[#f2f2f2] px-4 ring-black/10 transition focus-within:ring-2 sm:max-w-sm">
      <Search className="h-4 w-4 shrink-0 text-black/55" strokeWidth={2.25} />
      <input value={text} onChange={(event) => setText(event.target.value)} placeholder={placeholder} className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-black/55" />
    </label>
  );
}

export function Pagination({ page, pageCount, total }: { page: number; pageCount: number; total: number }) {
  const href = useHref();
  if (pageCount <= 1) return <p className="mt-5 text-xs text-black/55">{total} {total === 1 ? "result" : "results"}</p>;
  const button = "inline-flex h-10 items-center gap-1 rounded-lg bg-[#f2f2f2] px-3.5 text-sm font-semibold transition active:scale-95 aria-disabled:pointer-events-none aria-disabled:opacity-40";
  return (
    <div className="mt-5 flex items-center justify-between gap-3">
      <p className="text-xs text-black/55">Page {page} of {pageCount} · {total} results</p>
      <div className="flex gap-2">
        <Link href={href({ page: page > 2 ? String(page - 1) : null })} aria-disabled={page <= 1} className={button}><ChevronLeft className="size-4" />Previous</Link>
        <Link href={href({ page: String(page + 1) })} aria-disabled={page >= pageCount} className={button}>Next<ChevronRight className="size-4" /></Link>
      </div>
    </div>
  );
}
