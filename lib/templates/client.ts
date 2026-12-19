import { withContentLang } from "@/lib/content/lang-param";
import type { PublishedTemplate, TemplatePage } from "@/lib/templates/types";

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(withContentLang(path), { signal });
  if (!response.ok) throw new Error("Unable to load templates.");
  return response.json() as Promise<T>;
}

/**
 * `query` comes from templateQueryString(). `version` is the list's total as the first page reported it: sending it
 * with later pages keeps them in step with that first page, instead of an older cached copy.
 */
export function fetchTemplatePage(query: string, offset: number, signal?: AbortSignal, version?: number) {
  const params = [query, offset ? `offset=${offset}` : "", version !== undefined ? `v=${version}` : ""].filter(Boolean).join("&");
  return getJson<TemplatePage>(`/api/templates${params ? `?${params}` : ""}`, signal);
}

export async function searchTemplates(search: string, limit: 8 | 48, signal?: AbortSignal) {
  // Same text for the same search, so it shares one cached response.
  const term = search.trim().toLowerCase().replace(/\s+/g, " ");
  return (await getJson<{ data: PublishedTemplate[] }>(`/api/templates?${new URLSearchParams({ search: term, limit: String(limit) })}`, signal)).data;
}

export async function fetchRelatedTemplates(slug: string, signal?: AbortSignal) {
  return (await getJson<{ data: PublishedTemplate[] }>(`/api/templates/related?slug=${encodeURIComponent(slug)}`, signal)).data;
}
