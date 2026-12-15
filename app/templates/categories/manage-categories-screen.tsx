"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, EyeOff, LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";

import { TemplateTopBar, tabRoute } from "@/components/craft-app";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { categoryPath } from "@/lib/templates/category-path";
import { HEADING_MAX, SUBTEXT_MAX, SUBTEXT_MIN, slugifyCategoryName } from "@/lib/templates/category-validation";

export type AdminTemplateCategory = {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  templateCount: number;
  heading: string;
  subtext: string;
};

type Draft = {
  id: string | null;
  name: string;
  slug: string;
  slugUnlocked: boolean;
  parentId: string;
  isActive: boolean;
  heading: string;
  subtext: string;
};

// The sheet shows the form, a summary of risky changes to confirm, a delete confirmation, or a discard prompt.
type Step = "edit" | "review" | "delete" | "discard";

// Craft Classes and Stories have their own pages, so they aren't edited here.
const SPECIAL_SLUGS = new Set(["craft-classes", "stories"]);
const inputClass = "h-12 w-full rounded-xl bg-[#f2f2f2] px-4 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2";

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
const sameName = (a: string, b: string) => a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="block">
      <span className="mb-2 block text-sm font-medium">{label}</span>
      {children}
      {hint ? <div className="mt-1.5 text-xs text-black/55">{hint}</div> : null}
    </div>
  );
}

function Notice({ tone, children }: { tone: "warn" | "error"; children: ReactNode }) {
  return (
    <p role={tone === "error" ? "alert" : undefined} className={`flex gap-2 rounded-xl px-3.5 py-3 text-xs leading-5 ${tone === "error" ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>
      <AlertTriangle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export function ManageCategoriesScreen({ initialCategories, subscribed }: { initialCategories: AdminTemplateCategory[]; subscribed: boolean }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [step, setStep] = useState<Step>("edit");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const categories = initialCategories.filter((category) => !SPECIAL_SLUGS.has(category.slug));
  const byId = new Map(categories.map((category) => [category.id, category]));
  const roots = categories.filter((category) => !category.parentId);
  const childrenOf = (id: string) => categories.filter((category) => category.parentId === id);

  const original = draft?.id ? byId.get(draft.id) ?? null : null;
  const originalHasChildren = original ? childrenOf(original.id).length > 0 : false;
  const groupName = (parentId: string | null | undefined) => (parentId ? byId.get(parentId)?.name ?? "a group" : "main categories");

  // Checks that run as the admin types.
  const name = draft?.name.trim() ?? "";
  const siblings = draft ? categories.filter((category) => (category.parentId ?? "") === draft.parentId && category.id !== draft.id) : [];
  const duplicateHere = name ? siblings.find((category) => sameName(category.name, name)) : undefined;
  const duplicateElsewhere = name && !duplicateHere ? categories.find((category) => category.id !== draft?.id && sameName(category.name, name)) : undefined;
  const slugTaken = draft ? categories.find((category) => category.id !== draft.id && category.slug === draft.slug) : undefined;
  const slugValid = draft ? /^[a-z0-9]+(-[a-z0-9]+)*$/.test(draft.slug) : false;

  const isDirty = Boolean(draft) && (original
    ? draft!.name.trim() !== original.name || draft!.slug !== original.slug || draft!.parentId !== (original.parentId ?? "") || draft!.isActive !== original.isActive || draft!.heading.trim() !== original.heading || draft!.subtext.trim() !== original.subtext
    : Boolean(draft!.name.trim() || draft!.heading.trim() || draft!.subtext.trim()));
  const subtextLength = draft ? draft.subtext.trim().replace(/\s+/g, " ").length : 0;
  const subtextValid = subtextLength === 0 || (subtextLength >= SUBTEXT_MIN && subtextLength <= SUBTEXT_MAX);

  // Changes that affect live templates or links, which the admin confirms before saving.
  const consequences: string[] = [];
  if (draft && original) {
    const count = original.templateCount;
    if (original.isActive && !draft.isActive) {
      consequences.push(original.parentId
        ? `"${original.name}" will be hidden. ${count ? `Its ${plural(count, "template")} stay published, but won't be listed under it.` : ""}`
        : `"${original.name}" will disappear from Browse and the home filters.${count ? ` Its ${plural(count, "template")} stay published.` : ""}`);
    }
    if (draft.parentId !== (original.parentId ?? "") && count) {
      consequences.push(`${plural(count, "template")} will move with it, from ${groupName(original.parentId)} to ${groupName(draft.parentId || null)}.`);
    }
  }

  // Subcategories get their group in front (diy-paper), which the address drops again: /categories/diy/paper.
  const autoSlug = (value: string, parentId: string) => {
    const own = slugifyCategoryName(value);
    return own && parentId ? `${byId.get(parentId)?.slug}-${own}` : own;
  };
  const openNew = (parentId = "") => {
    setError("");
    setStep("edit");
    setDraft({ id: null, name: "", slug: "", slugUnlocked: false, parentId, isActive: true, heading: "", subtext: "" });
  };
  const openEdit = (category: AdminTemplateCategory) => {
    setError("");
    setStep("edit");
    setDraft({ id: category.id, name: category.name, slug: category.slug, slugUnlocked: false, parentId: category.parentId ?? "", isActive: category.isActive, heading: category.heading, subtext: category.subtext });
  };
  const close = () => {
    setDraft(null);
    setStep("edit");
  };
  // Closing with unsaved changes asks first, so a stray tap or swipe doesn't lose work.
  const requestClose = () => {
    if (saving) return;
    if (isDirty && step === "edit") setStep("discard");
    else close();
  };

  const submit = async () => {
    if (!draft) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(draft.id ? `/api/template-categories/${draft.id}` : "/api/template-categories", {
        method: draft.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: draft.name, slug: draft.slug, parentId: draft.parentId || null, isActive: draft.isActive,
          // Sent only when edited.
          ...(draft.heading.trim() !== (original?.heading ?? "") ? { heading: draft.heading } : {}),
          ...(draft.subtext.trim() !== (original?.subtext ?? "") ? { subtext: draft.subtext } : {}),
        }),
      });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not save this category.");
      close();
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save this category.");
      setStep("edit");
    } finally {
      setSaving(false);
    }
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (consequences.length) setStep("review");
    else void submit();
  };

  const remove = async () => {
    if (!draft?.id) return;
    setSaving(true);
    setError("");
    const response = await fetch(`/api/template-categories/${draft.id}`, { method: "DELETE" });
    setSaving(false);
    if (!response.ok) {
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      setError(result.error || "Could not delete this category.");
      setStep("edit");
      return;
    }
    close();
    router.refresh();
  };

  const row = (category: AdminTemplateCategory, child: boolean) => (
    <div className={`flex items-center rounded-xl ${child ? "bg-white" : ""} ${category.isActive ? "" : "opacity-60"}`}>
      <button type="button" onClick={() => openEdit(category)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-3 text-left transition hover:bg-black/[0.03] active:scale-[0.99]">
        <div className="min-w-0 flex-1">
          <p className={`flex items-center gap-1.5 truncate text-sm ${child ? "font-medium" : "font-semibold"}`}>
            {category.name}
            {category.isActive ? null : <EyeOff aria-label="Hidden" className="h-3.5 w-3.5 shrink-0 text-black/55" />}
          </p>
          <p className="truncate text-xs text-black/55">{plural(category.templateCount, "template")}{category.isActive ? "" : " · Hidden"}</p>
        </div>
        <Pencil aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-black/25" />
      </button>
    </div>
  );

  const canDelete = original ? original.templateCount === 0 && !originalHasChildren : false;
  const saveDisabled = saving || !name || Boolean(duplicateHere) || !slugValid || !subtextValid || Boolean(slugTaken) || (Boolean(original) && !isDirty);

  return (
    <section className="fixed inset-0 flex flex-col bg-white text-black">
      <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} onTabChange={(tab) => router.push(tabRoute(tab))} alwaysShowNav hideDesktopActions />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
        <div className="mx-auto flex w-full max-w-3xl flex-col px-5 pb-[calc(24px+env(safe-area-inset-bottom))] pt-2">
          <div className="flex items-center justify-between gap-3">
            <p className="text-2xl font-semibold tracking-tight">Categories</p>
            <button type="button" onClick={() => openNew()} className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition active:scale-95">
              <Plus className="h-4 w-4" />Add category
            </button>
          </div>
          <p className="mt-1 text-sm text-black/60">Tap a category to edit it.</p>

          <ul className="mt-6 space-y-3">
            {roots.length === 0 ? <li className="rounded-xl bg-[#f2f2f2] px-4 py-6 text-center text-sm text-black/60">No categories yet.</li> : null}
            {roots.map((root) => {
              const children = childrenOf(root.id);
              return (
                <li key={root.id} className="rounded-2xl bg-[#f2f2f2] p-1.5">
                  {row(root, false)}
                  <div className="space-y-1.5 px-1.5 pb-1">
                    {children.map((child) => <div key={child.id}>{row(child, true)}</div>)}
                    <button type="button" onClick={() => openNew(root.id)} className="flex h-10 w-full items-center gap-2 rounded-xl px-3 text-xs font-semibold text-black/60 transition hover:bg-white/60">
                      <Plus className="h-3.5 w-3.5" />Add to {root.name}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <Drawer open={Boolean(draft)} onOpenChange={(open) => { if (!open) requestClose(); }}>
        <DrawerContent>
          {draft ? (
            <>
              <div aria-hidden="true" className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-black/15 md:hidden" />

              {step === "discard" ? (
                <>
                  <DrawerTitle className="text-xl font-semibold tracking-tight">Discard changes?</DrawerTitle>
                  <DrawerDescription className="mt-2 text-sm leading-6 text-black/60">Your edits to {draft.name.trim() ? `"${draft.name.trim()}"` : "this category"} haven&apos;t been saved.</DrawerDescription>
                  <button type="button" onClick={close} className="mt-6 h-12 w-full rounded-xl bg-red-600 text-sm font-semibold text-white transition active:scale-[0.99]">Discard</button>
                  <button type="button" onClick={() => setStep("edit")} className="mt-2 h-12 w-full rounded-xl bg-[#f2f2f2] text-sm font-semibold text-black">Keep editing</button>
                </>
              ) : step === "delete" ? (
                <>
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600"><Trash2 className="h-5 w-5" /></div>
                  <DrawerTitle className="mt-5 text-xl font-semibold tracking-tight">Delete &ldquo;{original?.name}&rdquo;?</DrawerTitle>
                  <DrawerDescription className="mt-2 text-sm leading-6 text-black/60">It has no templates, so nothing else changes. This can&apos;t be undone.</DrawerDescription>
                  <button type="button" disabled={saving} onClick={() => void remove()} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-600 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-60">
                    {saving ? <LoaderCircle className="h-5 w-5 animate-spin" /> : null}Delete category
                  </button>
                  <button type="button" disabled={saving} onClick={() => setStep("edit")} className="mt-2 h-12 w-full rounded-xl bg-[#f2f2f2] text-sm font-semibold text-black disabled:opacity-50">Cancel</button>
                </>
              ) : step === "review" ? (
                <>
                  <DrawerTitle className="text-xl font-semibold tracking-tight">Please confirm</DrawerTitle>
                  <DrawerDescription className="mt-2 text-sm leading-6 text-black/60">Saving will change what parents see:</DrawerDescription>
                  <ul className="mt-4 space-y-2">
                    {consequences.map((item) => <li key={item}><Notice tone="warn">{item}</Notice></li>)}
                  </ul>
                  <button type="button" disabled={saving} onClick={() => void submit()} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-60">
                    {saving ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Check className="h-4 w-4" />}Yes, save changes
                  </button>
                  <button type="button" disabled={saving} onClick={() => setStep("edit")} className="mt-2 h-12 w-full rounded-xl bg-[#f2f2f2] text-sm font-semibold text-black disabled:opacity-50">Go back</button>
                </>
              ) : (
                <form onSubmit={save}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <DrawerTitle className="text-xl font-semibold tracking-tight">{original ? "Edit category" : draft.parentId ? `New in ${groupName(draft.parentId)}` : "New main category"}</DrawerTitle>
                      <DrawerDescription className="mt-1 text-sm text-black/55">
                        {original ? `${plural(original.templateCount, "template")}${originalHasChildren ? ` · ${plural(childrenOf(original.id).length, "subcategory")}`.replace("subcategorys", "subcategories") : ""}` : draft.parentId ? "A subcategory, shown inside its main category." : "Shown in Browse and the home filters."}
                      </DrawerDescription>
                    </div>
                    {original ? (
                      <button type="button" aria-label="Delete category" onClick={() => { setError(""); setStep("delete"); }} disabled={!canDelete} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 transition active:scale-95 disabled:opacity-30">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>

                  <div className="mt-6 space-y-5">
                    <Field
                      label="Name"
                      hint={original && original.templateCount && !sameName(draft.name, original.name) ? "Its templates will show the new name. Use the new name in CSV imports too." : undefined}
                    >
                      <input
                        required
                        autoFocus={!original}
                        maxLength={60}
                        value={draft.name}
                        onChange={(event) => {
                          const value = event.target.value;
                          // New categories get their link from the name until it is edited by hand.
                          setDraft({ ...draft, name: value, slug: original || draft.slugUnlocked ? draft.slug : autoSlug(value, draft.parentId) });
                        }}
                        className={inputClass}
                        placeholder={draft.parentId ? "e.g. Party Hats" : "e.g. Birthday"}
                      />
                    </Field>
                    {duplicateHere ? <Notice tone="error">There&apos;s already a category called &ldquo;{duplicateHere.name}&rdquo; in {groupName(draft.parentId || null)}.</Notice> : null}
                    {duplicateElsewhere ? <Notice tone="warn">&ldquo;{duplicateElsewhere.name}&rdquo; also exists in {groupName(duplicateElsewhere.parentId)}. CSV imports match categories by name, so they won&apos;t be able to tell these apart.</Notice> : null}

                    <Field label="Heading" hint="Large title on the category page. Left empty, the default is shown.">
                      <input aria-label="Heading" maxLength={HEADING_MAX} value={draft.heading} onChange={(event) => setDraft({ ...draft, heading: event.target.value })} className={inputClass} placeholder={name || "e.g. Birthday Crafts and Printables"} />
                    </Field>
                    <Field
                      label="Subtext"
                      hint={(
                        <span className={`flex justify-between gap-3 ${subtextValid ? "" : "text-red-600"}`}>
                          <span>{subtextLength === 0 ? "Shown under the heading." : subtextLength < SUBTEXT_MIN ? `Add ${SUBTEXT_MIN - subtextLength} more.` : subtextLength > SUBTEXT_MAX ? `Remove ${subtextLength - SUBTEXT_MAX}.` : "Good length."}</span>
                          <span className="shrink-0 tabular-nums">{subtextLength} / {SUBTEXT_MIN}–{SUBTEXT_MAX}</span>
                        </span>
                      )}
                    >
                      <textarea aria-label="Subtext" rows={4} maxLength={400} value={draft.subtext} onChange={(event) => setDraft({ ...draft, subtext: event.target.value })} className="w-full resize-none rounded-xl bg-[#f2f2f2] px-4 py-3 text-sm leading-6 outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2" placeholder="What people will find here, in a sentence or two." />
                    </Field>

                    <Field
                      label="Link"
                      hint={original && draft.slug !== original.slug ? `${categoryPath(original.parentId ? byId.get(original.parentId)?.slug ?? "" : original.slug, original.parentId ? original.slug : null)} will redirect to the new link automatically.` : undefined}
                    >
                      {draft.slugUnlocked ? (
                        <div className="flex h-12 items-center rounded-xl bg-[#f2f2f2] pl-4 text-sm ring-black/10 focus-within:ring-2">
                          <span className="shrink-0 text-black/55">{draft.parentId ? "" : "/categories/"}</span>
                          <input required maxLength={80} value={draft.slug} onChange={(event) => setDraft({ ...draft, slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })} className="h-full min-w-0 flex-1 bg-transparent pr-4 outline-none" />
                        </div>
                      ) : (
                        <div className="flex h-12 items-center gap-2 rounded-xl border border-black/[0.08] pl-4 pr-1.5 text-sm">
                          <span className="min-w-0 flex-1 truncate text-black/55">{draft.slug ? categoryPath(draft.parentId ? byId.get(draft.parentId)?.slug ?? "" : draft.slug, draft.parentId ? draft.slug : null) : "/categories/…"}</span>
                          <button type="button" onClick={() => setDraft({ ...draft, slugUnlocked: true })} className="h-9 shrink-0 rounded-lg px-3 text-xs font-semibold text-black/60 transition hover:bg-black/[0.05]">Change</button>
                        </div>
                      )}
                    </Field>
                    {draft.slug && !slugValid ? <Notice tone="error">Links can only use lowercase letters, numbers and single hyphens between words.</Notice> : null}
                    {slugTaken ? <Notice tone="error">&ldquo;{slugTaken.name}&rdquo; already uses this link.</Notice> : null}

                    <Field label="Group" hint={originalHasChildren ? "It has subcategories, so it stays a main category." : undefined}>
                      <select value={draft.parentId} disabled={originalHasChildren} onChange={(event) => setDraft({ ...draft, parentId: event.target.value, slug: original || draft.slugUnlocked ? draft.slug : autoSlug(draft.name, event.target.value) })} className={`${inputClass} appearance-none disabled:text-black/40`}>
                        <option value="">None (main category)</option>
                        {roots.filter((root) => root.id !== draft.id).map((root) => <option key={root.id} value={root.id}>Inside {root.name}</option>)}
                      </select>
                    </Field>

                    <button type="button" role="switch" aria-checked={draft.isActive} onClick={() => setDraft({ ...draft, isActive: !draft.isActive })} className="flex w-full items-center gap-3 rounded-xl bg-[#f2f2f2] px-4 py-3 text-left">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">Visible on the site</span>
                        <span className="mt-0.5 block text-xs text-black/55">Turn off to hide it without deleting anything.</span>
                      </span>
                      <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${draft.isActive ? "bg-brand" : "bg-black/20"}`}>
                        <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${draft.isActive ? "left-6" : "left-1"}`} />
                      </span>
                    </button>

                    {original && !canDelete ? (
                      <p className="text-xs leading-5 text-black/55">
                        Only empty categories can be deleted. To remove this one, first {[original.templateCount ? `move its ${plural(original.templateCount, "template")}` : "", originalHasChildren ? "remove its subcategories" : ""].filter(Boolean).join(" and ")}, or just hide it.
                      </p>
                    ) : null}

                    {error ? <Notice tone="error">{error}</Notice> : null}
                  </div>

                  <div className="mt-6 flex gap-3">
                    <button type="button" onClick={requestClose} className="h-12 flex-1 rounded-xl bg-[#f2f2f2] text-sm font-semibold text-black transition active:scale-95">Cancel</button>
                    <button type="submit" disabled={saveDisabled} className="flex h-12 flex-[1.4] items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-white transition active:scale-95 disabled:opacity-50">
                      {saving ? <><LoaderCircle className="h-5 w-5 animate-spin" />Saving…</> : original ? <><Check className="h-4 w-4" />Save changes</> : <><Plus className="h-4 w-4" />Add category</>}
                    </button>
                  </div>
                </form>
              )}
            </>
          ) : null}
        </DrawerContent>
      </Drawer>
    </section>
  );
}
