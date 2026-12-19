import { translator } from "@/i18n/outside-react";
import { withContentLang } from "@/lib/content/lang-param";
import type { TemplateSetDetail, TemplateSetSummary } from "@/lib/sets/types";

export async function fetchSets(signal?: AbortSignal): Promise<TemplateSetSummary[]> {
  const response = await fetch(withContentLang("/api/sets"), { signal });
  if (!response.ok) return [];
  return ((await response.json()) as { sets?: TemplateSetSummary[] }).sets ?? [];
}

/** One set with all of its crafts, or null when it is gone. */
export async function fetchSet(slug: string, signal?: AbortSignal): Promise<TemplateSetDetail | null> {
  const response = await fetch(withContentLang(`/api/sets?slug=${encodeURIComponent(slug)}`), { signal });
  if (!response.ok) return null;
  return ((await response.json()) as { set?: TemplateSetDetail | null }).set ?? null;
}

/** The set to show beside a craft (the one the visitor came from, when given), or null. */
export async function fetchSetForTemplate(templateSlug: string, setSlug: string | null, signal?: AbortSignal): Promise<TemplateSetDetail | null> {
  const params = new URLSearchParams({ template: templateSlug });
  if (setSlug) params.set("set", setSlug);
  const response = await fetch(withContentLang(`/api/sets?${params}`), { signal });
  if (!response.ok) return null;
  return ((await response.json()) as { set?: TemplateSetDetail | null }).set ?? null;
}

/** What happened when the whole set was asked for: it started, or the visitor has to sign in or subscribe first. */
export type SetFileResult = "started" | "signin" | "subscribe" | "failed";

async function loadSetFile(slug: string): Promise<{ result: SetFileResult; file?: Blob; filename?: string; message?: string }> {
  const linkResponse = await fetch(`/api/sets/${slug}/download`);
  const link = (await linkResponse.json().catch(() => ({}))) as { url?: string; filename?: string; error?: string };
  if (linkResponse.status === 401) return { result: "signin" };
  if (linkResponse.status === 403) return { result: "subscribe" };
  if (!linkResponse.ok || !link.url) return { result: "failed", message: link.error };
  const response = await fetch(link.url);
  if (!response.ok) return { result: "failed" };
  return { result: "started", file: await response.blob(), filename: link.filename };
}

/** Saves the combined file of a whole set. */
export async function downloadSet(slug: string): Promise<{ result: SetFileResult; message?: string }> {
  try {
    const loaded = await loadSetFile(slug);
    if (!loaded.file) return loaded;
    const objectUrl = URL.createObjectURL(loaded.file);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = loaded.filename ?? `${slug}-full-set.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return { result: "started" };
  } catch {
    return { result: "failed" };
  }
}

/** Opens the print dialog with the combined file of a whole set. */
export async function printSet(slug: string): Promise<{ result: SetFileResult; message?: string }> {
  try {
    const loaded = await loadSetFile(slug);
    if (!loaded.file) return loaded;
    if (loaded.file.type !== "application/pdf" && !loaded.filename?.endsWith(".pdf")) return { result: "failed", message: translator("sets")("cantPrintDirectly") };
    const objectUrl = URL.createObjectURL(new Blob([loaded.file], { type: "application/pdf" }));
    const frame = document.createElement("iframe");
    frame.title = translator("sets")("printFrameTitle");
    frame.style.cssText = "position:fixed;width:1px;height:1px;right:0;bottom:0;opacity:0";
    document.body.appendChild(frame);
    await new Promise<void>((resolve, reject) => {
      frame.onload = () => { try { frame.contentWindow?.focus(); frame.contentWindow?.print(); resolve(); } catch (error) { reject(error); } };
      frame.onerror = () => reject(new Error("The file could not be shown."));
      frame.src = objectUrl;
    });
    window.setTimeout(() => { frame.remove(); URL.revokeObjectURL(objectUrl); }, 60_000);
    return { result: "started" };
  } catch {
    return { result: "failed" };
  }
}
