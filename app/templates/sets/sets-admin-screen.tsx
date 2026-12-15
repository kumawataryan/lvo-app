"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowDown, ArrowUp, FileText, LoaderCircle, Plus, Search, Trash2, Upload, X } from "lucide-react";

import { TemplateTopBar, tabRoute } from "@/components/craft-app";
import { setCover, type AdminSet } from "@/lib/sets/types";
import { searchTemplates } from "@/lib/templates/client";
import { slugify } from "@/lib/templates/slug";
import { BackButton } from "@/components/back-button";

type Item = AdminSet["items"][number];
type Draft = { id: string | null; name: string; slug: string; description: string; status: "draft" | "published"; printablePath: string | null; items: Item[] };

const inputClass = "h-12 w-full rounded-xl bg-[#f2f2f2] px-4 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2";
const labelClass = "mb-1.5 block text-xs font-semibold text-black/55";
const emptyDraft = (): Draft => ({ id: null, name: "", slug: "", description: "", status: "draft", printablePath: null, items: [] });
const fileName = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** Sends the combined file straight to storage, reporting progress, and resolves with where it was saved. */
async function uploadSetFile(file: File, name: string, onProgress: (fraction: number) => void) {
  const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "pdf";
  const response = await fetch("/api/dropbox/upload-link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ uploadGroup: crypto.randomUUID(), folder: "printable", extension, name: `${name || "set"} full set` }) });
  const link = (await response.json().catch(() => ({}))) as { path?: string; uploadUrl?: string; error?: string };
  if (!response.ok || !link.path || !link.uploadUrl) throw new Error(link.error || "Could not prepare the upload.");
  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", link.uploadUrl!);
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(event.loaded / event.total); };
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : reject(new Error(`Upload failed (${request.status}). Pick the file again.`)));
    request.onerror = () => reject(new Error("The connection dropped while uploading."));
    request.send(file);
  });
  return link.path;
}

export function SetsAdminScreen({ initialSets, notSetUp, subscribed }: { initialSets: AdminSet[]; notSetUp: boolean; subscribed: boolean }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [upload, setUpload] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Item[] | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const patch = (values: Partial<Draft>) => setDraft((current) => (current ? { ...current, ...values } : current));

  // Crafts to add are found by name, a moment after typing stops.
  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchTemplates(term, 8, controller.signal)
        .then((found) => setResults(found.map((template) => ({ id: template.id, title: template.title, image: setCover(template), published: true }))))
        .catch(() => { if (!controller.signal.aborted) setResults([]); });
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query]);

  const move = (index: number, by: number) => setDraft((current) => {
    if (!current) return current;
    const items = [...current.items];
    const [item] = items.splice(index, 1);
    items.splice(index + by, 0, item);
    return { ...current, items };
  });

  const pickFile = async (file: File | undefined) => {
    if (!file || !draft) return;
    setError("");
    setUpload(0);
    try {
      patch({ printablePath: await uploadSetFile(file, draft.name, setUpload) });
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "The file could not be uploaded.");
    }
    setUpload(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    setError("");
    const response = await fetch("/api/sets/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: draft.id, name: draft.name, slug: draft.slug, description: draft.description, status: draft.status, printablePath: draft.printablePath, templateIds: draft.items.map((item) => item.id) }) });
    setBusy(false);
    if (!response.ok) {
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      setError(result.error || "Could not save this set.");
      return;
    }
    setDraft(null);
    router.refresh();
  };

  const remove = async () => {
    if (!draft?.id || !window.confirm(`Delete the set “${draft.name}”? Its crafts stay in the library.`)) return;
    setBusy(true);
    setError("");
    const response = await fetch(`/api/sets/admin?id=${draft.id}`, { method: "DELETE" });
    setBusy(false);
    if (!response.ok) { setError("Could not delete this set."); return; }
    setDraft(null);
    router.refresh();
  };

  const chosen = new Set(draft?.items.map((item) => item.id));
  const found = query.trim().length >= 2 ? results : null;

  return (
    <section className="fixed inset-0 flex flex-col bg-white text-black">
      <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} onTabChange={(tab) => router.push(tabRoute(tab))} alwaysShowNav hideDesktopActions />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
        <div className="mx-auto flex w-full max-w-3xl flex-col px-5 pb-[calc(24px+env(safe-area-inset-bottom))] pt-2">
          {draft ? (
            <>
              <div className="flex items-center gap-3">
                <BackButton label="Back to sets" onClick={() => { setDraft(null); setError(""); }} />
                <p className="min-w-0 flex-1 truncate text-2xl font-semibold tracking-tight">{draft.id ? "Edit set" : "New set"}</p>
                {draft.id ? <button type="button" aria-label="Delete set" disabled={busy} onClick={remove} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#f2f2f2] transition hover:bg-red-50 hover:text-red-600 active:scale-95"><Trash2 className="h-4 w-4" /></button> : null}
              </div>

              <label className="mt-6 block"><span className={labelClass}>Name</span><input value={draft.name} maxLength={120} onChange={(event) => patch({ name: event.target.value })} placeholder="Alphabet pack" className={inputClass} /></label>
              <label className="mt-4 block"><span className={labelClass}>Link name</span><input value={draft.slug} onChange={(event) => patch({ slug: event.target.value })} placeholder={slugify(draft.name) || "alphabet-pack"} className={`${inputClass} font-mono`} /><span className="mt-1.5 block text-xs text-black/55">Old links to /sets/{slugify(draft.slug || draft.name) || "…"} open the set on the Sets page</span></label>
              <label className="mt-4 block"><span className={labelClass}>Short description (optional)</span><textarea value={draft.description} maxLength={400} rows={2} onChange={(event) => patch({ description: event.target.value })} className={`${inputClass} h-auto py-3`} /></label>

              <p className="mt-7 text-sm font-semibold">Crafts in this set <span className="font-normal text-black/55">· {draft.items.length}</span></p>
              <p className="mt-0.5 text-xs text-black/55">They show in this order. Use the arrows to move one up or down.</p>
              <ul className="mt-3 space-y-2">
                {draft.items.map((item, index) => (
                  <li key={item.id} className="flex items-center gap-3 rounded-xl bg-[#f2f2f2] p-2">
                    <span className="w-5 shrink-0 text-center text-xs font-semibold text-black/55">{index + 1}</span>
                    <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-black/5">{item.image ? <Image src={item.image} alt="" fill sizes="48px" className="object-cover" /> : null}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{item.title}</span>{item.published ? null : <span className="text-[11px] text-amber-700">Not published, so visitors won&apos;t see it in the set</span>}</span>
                    <button type="button" aria-label={`Move ${item.title} up`} disabled={index === 0} onClick={() => move(index, -1)} className="flex h-9 w-9 items-center justify-center rounded-lg bg-white transition active:scale-90 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" aria-label={`Move ${item.title} down`} disabled={index === draft.items.length - 1} onClick={() => move(index, 1)} className="flex h-9 w-9 items-center justify-center rounded-lg bg-white transition active:scale-90 disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
                    <button type="button" aria-label={`Remove ${item.title}`} onClick={() => patch({ items: draft.items.filter((other) => other.id !== item.id) })} className="flex h-9 w-9 items-center justify-center rounded-lg bg-white transition hover:text-red-600 active:scale-90"><X className="h-4 w-4" /></button>
                  </li>
                ))}
                {draft.items.length ? null : <li className="rounded-xl bg-[#f2f2f2] px-4 py-5 text-center text-sm text-black/60">No crafts yet. Search below to add some.</li>}
              </ul>
              <label className="mt-3 flex h-12 items-center gap-2 rounded-xl bg-[#f2f2f2] px-4 ring-black/10 focus-within:ring-2">
                <Search aria-hidden="true" className="h-4 w-4 text-black/55" />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search crafts to add" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" />
              </label>
              {found ? (
                <ul className="mt-2 space-y-1.5">
                  {found.length ? found.map((item) => (
                    <li key={item.id}>
                      <button type="button" disabled={chosen.has(item.id)} onClick={() => patch({ items: [...draft.items, item] })} className="flex w-full items-center gap-3 rounded-xl border border-black/10 p-2 text-left transition hover:bg-[#f7f7f7] active:scale-[0.99] disabled:opacity-40">
                        <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-black/5">{item.image ? <Image src={item.image} alt="" fill sizes="40px" className="object-cover" /> : null}</span>
                        <span className="min-w-0 flex-1 truncate text-sm">{item.title}</span>
                        <span className="shrink-0 pr-1 text-xs font-semibold text-black/60">{chosen.has(item.id) ? "Added" : "Add"}</span>
                      </button>
                    </li>
                  )) : <li className="px-1 py-2 text-sm text-black/55">No crafts match “{query.trim()}”.</li>}
                </ul>
              ) : null}

              <p className="mt-7 text-sm font-semibold">Full-set file</p>
              <p className="mt-0.5 text-xs text-black/55">One PDF with every craft of the set. Subscribers download or print it in one go.</p>
              <input ref={fileInput} type="file" accept=".pdf,.zip,application/pdf" className="hidden" onChange={(event) => void pickFile(event.target.files?.[0])} />
              <div className="mt-3 flex items-center gap-3 rounded-xl bg-[#f2f2f2] p-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white"><FileText className="h-5 w-5 text-black/60" /></span>
                <span className="min-w-0 flex-1 truncate text-sm">{upload !== null ? `Uploading… ${Math.round(upload * 100)}%` : draft.printablePath ? fileName(draft.printablePath) : "No file yet"}</span>
                {draft.printablePath && upload === null ? <button type="button" aria-label="Remove the file" onClick={() => patch({ printablePath: null })} className="flex h-9 w-9 items-center justify-center rounded-lg bg-white transition hover:text-red-600 active:scale-90"><X className="h-4 w-4" /></button> : null}
                <button type="button" disabled={upload !== null} onClick={() => fileInput.current?.click()} className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-semibold transition active:scale-95 disabled:opacity-50">{upload !== null ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}{draft.printablePath ? "Replace" : "Upload"}</button>
              </div>

              <button type="button" role="switch" aria-checked={draft.status === "published"} onClick={() => patch({ status: draft.status === "published" ? "draft" : "published" })} className="mt-7 flex h-12 w-full items-center justify-between rounded-xl bg-[#f2f2f2] px-4 text-sm font-medium">
                Published
                <span className={`relative h-6 w-11 rounded-full transition ${draft.status === "published" ? "bg-brand" : "bg-black/15"}`}><span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${draft.status === "published" ? "left-6" : "left-1"}`} /></span>
              </button>

              {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
              <button type="button" disabled={busy || upload !== null || !draft.name.trim()} onClick={save} className="mt-5 flex h-12 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50">{busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}Save set</button>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="text-2xl font-semibold tracking-tight">Sets</p>
                <button type="button" disabled={notSetUp} onClick={() => { setError(""); setQuery(""); setDraft(emptyDraft()); }} className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition active:scale-95 disabled:opacity-40"><Plus className="h-4 w-4" />New set</button>
              </div>
              <p className="mt-1 text-sm text-black/60">Group crafts that belong together. Visitors browse a set like a playlist, and subscribers can download the whole set at once.</p>
              {notSetUp ? (
                <p className="mt-6 flex gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800"><AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />Sets aren&apos;t set up in the database yet. Apply the template_sets migration, then reload this page.</p>
              ) : (
                <ul className="mt-5 space-y-2">
                  {initialSets.length ? null : <li className="rounded-xl bg-[#f2f2f2] px-4 py-6 text-center text-sm text-black/60">No sets yet. Create the first one.</li>}
                  {initialSets.map((set) => (
                    <li key={set.id}>
                      <button type="button" onClick={() => { setError(""); setQuery(""); setDraft({ id: set.id, name: set.name, slug: set.slug, description: set.description, status: set.status, printablePath: set.printablePath, items: set.items }); }} className="flex w-full items-center gap-3 rounded-xl bg-[#f2f2f2] p-3 text-left transition active:scale-[0.99]">
                        <span className="grid h-14 w-14 shrink-0 grid-cols-2 grid-rows-2 gap-0.5 overflow-hidden rounded-lg bg-white">
                          {Array.from({ length: 4 }, (_, index) => <span key={index} className="relative bg-black/5">{set.items[index]?.image ? <Image src={set.items[index].image!} alt="" fill sizes="28px" className="object-cover" /> : null}</span>)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{set.name}</span>
                          <span className="mt-0.5 block truncate text-xs text-black/55">{set.items.length} {set.items.length === 1 ? "craft" : "crafts"} · {set.printablePath ? "Full-set file added" : "No full-set file"}</span>
                        </span>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${set.status === "published" ? "bg-emerald-100 text-emerald-700" : "bg-black/[0.06] text-black/55"}`}>{set.status === "published" ? "Published" : "Draft"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
