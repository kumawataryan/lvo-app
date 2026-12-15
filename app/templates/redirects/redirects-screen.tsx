"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, LoaderCircle, Plus, Search, Trash2 } from "lucide-react";

import { TemplateTopBar, tabRoute } from "@/components/craft-app";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";

export type AdminRedirect = {
  id: string;
  kind: "template" | "category";
  oldPath: string;
  newPath: string;
  name: string;
  /** False when the page it points to is a draft or hidden, so the redirect currently leads nowhere useful. */
  live: boolean;
  createdAt: string;
};

const inputClass = "h-12 w-full rounded-xl bg-[#f2f2f2] px-4 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2";
const dateFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });

export function RedirectsScreen({ initialRedirects, notSetUp, subscribed }: { initialRedirects: AdminRedirect[]; notSetUp: boolean; subscribed: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [removing, setRemoving] = useState<AdminRedirect | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ kind: "template" as "template" | "category", oldSlug: "", targetSlug: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const needle = query.trim().toLowerCase();
  const visible = needle
    ? initialRedirects.filter((item) => `${item.oldPath} ${item.newPath} ${item.name}`.toLowerCase().includes(needle))
    : initialRedirects;
  const prefix = form.kind === "template" ? "/t/" : "/categories/";

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    setError("");
    const response = await fetch(`/api/redirects/${removing.id}`, { method: "DELETE" });
    setBusy(false);
    if (!response.ok) {
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      setError(result.error || "Could not remove this redirect.");
      return;
    }
    setRemoving(null);
    router.refresh();
  };

  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const response = await fetch("/api/redirects", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    setBusy(false);
    if (!response.ok) {
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      setError(result.error || "Could not add this redirect.");
      return;
    }
    setAdding(false);
    setForm({ kind: form.kind, oldSlug: "", targetSlug: "" });
    router.refresh();
  };

  return (
    <section className="fixed inset-0 flex flex-col bg-white text-black">
      <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} onTabChange={(tab) => router.push(tabRoute(tab))} alwaysShowNav hideDesktopActions />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
        <div className="mx-auto flex w-full max-w-3xl flex-col px-5 pb-[calc(24px+env(safe-area-inset-bottom))] pt-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-2xl font-semibold tracking-tight">Redirects</p>
            <button type="button" disabled={notSetUp} onClick={() => { setError(""); setAdding(true); }} className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition active:scale-95 disabled:opacity-40">
              <Plus className="h-4 w-4" />Add redirect
            </button>
          </div>
          <p className="mt-1 text-sm text-black/60">When a template or category link changes, the old link is saved here and sends visitors to the new one automatically.</p>

          {notSetUp ? (
            <p className="mt-6 flex gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              Redirects aren&apos;t set up in the database yet. Apply the slug_redirects migration, then reload this page.
            </p>
          ) : (
            <>
              {initialRedirects.length > 5 ? (
                <label className="mt-5 flex h-12 items-center gap-2 rounded-xl bg-[#f2f2f2] px-4 ring-black/10 focus-within:ring-2">
                  <Search aria-hidden="true" className="h-4 w-4 text-black/55" />
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search links or names" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" />
                </label>
              ) : null}

              <ul className="mt-5 space-y-2">
                {visible.length === 0 ? (
                  <li className="rounded-xl bg-[#f2f2f2] px-4 py-6 text-center text-sm text-black/60">{needle ? "No redirects match your search." : "No redirects yet. They appear here when you change a link."}</li>
                ) : null}
                {visible.map((item) => (
                  <li key={item.id} className="flex items-center gap-2 rounded-xl bg-[#f2f2f2] p-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{item.name}</p>
                      <p className="mt-1 flex min-w-0 items-center gap-1.5 font-mono text-xs text-black/60">
                        <span className="truncate line-through decoration-black/25">{item.oldPath}</span>
                        <ArrowRight aria-hidden="true" className="h-3 w-3 shrink-0" />
                        <span className="truncate text-black/75">{item.newPath}</span>
                      </p>
                      <p className="mt-1 text-[11px] text-black/55">
                        {item.kind === "template" ? "Template" : "Category"} · {dateFormat.format(new Date(item.createdAt))}
                        {item.live ? "" : <span className="text-amber-700"> · Target isn&apos;t live, so visitors go to the homepage</span>}
                      </p>
                    </div>
                    <button type="button" aria-label={`Remove redirect from ${item.oldPath}`} onClick={() => { setError(""); setRemoving(item); }} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-black/55 transition hover:bg-red-50 hover:text-red-600 active:scale-95">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      <Drawer open={Boolean(removing)} onOpenChange={(open) => { if (!open && !busy) setRemoving(null); }}>
        <DrawerContent>
          <div aria-hidden="true" className="mx-auto mb-5 h-1.5 w-10 rounded-full bg-black/15 md:hidden" />
          <DrawerTitle className="text-xl font-semibold tracking-tight">Remove this redirect?</DrawerTitle>
          <DrawerDescription className="mt-2 text-sm leading-6 text-black/60">
            <span className="font-mono text-black/70">{removing?.oldPath}</span> will stop going to {removing?.name}. Anyone using the old link will {removing?.kind === "template" ? "land on the homepage" : "see “not found”"}.
          </DrawerDescription>
          {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
          <button type="button" disabled={busy} onClick={() => void remove()} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-600 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-60">
            {busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : null}Remove redirect
          </button>
          <button type="button" disabled={busy} onClick={() => setRemoving(null)} className="mt-2 h-12 w-full rounded-xl bg-[#f2f2f2] text-sm font-semibold text-black disabled:opacity-50">Cancel</button>
        </DrawerContent>
      </Drawer>

      <Drawer open={adding} onOpenChange={(open) => { if (!open && !busy) setAdding(false); }}>
        <DrawerContent>
          <div aria-hidden="true" className="mx-auto mb-5 h-1.5 w-10 rounded-full bg-black/15 md:hidden" />
          <DrawerTitle className="text-xl font-semibold tracking-tight">Add a redirect</DrawerTitle>
          <DrawerDescription className="mt-2 text-sm leading-6 text-black/60">For links that changed before redirects were saved automatically. You can paste full links.</DrawerDescription>
          <form onSubmit={add} className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#f2f2f2] p-1">
              {(["template", "category"] as const).map((kind) => (
                <button key={kind} type="button" aria-pressed={form.kind === kind} onClick={() => setForm({ ...form, kind })} className={`h-10 rounded-lg text-sm font-semibold transition ${form.kind === kind ? "bg-white text-black shadow-sm" : "text-black/60"}`}>
                  {kind === "template" ? "Template" : "Category"}
                </button>
              ))}
            </div>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Old link</span>
              <div className="flex h-12 items-center rounded-xl bg-[#f2f2f2] pl-4 text-sm ring-black/10 focus-within:ring-2">
                <span className="shrink-0 text-black/55">{prefix}</span>
                <input required value={form.oldSlug} onChange={(event) => setForm({ ...form, oldSlug: event.target.value })} placeholder="old-link" className="h-full min-w-0 flex-1 bg-transparent pr-4 outline-none" />
              </div>
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Goes to</span>
              <div className="flex h-12 items-center rounded-xl bg-[#f2f2f2] pl-4 text-sm ring-black/10 focus-within:ring-2">
                <span className="shrink-0 text-black/55">{prefix}</span>
                <input required value={form.targetSlug} onChange={(event) => setForm({ ...form, targetSlug: event.target.value })} placeholder="current-link" className="h-full min-w-0 flex-1 bg-transparent pr-4 outline-none" />
              </div>
              <p className="mt-1.5 text-xs text-black/55">The current link of the {form.kind}.</p>
            </label>
            {error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
            <button type="submit" disabled={busy || !form.oldSlug.trim() || !form.targetSlug.trim()} className={`${inputClass} flex items-center justify-center gap-2 bg-brand font-semibold text-white disabled:opacity-50`}>
              {busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Plus className="h-4 w-4" />}Add redirect
            </button>
          </form>
        </DrawerContent>
      </Drawer>
    </section>
  );
}
