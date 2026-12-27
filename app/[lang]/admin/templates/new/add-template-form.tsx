"use client";

import { syncTranslations } from "@/lib/content/browser-translator";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { isColoringCategory } from "@/lib/templates/coloring-shared";
import { removeColoringPages, saveColoringPages, type ColoringDrawing } from "@/lib/templates/make-coloring";
import { makePreviews } from "@/lib/templates/make-previews";
import { Check, ChevronDown, FileText, Link2, LoaderCircle, Plus, Search, Sparkles, Star, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";

import { VIDEO_LINK_ERROR, parseVideoEmbedUrl, videoEmbedPreviewSrc } from "@/lib/templates/video-embed";
import { slugify } from "@/lib/templates/slug";
import type { AffiliateProductOption } from "@/lib/templates/affiliate";
import type { SimilarTemplateOption } from "@/lib/templates/similar";
import { AgeRangeSelector } from "@/components/age-range-selector";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { ColoringField, useColoring } from "./coloring-field";
import { ImportTemplatesPanel } from "./import-templates-panel";
import { ImageReorderField, type TemplateImage } from "./image-reorder-field";
import { useAiFill, type AiWrite } from "./ai-draft-panel";
import type { AiDraftField, AiDraftSuggestion } from "@/lib/templates/ai-draft";
import { FilenameCopy, VimeoCopy } from "./vimeo-copy";
import { useEagerUploads, type UploadStatus } from "./use-eager-uploads";

type Category = { id: string; name: string; slug: string; parentId: string | null };

export type InitialTemplateData = {
  metaTitle: string;
  metaDescription: string;
  id: string;
  title: string;
  slug: string;
  status: string;
  description: string;
  categoryIds: string[];
  minimumAge: number;
  maximumAge: number;
  durationMinutes: number;
  difficulty: string;
  videoUrl: string;
  isFree: boolean;
  pagePicker: boolean;
  /** The pages that can be colored online, or null when it is off. */
  coloringPages: number[] | null;
  gender: "boy" | "girl" | null;
  supplies: string[];
  specs: Array<{ label: string; value: string }>;
  affiliateProductIds: string[];
  similarOptions: SimilarTemplateOption[];
  tags: string[];
  printablePath: string;
  /** The US Letter file, "" when the craft has none. */
  letterPath: string;
  images: Array<{ path: string; url: string }>;
};

const MAX_IMAGES = 30;
const PRINTABLE_EXTENSIONS = ["pdf", "zip", "jpg", "jpeg", "png", "webp"];
const PRINTABLE_ACCEPT = "application/pdf,application/zip,application/x-zip-compressed,image/jpeg,image/png,image/webp";

function fileExtension(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "");
  return extension || (file.type === "application/pdf" ? "pdf" : "bin");
}

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function filenameFromPath(path: string) {
  return path.split("/").pop() || path;
}

/** Reads a JSON body without throwing: an HTML error page or empty body becomes a readable error instead of "Unexpected token <". */
async function readJsonResponse<T extends object>(response: Response): Promise<T & { error?: string }> {
  const payload = await response.json().catch(() => null) as (T & { error?: string }) | null;
  return payload ?? ({ error: `The server returned an unexpected response (${response.status}).` } as T & { error?: string });
}

/** Browser network failures (TypeError: "Failed to fetch") are retried a couple of times; HTTP errors are returned as-is. */
async function withNetworkRetry<T>(task: () => Promise<T>, attempts = 3): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await task();
    } catch (error) {
      if (!(error instanceof TypeError) || attempt >= attempts) throw toUploadError(error);
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
}

function toUploadError(error: unknown) {
  if (error instanceof TypeError) return new Error("The connection dropped while uploading. Check your internet connection and try again.");
  return error instanceof Error ? error : new Error("Upload failed. Please try again.");
}

const SAVE_TIMEOUT_MS = 45_000;

function printableUploadLabel(status: UploadStatus | undefined) {
  if (!status) return "Ready to upload";
  if (status.state === "uploading") return status.progress ? `Uploading ${status.progress}%` : "Uploading…";
  if (status.state === "error") return "Upload failed · retries when you save";
  return "Uploaded";
}

function saveErrorMessage(error: unknown) {
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return "Saving is taking longer than usual. Press save again — it won't create a duplicate.";
  }
  if (error instanceof DOMException && error.name === "AbortError") return "An upload was cancelled. Press save again.";
  return toUploadError(error).message;
}

function deleteInBackground(paths: string[]) {
  const dropbox = paths.filter((path) => path.startsWith("/lvo-files/"));
  const media = paths.filter((path) => !path.startsWith("/lvo-files/"));
  const send = (url: string, list: string[]) => {
    for (let index = 0; index < list.length; index += 12) {
      void fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paths: list.slice(index, index + 12) }), keepalive: true }).catch(() => undefined);
    }
  };
  if (dropbox.length) send("/api/dropbox/delete", dropbox);
  if (media.length) send("/api/templates/media-delete", media);
}

export function AddTemplateForm({ categories, initialData, affiliateOptions = [] }: { categories: Category[]; initialData?: InitialTemplateData; affiliateOptions?: AffiliateProductOption[] }) {
  const router = useRouter();
  const editing = Boolean(initialData);
  const [mode, setMode] = useState<"single" | "import">("single");
  const [title, setTitle] = useState(initialData?.title ?? "");
  // New templates follow the title until the author edits the slug by hand; existing slugs are kept as-is.
  const [slug, setSlug] = useState(initialData?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialData));
  // Latest server answer for a slug; only trusted while it matches what's in the field.
  const [slugCheck, setSlugCheck] = useState<{ slug: string; available: boolean; suggestion: string } | null>(null);
  const normalizedSlug = slugify(slug) || slugify(title);
  const slugUnchanged = Boolean(initialData) && normalizedSlug === initialData?.slug;
  const currentSlugCheck = slugUnchanged
    ? { slug: normalizedSlug, available: true, suggestion: normalizedSlug }
    : slugCheck?.slug === normalizedSlug ? slugCheck : null;
  const slugTaken = Boolean(currentSlugCheck && !currentSlugCheck.available);
  const [description, setDescription] = useState(initialData?.description ?? "");
  const [metaTitle, setMetaTitle] = useState(initialData?.metaTitle ?? "");
  const [metaDescription, setMetaDescription] = useState(initialData?.metaDescription ?? "");
  const [seoOpen, setSeoOpen] = useState(Boolean(initialData?.metaTitle || initialData?.metaDescription));
  const [categoryIds, setCategoryIds] = useState<string[]>(initialData?.categoryIds ?? []);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const [minimumAge, setMinimumAge] = useState(String(initialData?.minimumAge ?? 4));
  const [maximumAge, setMaximumAge] = useState(String(initialData?.maximumAge ?? 8));
  const [duration, setDuration] = useState(String(initialData?.durationMinutes ?? 15));
  const [difficulty, setDifficulty] = useState(initialData?.difficulty ?? "easy");
  const [supplies, setSupplies] = useState(initialData?.supplies.join(", ") ?? "");
  const [specs, setSpecs] = useState<Array<{ id: string; label: string; value: string }>>(
    () => initialData?.specs.map((spec) => ({ id: crypto.randomUUID(), label: spec.label, value: spec.value })) ?? [],
  );
  const [affiliateIds, setAffiliateIds] = useState<string[]>(initialData?.affiliateProductIds ?? []);
  const [similarSelected, setSimilarSelected] = useState<SimilarTemplateOption[]>(initialData?.similarOptions ?? []);
  const [similarResults, setSimilarResults] = useState<SimilarTemplateOption[]>([]);
  const [similarOpen, setSimilarOpen] = useState(false);
  const [similarQuery, setSimilarQuery] = useState("");
  useEffect(() => {
    if (!similarOpen) return;
    const handle = window.setTimeout(() => {
      const params = new URLSearchParams({ q: similarQuery, exclude: initialData?.id ?? "" });
      fetch(`/api/templates/similar-search?${params}`)
        .then((response) => (response.ok ? response.json() : { options: [] }))
        .then((data: { options?: SimilarTemplateOption[] }) => setSimilarResults(data.options ?? []))
        .catch(() => setSimilarResults([]));
    }, 250);
    return () => window.clearTimeout(handle);
  }, [similarOpen, similarQuery, initialData?.id]);

  // Check the slug as the author types. A slug made from the title quietly moves to the next free
  // one (slug-2, slug-3, …); a slug typed by hand is left alone and flagged instead.
  useEffect(() => {
    if (!normalizedSlug || slugUnchanged) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ slug: normalizedSlug, excludeId: initialData?.id ?? "" });
      fetch(`/api/templates/slug-check?${params}`, { signal: controller.signal })
        .then((response) => (response.ok ? response.json() : null))
        .then((result: { slug: string; available: boolean; suggestion: string } | null) => {
          if (!result) return;
          setSlugCheck(result);
          if (!result.available && !slugTouched) setSlug(result.suggestion);
        })
        .catch(() => undefined);
    }, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [normalizedSlug, slugUnchanged, slugTouched, initialData?.id]);
  const [affiliateOpen, setAffiliateOpen] = useState(false);
  const [affiliateQuery, setAffiliateQuery] = useState("");
  const [tags, setTags] = useState<string[]>(initialData?.tags ?? []);
  const [tagInput, setTagInput] = useState("");
  const [videoUrl, setVideoUrl] = useState(initialData?.videoUrl ?? "");
  const [printable, setPrintable] = useState<File | null>(null);
  const uploads = useEagerUploads();
  // A new template's id is chosen here, so retrying a save after a timeout can never create it twice.
  const [newTemplateId] = useState(() => crypto.randomUUID());
  const submittingRef = useRef(false);
  const [existingPrintablePath] = useState(initialData?.printablePath ?? "");
  // The same craft laid out for US Letter paper: optional. Without it everyone gets the file above.
  const [letter, setLetter] = useState<File | null>(null);
  const [existingLetterPath, setExistingLetterPath] = useState(initialData?.letterPath ?? "");
  const [isFree, setIsFree] = useState(initialData?.isFree ?? false);
  const [pagePicker, setPagePicker] = useState(initialData?.pagePicker ?? false);
  const coloringAllowed = isColoringCategory(categories, categoryIds[0]);
  const coloring = useColoring({ allowed: coloringAllowed, file: printable, templateId: initialData?.id ?? null, saved: initialData?.coloringPages ?? null });
  /** The craft is saved, but its coloring pages are not: only they are tried again. */
  const [unsaved, setUnsaved] = useState<{ id: string; next: string; pages: ColoringDrawing[] | null } | null>(null);
  const [gender, setGender] = useState<"boy" | "girl" | null>(initialData?.gender ?? null);
  const [images, setImages] = useState<TemplateImage[]>(
    () => initialData?.images.map((image) => ({ id: crypto.randomUUID(), kind: "existing" as const, path: image.path, url: image.url })) ?? [],
  );
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const selectPrintable = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (file && !PRINTABLE_EXTENSIONS.includes(fileExtension(file))) {
      setError("Printable must be a PDF, ZIP, JPG, PNG, or WebP file.");
      event.target.value = "";
      return;
    }
    if (file && file.size > 150 * 1024 * 1024) {
      setError("Printable must be smaller than 150 MB.");
      event.target.value = "";
      return;
    }
    setError("");
    setPrintable(file);
    // Upload now, while the author fills in the rest, named after the template: paper-flower.pdf.
    if (file) uploads.start("printable", "printable", file, slugify(slug) || slugify(title) || "printable");
    else uploads.discard("printable");
  };

  const letterUploadName = () => `${slugify(slug) || slugify(title) || "printable"}-letter`;
  const selectLetter = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    if (!PRINTABLE_EXTENSIONS.includes(fileExtension(file))) {
      setError("The US Letter file must be a PDF, ZIP, JPG, PNG, or WebP file.");
      event.target.value = "";
      return;
    }
    if (file.size > 150 * 1024 * 1024) {
      setError("The US Letter file must be smaller than 150 MB.");
      event.target.value = "";
      return;
    }
    setError("");
    setLetter(file);
    uploads.start("letter", "printable", file, letterUploadName());
  };
  // Takes the US Letter file away: a picked one is dropped now, a saved one when the form is saved.
  const removeLetter = () => {
    uploads.discard("letter");
    setLetter(null);
    setExistingLetterPath("");
  };

  // New images upload as soon as they're added; removed ones are cancelled and cleaned up.
  const handleImagesChange = (next: TemplateImage[]) => {
    const nextIds = new Set(next.map((image) => image.id));
    images.forEach((image) => { if (image.kind === "new" && !nextIds.has(image.id)) uploads.discard(image.id); });
    next.forEach((image) => { if (image.kind === "new") void uploads.ensure(image.id, "image", image.file); });
    setImages(next);
  };

  const videoLinkEmbed = parseVideoEmbedUrl(videoUrl);
  const videoReady = Boolean(videoLinkEmbed);
  const mediaReady = videoReady || Boolean(images.length);
  const ageRangeValid = Number.isInteger(Number(minimumAge))
    && Number.isInteger(Number(maximumAge))
    && Number(minimumAge) >= 0
    && Number(maximumAge) <= 16
    && Number(minimumAge) <= Number(maximumAge);
  const rootCategories = categories.filter((category) => !category.parentId);

  const toggleCategory = (categoryId: string) => {
    setCategoryIds((current) => current.includes(categoryId)
      ? current.filter((id) => id !== categoryId)
      : [...current, categoryId]);
  };
  // The first category is the template's main one (shown on its card), so "make main" moves it to the front.
  const makeMainCategory = (categoryId: string) => {
    setCategoryIds((current) => [categoryId, ...current.filter((id) => id !== categoryId)]);
  };
  // Subcategory names repeat across groups (Animals, Nature, Tracing), so they're always shown with their group.
  const categoryLabel = (categoryId: string) => {
    const category = categories.find((item) => item.id === categoryId);
    if (!category) return "";
    const parent = category.parentId ? categories.find((item) => item.id === category.parentId) : null;
    return parent ? `${parent.name} › ${category.name}` : category.name;
  };
  const categoryNeedle = categorySearch.trim().toLowerCase();
  const categoryGroups = rootCategories
    .map((root) => {
      const children = categories.filter((category) => category.parentId === root.id);
      const rootMatches = !categoryNeedle || root.name.toLowerCase().includes(categoryNeedle);
      return { root, rootMatches, children: rootMatches ? children : children.filter((child) => child.name.toLowerCase().includes(categoryNeedle)) };
    })
    .filter((group) => group.rootMatches || group.children.length);

  const addTags = (value: string) => {
    const candidates = value
      .split(",")
      .map((tag) => tag.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 40))
      .filter(Boolean);
    if (!candidates.length) return;
    setTags((current) => [...new Set([...current, ...candidates])].slice(0, 20));
    setTagInput("");
  };

  const hasPrintable = Boolean(printable) || Boolean(existingPrintablePath);

  // Writes AI suggestions into the form. onlyEmpty (auto-draft) never overwrites what the author already typed.
  // The AI agent writes one field at a time, so the form shows which field is being filled.
  const [aiField, setAiField] = useState<AiDraftField | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState<AiDraftSuggestion | null>(null);
  const writeAi = (update: AiWrite) => {
    if (update.description !== undefined) setDescription(update.description);
    if (update.metaTitle !== undefined) setMetaTitle(update.metaTitle);
    if (update.metaDescription !== undefined) setMetaDescription(update.metaDescription);
    // Open the SEO section while the AI writes into it, so the author sees the text arrive.
    if (update.field === "meta") setSeoOpen(true);
    if (update.supplies !== undefined) setSupplies(update.supplies);
    if (update.tags !== undefined) setTags(update.tags);
    if (update.durationMinutes !== undefined) setDuration(String(update.durationMinutes));
    if (update.difficulty !== undefined) setDifficulty(update.difficulty);
    setAiField(update.field);
  };

  const ai = useAiFill({
    context: {
      title,
      categoryNames: categories.filter((category) => categoryIds.includes(category.id)).map((category) => category.name),
      minimumAge: Number(minimumAge),
      maximumAge: Number(maximumAge),
      difficulty: difficulty as "easy" | "medium" | "advanced",
      durationMinutes: Number(duration) || 15,
    },
    onWrite: writeAi,
    onPickTitle: (next) => { setTitle(next); if (!slugTouched) setSlug(slugify(next)); setError(""); },
    onSuggestion: setAiSuggestion,
  });

  /** Stores the drawings, or takes them away when it was switched off. The template itself is saved by now. */
  const finishColoring = async ({ id, next, pages }: { id: string; next: string; pages: ColoringDrawing[] | null }, doneStatus: string) => {
    try {
      if (pages) await saveColoringPages(id, pages, (done) => setStatus(`Saving coloring page ${done} of ${pages.length}…`));
      else if (initialData?.coloringPages && coloring.off) await removeColoringPages(id);
    } catch (coloringError) {
      setUnsaved({ id, next, pages });
      setError(`The template is saved, but not its coloring pages. ${coloringError instanceof Error ? coloringError.message : ""}`);
      setStatus("");
      setSubmitting(false);
      return;
    }
    setStatus(doneStatus);
    // replace() already renders the destination fresh; a separate refresh() would re-render everything a second time.
    router.replace(next);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Enter key, double clicks and slow responses can all fire submit again; only one save runs.
    if (submittingRef.current) return;
    if (!mediaReady || !hasPrintable || !title.trim() || !categoryIds.length || !ageRangeValid || slugTaken) return;
    // Whichever button was pressed decides the status: "Save as draft" (value="draft") or publish.
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const asDraft = submitter?.value === "draft";

    submittingRef.current = true;
    setSubmitting(true);
    setError("");

    try {
      // Files have been uploading in the background since they were picked; usually this is instant.
      const waiting = uploads.pendingCount;
      if (coloring.on && !coloring.kept) setStatus("Reading the pages…");
      const coloringPages = await coloring.finish();
      setStatus(waiting ? `Finishing ${waiting} upload${waiting === 1 ? "" : "s"}…` : asDraft ? "Saving draft…" : editing ? "Saving…" : "Publishing…");
      const [printablePath, letterPath, mediaPaths] = await Promise.all([
        printable ? uploads.ensure("printable", "printable", printable, slugify(slug) || slugify(title) || "printable") : Promise.resolve(existingPrintablePath),
        letter ? uploads.ensure("letter", "printable", letter, letterUploadName()) : Promise.resolve(existingLetterPath),
        Promise.all(images.map((image) => (image.kind === "new" ? uploads.ensure(image.id, "image", image.file) : Promise.resolve(image.path)))),
      ]);
      const [thumbnailPath = "", ...galleryPaths] = mediaPaths;

      setStatus(asDraft ? "Saving draft…" : editing ? "Saving…" : "Publishing…");
      const payload = JSON.stringify({
        id: editing ? undefined : newTemplateId,
        title: title.trim(),
        slug: slug.trim(),
        slugAuto: !slugTouched,
        status: asDraft ? "draft" : "published",
        description: description.trim(),
        metaTitle: metaTitle.trim(),
        metaDescription: metaDescription.trim(),
        categoryIds,
        minimumAge: Number(minimumAge),
        maximumAge: Number(maximumAge),
        durationMinutes: Number(duration),
        difficulty,
        videoUrl: videoUrl.trim(),
        thumbnailPath,
        printablePath,
        letterPath,
        isFree,
        pagePicker,
        gender,
        galleryPaths,
        supplies: supplies.split(",").map((item) => item.trim()).filter(Boolean),
        specs: specs.map(({ label, value }) => ({ label: label.trim(), value: value.trim() })).filter((spec) => spec.label && spec.value),
        affiliateProductIds: affiliateIds,
        similarTemplateIds: similarSelected.map((option) => option.id),
        tags: [...tags, ...tagInput.split(",").map((item) => item.trim()).filter(Boolean)],
      });
      // Saving is safe to retry: a new template keeps its id, and an edit just writes the same values again.
      const response = await withNetworkRetry(() => fetch(editing ? `/api/templates/mine/${initialData!.id}` : "/api/templates/create", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        signal: AbortSignal.timeout(SAVE_TIMEOUT_MS),
      }));
      const result = await readJsonResponse<{ id?: string; slug?: string; suggestion?: string }>(response);
      // A clash found at save time shows up under the slug field, with the suggested fix.
      if (response.status === 409 && result.suggestion) setSlugCheck({ slug: normalizedSlug, available: false, suggestion: result.suggestion });
      if (response.status === 401) throw new Error("Your session expired. Sign in again in another tab, then press save again. Nothing you entered is lost.");
      if (!response.ok || !result.id) throw new Error(result.error || (editing ? "Could not save changes." : "Could not publish this template."));

      uploads.markSaved([printablePath, letterPath, ...mediaPaths]);
      // New or changed text is translated in this browser, in the background (Chrome on a computer).
      void syncTranslations();

      if (editing && initialData) {
        const keptImagePaths = new Set(images.filter((image) => image.kind === "existing").map((image) => image.path));
        const removedPaths = initialData.images.map((image) => image.path).filter((path) => !keptImagePaths.has(path));
        if (printable && existingPrintablePath && existingPrintablePath !== printablePath) removedPaths.push(existingPrintablePath);
        // The US Letter file that was saved before, when it was replaced or taken away.
        if (initialData.letterPath && initialData.letterPath !== letterPath) removedPaths.push(initialData.letterPath);
        deleteInBackground(removedPaths);
      }

      // Small pictures of the new file's pages, for the craft's page. The craft is saved either way: "Your templates"
      // offers to make the ones that are missing.
      if (printable) {
        setStatus("Making page previews…");
        await makePreviews(result.id, printable, AbortSignal.timeout(60_000)).catch((previewError: unknown) => console.error("Unable to make page previews", previewError));
      }

      // Drafts are hidden from the site, so they go back to the manage list instead of their public page.
      await finishColoring({ id: result.id, next: asDraft || editing ? "/admin/templates" : `/t/${result.slug ?? result.id}`, pages: coloringPages }, asDraft ? "Draft saved" : editing ? "Saved" : "Published");
    } catch (caughtError) {
      // Uploaded files are kept, so pressing save again doesn't upload anything twice.
      setError(saveErrorMessage(caughtError));
      setStatus("");
      setSubmitting(false);
      submittingRef.current = false;
    }
  };

  // Warn before closing the tab while files are still uploading or a save is in flight.
  useEffect(() => {
    if (!uploads.busy && !submitting) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [uploads.busy, submitting]);

  // Where a save usually lands, warmed up ahead of time so the redirect is quick.
  useEffect(() => { router.prefetch("/admin/templates"); }, [router]);

  const deleteTemplate = async () => {
    if (!initialData) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const response = await fetch(`/api/templates/mine/${initialData.id}`, { method: "DELETE" });
      const result = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) throw new Error(result.error || "Could not delete this template.");
      router.replace("/admin/templates");
      router.refresh();
    } catch (caughtError) {
      setDeleteError(caughtError instanceof Error ? caughtError.message : "Could not delete this template.");
      setDeleting(false);
    }
  };

  return (
    // Shown inside the admin dashboard, which supplies the sidebar, top bar and scrolling.
    <div className="w-full text-black">
      <div>
      <div className="flex w-full max-w-3xl flex-col pb-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-2xl font-semibold tracking-tight">{editing ? "Edit template" : "New template"}</p>
          {editing ? (
            <button type="button" aria-label="Delete template" onClick={() => { setDeleteError(""); setDeleteOpen(true); }} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 transition active:scale-95"><Trash2 className="h-4 w-4" /></button>
          ) : null}
        </div>

        {editing ? null : (
        <div className="mt-4 inline-flex w-fit gap-1 rounded-xl bg-[#f2f2f2] p-1">
          <button type="button" onClick={() => setMode("single")} className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${mode === "single" ? "bg-white shadow-sm" : "text-black/60"}`}>Add one</button>
          <button type="button" onClick={() => setMode("import")} className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${mode === "import" ? "bg-white shadow-sm" : "text-black/60"}`}>Import CSV</button>
        </div>
        )}

        {!editing && mode === "import" ? <ImportTemplatesPanel categories={categories} /> : (
        <form onSubmit={submit} className="contents">
        <div className="mt-7 space-y-8">
          <Field label="Video" optional={Boolean(images.length)}>
            <div className="flex gap-3">
              <div className="min-w-0 flex-1">
                <div className="relative">
                  <Link2 aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black/55" strokeWidth={2.25} />
                  <input
                    type="url"
                    value={videoUrl}
                    onChange={(event) => { setVideoUrl(event.target.value); setError(""); }}
                    placeholder="YouTube or Vimeo link"
                    className="h-12 w-full rounded-xl bg-[#f2f2f2] pl-11 pr-4 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2"
                  />
                </div>
                <p className="mt-1.5 text-xs text-black/55">
                  {videoUrl && !videoLinkEmbed
                    ? VIDEO_LINK_ERROR
                    : images.length
                      ? "Optional · youtube.com/shorts/…, youtu.be/… or vimeo.com/…"
                      : "youtube.com/shorts/…, youtu.be/… or vimeo.com/…"}
                </p>
              </div>
              {videoLinkEmbed ? (
                <div className="aspect-9/16 w-19 shrink-0 overflow-hidden rounded-xl bg-black">
                  <iframe
                    key={`${videoLinkEmbed.provider}-${videoLinkEmbed.id}`}
                    src={videoEmbedPreviewSrc(videoLinkEmbed)}
                    title="Video preview"
                    className="h-full w-full border-0"
                    allow="autoplay; encrypted-media"
                  />
                </div>
              ) : null}
            </div>
          </Field>

          {aiSuggestion ? <VimeoCopy suggestion={aiSuggestion} title={title} slug={slug} /> : null}

          <div className="block">
            <div className="mb-2 flex h-8 items-center justify-between gap-3">
              <span className="text-sm font-medium">Title</span>
              {ai.trigger}
            </div>
            <input required maxLength={120} autoFocus value={title} onChange={(event) => { setTitle(event.target.value); if (!slugTouched) setSlug(slugify(event.target.value)); }} placeholder="Paper flower bouquet" className="h-12 w-full rounded-xl bg-[#f2f2f2] px-4 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2" />
            {ai.results}
          </div>


          <Field label="Slug" optional>
            <input
              value={slug}
              maxLength={90}
              onChange={(event) => { setSlug(event.target.value); setSlugTouched(true); setError(""); }}
              onBlur={() => setSlug((current) => slugify(current))}
              placeholder="paper-flower-bouquet"
              aria-invalid={slugTaken}
              aria-describedby="slug-status"
              className={`h-12 w-full rounded-xl bg-[#f2f2f2] px-4 font-mono text-sm outline-none transition placeholder:text-black/55 focus:ring-2 ${slugTaken ? "ring-2 ring-red-500/70" : "ring-black/10"}`}
            />
            <div id="slug-status" aria-live="polite" className="mt-1.5 flex min-h-5 items-start justify-between gap-3 text-xs">
              <SlugStatus
                slug={normalizedSlug}
                check={currentSlugCheck}
                autoAdjusted={!slugTouched && Boolean(normalizedSlug) && normalizedSlug !== slugify(title)}
                titleSlug={slugify(title)}
                onUseSuggestion={(suggestion) => { setSlug(suggestion); setError(""); }}
              />
              {initialData && normalizedSlug && normalizedSlug !== initialData.slug ? (
                <span className="text-black/55">/t/{initialData.slug} will redirect here.</span>
              ) : null}
              {slugTouched && slug !== slugify(title) ? (
                <button type="button" onClick={() => { setSlug(slugify(title)); setSlugTouched(false); }} className="shrink-0 font-semibold text-black/55 underline-offset-2 hover:underline">Reset</button>
              ) : null}
            </div>
          </Field>

          <Field label="Description" optional aiActive={aiField === "description"}>
            <textarea maxLength={400} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="A simple activity with clear steps." className="w-full resize-none rounded-xl bg-[#f2f2f2] px-4 py-3 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2" />
          </Field>

          <Field label="Categories">
            {categoryIds.length ? (
              <div className="rounded-xl bg-[#f2f2f2] p-2">
                <div className="flex flex-wrap gap-1.5">
                  {categoryIds.map((id, index) => {
                    const isMain = index === 0;
                    return (
                      <span key={id} className={`inline-flex h-9 items-center rounded-lg text-sm font-medium ${isMain ? "bg-brand text-white" : "bg-white text-black"}`}>
                        <button
                          type="button"
                          onClick={() => { if (!isMain) makeMainCategory(id); }}
                          aria-label={isMain ? `${categoryLabel(id)} (main category)` : `Make ${categoryLabel(id)} the main category`}
                          title={isMain ? "Main category" : "Make main"}
                          className={`flex h-full items-center gap-1.5 pl-2.5 pr-1 ${isMain ? "cursor-default" : ""}`}
                        >
                          <Star aria-hidden="true" className={`h-3.5 w-3.5 ${isMain ? "fill-current" : "text-black/25"}`} />
                          {categoryLabel(id)}
                        </button>
                        <button type="button" aria-label={`Remove ${categoryLabel(id)}`} onClick={() => toggleCategory(id)} className={`flex h-full items-center px-2 ${isMain ? "text-white/90" : "text-black/55"}`}>
                          <X aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    );
                  })}
                  <button type="button" onClick={() => setCategoryPickerOpen(true)} className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-sm font-semibold text-black/55 transition hover:bg-white/60">
                    <Plus aria-hidden="true" className="h-3.5 w-3.5" />Add
                  </button>
                </div>
                <p className="mt-2 px-1 text-xs text-black/55">
                  <Star aria-hidden="true" className="mb-0.5 mr-1 inline h-3 w-3 fill-current" />The main category is shown on the template card.{categoryIds.length > 1 ? " Tap another to make it main." : ""}
                </p>
              </div>
            ) : (
              <button type="button" onClick={() => setCategoryPickerOpen(true)} className="flex h-12 w-full items-center gap-2 rounded-xl border border-dashed border-black/15 bg-[#f2f2f2] px-4 text-left text-sm text-black/55 transition active:scale-[0.99]">
                <Plus aria-hidden="true" className="h-4 w-4" />Choose categories
              </button>
            )}
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Age range">
              <AgeRangeSelector
                minimumAge={Number(minimumAge)}
                maximumAge={Number(maximumAge)}
                onChange={(minimum, maximum) => { setMinimumAge(String(minimum ?? 0)); setMaximumAge(String(maximum ?? 16)); }}
              />
            </Field>

            <Field label="Access">
              <button type="button" role="switch" aria-checked={isFree} onClick={() => setIsFree((value) => !value)} className="flex h-12 w-full items-center justify-between rounded-xl bg-[#f2f2f2] px-4 text-sm font-medium">
                <span>Free download</span>
                <span className={`relative h-6 w-11 rounded-full transition ${isFree ? "bg-brand" : "bg-black/15"}`}>
                  <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${isFree ? "left-6" : "left-1"}`} />
                </span>
              </button>
            </Field>
          </div>

          <Field label="Printing">
            <button type="button" role="switch" aria-checked={pagePicker} onClick={() => setPagePicker((value) => !value)} className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl bg-[#f2f2f2] px-4 py-2.5 text-left text-sm font-medium">
              <span>Choose pages to print<span className="mt-0.5 block text-xs font-normal text-black/55">Print shows the pages of the PDF first, so people print only the ones they want.</span></span>
              <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${pagePicker ? "bg-brand" : "bg-black/15"}`}>
                <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${pagePicker ? "left-6" : "left-1"}`} />
              </span>
            </button>
          </Field>

          <Field label="Best for">
            <div className="flex h-12 w-full items-center gap-1 rounded-xl bg-[#f2f2f2] p-1" role="group" aria-label="Best for">
              {([[null, "Both"], ["boy", "Boys"], ["girl", "Girls"]] as const).map(([value, label]) => (
                <button key={label} type="button" aria-pressed={gender === value} onClick={() => setGender(value)} className={`h-full flex-1 rounded-lg text-sm font-semibold transition-colors ${gender === value ? "bg-black text-white" : "text-black/55"}`}>
                  {label}
                </button>
              ))}
            </div>
          </Field>

          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Time in minutes" aiActive={aiField === "time"}>
              <input required type="number" min={1} max={1440} inputMode="numeric" value={duration} onChange={(event) => setDuration(event.target.value)} className="h-12 w-full rounded-xl bg-[#f2f2f2] px-4 text-sm outline-none ring-black/10 transition focus:ring-2" />
            </Field>
            <Field label="Difficulty" aiActive={aiField === "time"}>
              <div className="relative">
                <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="h-12 w-full appearance-none rounded-xl bg-[#f2f2f2] py-0 pl-4 pr-10 text-sm outline-none ring-black/10 transition focus:ring-2">
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="advanced">Advanced</option>
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-black/60" strokeWidth={2.25} />
              </div>
            </Field>
          </div>

          <Field label="Supplies (comma separated)" optional aiActive={aiField === "supplies"}>
            <input value={supplies} onChange={(event) => setSupplies(event.target.value)} placeholder="Paper, scissors, glue" className="h-12 w-full rounded-xl bg-[#f2f2f2] px-4 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2" />
          </Field>

          <Field label="Affiliate products" optional>
            {affiliateOptions.length ? (() => {
              const query = affiliateQuery.trim().toLowerCase();
              const visible = affiliateOptions.filter((option) => !query || option.shortName.toLowerCase().includes(query) || option.name.toLowerCase().includes(query));
              const selectedNames = affiliateOptions.filter((option) => affiliateIds.includes(option.id)).map((option) => option.shortName);
              return (
                <div className="relative">
                  <button type="button" aria-expanded={affiliateOpen} onClick={() => setAffiliateOpen((open) => !open)} className="flex h-12 w-full items-center justify-between gap-3 rounded-xl bg-[#f2f2f2] px-4 text-left text-sm outline-none ring-black/10 transition focus:ring-2">
                    <span className={`min-w-0 truncate ${selectedNames.length ? "text-black" : "text-black/55"}`}>{selectedNames.length ? selectedNames.join(", ") : "Select products"}</span>
                    <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-black/60 transition ${affiliateOpen ? "rotate-180" : ""}`} strokeWidth={2.25} />
                  </button>
                  {affiliateOpen ? (
                    <div className="absolute left-0 right-0 z-20 mt-2 rounded-xl bg-white p-2 shadow-lg ring-1 ring-black/10">
                      <div className="flex h-10 items-center gap-2 rounded-lg bg-[#f2f2f2] px-3">
                        <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-black/55" />
                        <input autoFocus value={affiliateQuery} onChange={(event) => setAffiliateQuery(event.target.value)} placeholder="Search products" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-black/55" />
                      </div>
                      <ul className="mt-2 max-h-64 overflow-y-auto">
                        {visible.length ? visible.map((option) => {
                          const selected = affiliateIds.includes(option.id);
                          return (
                            <li key={option.id}>
                              <button type="button" role="option" aria-selected={selected} onClick={() => setAffiliateIds((current) => (selected ? current.filter((id) => id !== option.id) : [...current, option.id]))} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition hover:bg-[#f2f2f2]">
                                {option.imageUrl ? <img src={option.imageUrl} alt="" className="h-8 w-8 shrink-0 rounded bg-white object-contain" /> : null}
                                <span className="min-w-0 flex-1 truncate">{option.shortName}<span className="text-black/55"> · {option.name}</span></span>
                                <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${selected ? "border-brand bg-brand text-white" : "border-black/20"}`}>{selected ? <Check className="h-3 w-3" strokeWidth={3} /> : null}</span>
                              </button>
                            </li>
                          );
                        }) : <li className="px-2 py-3 text-sm text-black/55">No products match.</li>}
                      </ul>
                    </div>
                  ) : null}
                </div>
              );
            })() : (
              <p className="text-sm text-black/60">No affiliate products are available yet.</p>
            )}
          </Field>

          <Field label="Similar templates" optional>
            <div className="relative">
              <button type="button" aria-expanded={similarOpen} onClick={() => setSimilarOpen((open) => !open)} className="flex h-12 w-full items-center justify-between gap-3 rounded-xl bg-[#f2f2f2] px-4 text-left text-sm outline-none ring-black/10 transition focus:ring-2">
                <span className={`min-w-0 truncate ${similarSelected.length ? "text-black" : "text-black/55"}`}>{similarSelected.length ? similarSelected.map((option) => option.title).join(", ") : "Search any template"}</span>
                <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-black/60 transition ${similarOpen ? "rotate-180" : ""}`} strokeWidth={2.25} />
              </button>
              {similarOpen ? (
                <div className="absolute left-0 right-0 z-20 mt-2 rounded-xl bg-white p-2 shadow-lg ring-1 ring-black/10">
                  <div className="flex h-10 items-center gap-2 rounded-lg bg-[#f2f2f2] px-3">
                    <Search aria-hidden="true" className="h-4 w-4 shrink-0 text-black/55" />
                    <input autoFocus value={similarQuery} onChange={(event) => setSimilarQuery(event.target.value)} placeholder="Search all templates" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-black/55" />
                  </div>
                  <ul className="mt-2 max-h-64 overflow-y-auto">
                    {similarResults.length ? similarResults.map((option) => {
                      const selected = similarSelected.some((item) => item.id === option.id);
                      return (
                        <li key={option.id}>
                          <button type="button" role="option" aria-selected={selected} onClick={() => setSimilarSelected((current) => (selected ? current.filter((item) => item.id !== option.id) : [...current, option]))} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm transition hover:bg-[#f2f2f2]">
                            {option.imageUrl ? <img src={option.imageUrl} alt="" className="h-8 w-8 shrink-0 rounded bg-white object-cover" /> : null}
                            <span className="min-w-0 flex-1 truncate">{option.title}</span>
                            <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${selected ? "border-brand bg-brand text-white" : "border-black/20"}`}>{selected ? <Check className="h-3 w-3" strokeWidth={3} /> : null}</span>
                          </button>
                        </li>
                      );
                    }) : <li className="px-2 py-3 text-sm text-black/55">No templates match.</li>}
                  </ul>
                </div>
              ) : null}
            </div>
          </Field>

          <Field label="Details (label and value)" optional>
            <div className="space-y-2">
              {specs.map((spec) => (
                <div key={spec.id} className="flex items-center gap-2">
                  <input
                    value={spec.label}
                    onChange={(event) => setSpecs((current) => current.map((item) => (item.id === spec.id ? { ...item, label: event.target.value } : item)))}
                    placeholder="Label, e.g. Resolution"
                    maxLength={60}
                    aria-label="Spec label"
                    className="h-12 min-w-0 flex-1 rounded-xl bg-[#f2f2f2] px-4 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2"
                  />
                  <input
                    value={spec.value}
                    onChange={(event) => setSpecs((current) => current.map((item) => (item.id === spec.id ? { ...item, value: event.target.value } : item)))}
                    placeholder="Value, e.g. 300 DPI"
                    maxLength={200}
                    aria-label="Spec value"
                    className="h-12 min-w-0 flex-1 rounded-xl bg-[#f2f2f2] px-4 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2"
                  />
                  <button
                    type="button"
                    aria-label="Remove spec"
                    onClick={() => setSpecs((current) => current.filter((item) => item.id !== spec.id))}
                    className="flex h-12 w-10 shrink-0 items-center justify-center rounded-xl text-black/60 transition hover:bg-[#f2f2f2] hover:text-black"
                  >
                    <X aria-hidden="true" className="h-4 w-4" />
                  </button>
                </div>
              ))}
              {specs.length < 12 ? (
                <button
                  type="button"
                  onClick={() => setSpecs((current) => [...current, { id: crypto.randomUUID(), label: "", value: "" }])}
                  className="h-10 rounded-xl border border-dashed border-black/20 px-4 text-sm font-medium text-black/70 transition hover:bg-[#f2f2f2]"
                >
                  Add detail
                </button>
              ) : null}
            </div>
          </Field>

          <Field label="Tags" optional aiActive={aiField === "tags"}>
            <div className="flex min-h-12 flex-wrap items-center gap-2 rounded-xl bg-[#f2f2f2] px-3 py-2 ring-black/10 transition focus-within:ring-2">
              {tags.map((tag) => (
                <span key={tag} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-brand px-2.5 text-xs font-medium text-white">
                  {tag}
                  <button type="button" aria-label={`Remove ${tag} tag`} onClick={() => setTags((current) => current.filter((item) => item !== tag))} className="flex h-5 w-5 items-center justify-center rounded text-white/65 transition hover:text-white">
                    <X aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
              <input
                value={tagInput}
                disabled={tags.length >= 20}
                maxLength={40}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value.endsWith(",")) addTags(value);
                  else setTagInput(value);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === ",") {
                    event.preventDefault();
                    addTags(tagInput);
                  } else if (event.key === "Backspace" && !tagInput && tags.length) {
                    setTags((current) => current.slice(0, -1));
                  }
                }}
                onPaste={(event) => {
                  const value = event.clipboardData.getData("text");
                  if (!value.includes(",")) return;
                  event.preventDefault();
                  addTags(value);
                }}
                onBlur={() => addTags(tagInput)}
                placeholder={tags.length ? "Add another…" : "Type a tag and press Enter"}
                aria-label="Add a search tag"
                className="h-8 min-w-32 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-black/55 disabled:hidden"
              />
            </div>
            {tags.length ? <p className="mt-1.5 text-right text-xs text-black/55">{tags.length}/20</p> : null}
          </Field>

          <Field label="Images" optional={videoReady}>
            <ImageReorderField images={images} onChange={handleImagesChange} onError={setError} maxImages={MAX_IMAGES} uploadStatuses={uploads.statuses} />
          </Field>
          {aiSuggestion ? <FilenameCopy names={aiSuggestion.filenameIdeas} /> : null}

          <Field label="Printable">
            <FilePicker
              required={!editing}
              icon={<FileText className="h-5 w-5" />}
              title={printable?.name ?? (existingPrintablePath ? filenameFromPath(existingPrintablePath) : "Printable file")}
              detail={printable ? `${formatFileSize(printable.size)} · ${printableUploadLabel(uploads.statuses.printable)}` : existingPrintablePath ? "Already uploaded" : "Required · PDF, ZIP, JPG, PNG, or WebP · up to 150 MB"}
              selected={hasPrintable}
              accept={PRINTABLE_ACCEPT}
              onChange={selectPrintable}
            />
          </Field>

          <Field label="US Letter printable" optional>
            <FilePicker
              // A new picker once the file is taken away, so the same file can be picked again.
              key={letter || existingLetterPath ? "chosen" : "empty"}
              icon={<FileText className="h-5 w-5" />}
              title={letter?.name ?? (existingLetterPath ? filenameFromPath(existingLetterPath) : "The same craft, sized for US Letter paper")}
              detail={letter ? `${formatFileSize(letter.size)} · ${printableUploadLabel(uploads.statuses.letter)}` : existingLetterPath ? "Already uploaded" : "The file above is the A4 one. Without this, everyone gets A4."}
              selected={Boolean(letter) || Boolean(existingLetterPath)}
              accept={PRINTABLE_ACCEPT}
              onChange={selectLetter}
            />
            {letter || existingLetterPath ? <button type="button" onClick={removeLetter} className="mt-2 text-xs font-semibold text-red-600 underline-offset-2 hover:underline">Remove the US Letter file</button> : null}
          </Field>

          {/* Only for templates whose main category is Coloring, or one of its types. */}
          {coloringAllowed ? <Field label="Coloring tool"><ColoringField coloring={coloring} busy={submitting} /></Field> : null}
        </div>

        <div className="mt-6">
          <button type="button" aria-expanded={seoOpen} onClick={() => setSeoOpen((open) => !open)} className="flex h-12 w-full items-center justify-between rounded-xl bg-[#f2f2f2] px-4 text-left text-sm font-medium transition active:scale-[0.99]">
            <span>More options · SEO</span>
            <ChevronDown aria-hidden="true" className={`h-4 w-4 text-black/60 transition ${seoOpen ? "rotate-180" : ""}`} strokeWidth={2.25} />
          </button>
          {seoOpen ? (
            <div className="mt-5 space-y-8">
              <Field label="Meta title" optional aiActive={aiField === "meta"}>
                <input maxLength={70} value={metaTitle} onChange={(event) => setMetaTitle(event.target.value)} placeholder={title || "Paper flower bouquet"} className="h-12 w-full rounded-xl bg-[#f2f2f2] px-4 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2" />
                <span className="mt-1.5 block text-right text-[11px] tabular-nums text-black/55">{metaTitle.length}/70</span>
              </Field>
              <Field label="Meta description" optional aiActive={aiField === "meta"}>
                <textarea maxLength={180} rows={3} value={metaDescription} onChange={(event) => setMetaDescription(event.target.value)} placeholder="What a parent will make, and what they need." className="w-full resize-none rounded-xl bg-[#f2f2f2] px-4 py-3 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2" />
                <span className="mt-1.5 block text-right text-[11px] tabular-nums text-black/55">{metaDescription.length}/180</span>
              </Field>
              <p className="text-xs text-black/55">Shown in search results and link previews. Leave empty to use the title and short description.</p>
            </div>
          ) : null}
        </div>

        {error ? <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

        {unsaved ? (
          <div className="mt-7 flex gap-3">
            <button type="button" disabled={submitting} onClick={() => router.replace(unsaved.next)} className="flex h-13 flex-1 items-center justify-center rounded-xl bg-[#f2f2f2] text-sm font-semibold text-black transition active:scale-[0.99] disabled:text-black/30">Leave them for later</button>
            <button type="button" disabled={submitting} onClick={() => { setError(""); setSubmitting(true); setStatus("Saving coloring pages…"); void finishColoring(unsaved, "Saved"); }} className="flex h-13 flex-[1.4] items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-white transition active:scale-[0.99] disabled:bg-black/20">{submitting ? <><LoaderCircle className="h-5 w-5 animate-spin" />{status}</> : "Try again"}</button>
          </div>
        ) : (
        <div className="mt-7 flex gap-3">
          <button type="submit" value="draft" disabled={submitting || slugTaken || !mediaReady || !hasPrintable || !title.trim() || !categoryIds.length || !ageRangeValid} className="flex h-13 flex-1 items-center justify-center gap-2 rounded-xl bg-[#f2f2f2] text-sm font-semibold text-black transition active:scale-[0.99] disabled:text-black/30">
            Save as draft
          </button>
          <button type="submit" value="published" disabled={submitting || slugTaken || !mediaReady || !hasPrintable || !title.trim() || !categoryIds.length || !ageRangeValid} className="flex h-13 flex-[1.4] items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-white transition active:scale-[0.99] disabled:bg-black/20">
            {submitting ? <><LoaderCircle className="h-5 w-5 animate-spin" />{status}</> : editing && initialData?.status !== "draft" ? <><Check className="h-4 w-4" />Save changes</> : <><Plus className="h-4 w-4" />Publish template</>}
          </button>
        </div>
        )}
        </form>
        )}
      </div>
      </div>
      <Drawer open={categoryPickerOpen} onOpenChange={(open) => { setCategoryPickerOpen(open); if (!open) setCategorySearch(""); }}>
        <DrawerContent>
          <DrawerTitle className="text-lg font-semibold tracking-tight">Categories</DrawerTitle>
          <DrawerDescription className="mt-1 text-sm text-black/55">Pick a whole group with &ldquo;General&rdquo;, or a more specific type. You can choose several.</DrawerDescription>
          {categories.length > 12 ? (
            <label className="mt-4 flex h-11 items-center gap-2 rounded-xl bg-[#f2f2f2] px-3.5 ring-black/10 focus-within:ring-2">
              <Search aria-hidden="true" className="h-4 w-4 text-black/55" />
              <input value={categorySearch} onChange={(event) => setCategorySearch(event.target.value)} placeholder="Search categories" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" />
              {categorySearch ? (
                <button type="button" aria-label="Clear search" onClick={() => setCategorySearch("")} className="text-black/55"><X className="h-4 w-4" /></button>
              ) : null}
            </label>
          ) : null}
          <div className="mt-4 max-h-[52dvh] space-y-4 overflow-y-auto pb-1">
            {categoryGroups.length === 0 ? <p className="py-6 text-center text-sm text-black/55">No categories match &ldquo;{categorySearch.trim()}&rdquo;.</p> : null}
            {categoryGroups.map(({ root, rootMatches, children }) => {
              const options = [...(rootMatches ? [{ category: root, label: children.length || categoryNeedle ? "General" : root.name }] : []), ...children.map((child) => ({ category: child, label: child.name }))];
              const selectedCount = [root, ...categories.filter((category) => category.parentId === root.id)].filter((category) => categoryIds.includes(category.id)).length;
              return (
                <section key={root.id}>
                  <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-black/55">
                    {root.name}
                    {selectedCount ? <span className="rounded-full bg-brand px-1.5 py-px text-[10px] text-white">{selectedCount}</span> : null}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {options.map(({ category, label }) => {
                      const selected = categoryIds.includes(category.id);
                      return (
                        <button key={category.id} type="button" aria-pressed={selected} onClick={() => toggleCategory(category.id)} className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium transition active:scale-95 ${selected ? "bg-brand text-white" : "bg-[#f2f2f2] text-black/70 hover:bg-[#e9e9e9]"}`}>
                          {selected ? <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2.5} /> : null}
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
          <button type="button" onClick={() => { setCategoryPickerOpen(false); setCategorySearch(""); }} className="mt-5 h-12 w-full rounded-xl bg-brand text-sm font-semibold text-white">
            {categoryIds.length ? `Done · ${categoryIds.length} selected` : "Close"}
          </button>
        </DrawerContent>
      </Drawer>

      {deleteOpen ? (
        <Drawer open onOpenChange={(open) => { if (!open && !deleting) setDeleteOpen(false); }}>
          <DrawerContent>
            <div aria-hidden="true" className="mx-auto mb-5 h-1.5 w-10 rounded-full bg-black/15" />
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600"><Trash2 className="h-5 w-5" /></div>
            <DrawerTitle className="mt-5 text-xl font-semibold tracking-tight">Delete template?</DrawerTitle>
            <DrawerDescription className="mt-2 text-sm leading-6 text-black/60">&ldquo;{title}&rdquo; and its files will be permanently removed. This can&apos;t be undone.</DrawerDescription>
            {deleteError ? <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{deleteError}</p> : null}
            <button type="button" disabled={deleting} onClick={() => void deleteTemplate()} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-600 text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-50">{deleting ? <><LoaderCircle className="h-4 w-4 animate-spin" /> Deleting…</> : "Delete"}</button>
            <button type="button" disabled={deleting} onClick={() => setDeleteOpen(false)} className="mt-2 h-12 w-full rounded-xl bg-[#f2f2f2] text-sm font-semibold text-black disabled:opacity-50">Cancel</button>
          </DrawerContent>
        </Drawer>
      ) : null}
    </div>
  );
}

function SlugStatus({ slug, check, autoAdjusted, titleSlug, onUseSuggestion }: { slug: string; check: { available: boolean; suggestion: string } | null; autoAdjusted: boolean; titleSlug: string; onUseSuggestion: (slug: string) => void }) {
  if (!slug) return <span className="text-black/55">Made from the title.</span>;
  if (!check) {
    return (
      <span className="flex items-center gap-1.5 text-black/55">
        <LoaderCircle aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
        Checking /t/{slug}
      </span>
    );
  }
  if (!check.available) {
    return (
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-red-600">
        <span>Already used by another template.</span>
        <button type="button" onClick={() => onUseSuggestion(check.suggestion)} className="rounded-md bg-red-50 px-2 py-0.5 font-mono font-semibold text-red-700 transition hover:bg-red-100">
          Use {check.suggestion}
        </button>
      </span>
    );
  }
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-emerald-700">
      <Check aria-hidden="true" className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
      <span className="min-w-0 truncate">
        {autoAdjusted ? <>“{titleSlug}” is taken, so this one will be </> : null}
        <span className="font-mono">/t/{slug}</span>{autoAdjusted ? null : " is available"}
      </span>
    </span>
  );
}

function Field({ label, optional = false, aiActive = false, children }: { label: string; optional?: boolean; aiActive?: boolean; children: ReactNode }) {
  return (
    <div className="block">
      <span className="mb-2 flex h-5 items-center gap-1.5 text-sm font-medium">
        {label}{optional ? <span className="text-xs font-normal text-black/55">Optional</span> : null}
        {aiActive ? <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-black/60 animate-in fade-in duration-200"><Sparkles aria-hidden="true" className="h-3.5 w-3.5 animate-pulse" />AI writing</span> : null}
      </span>
      {/* The glow is an overlay, so it never shifts the layout while the AI types. */}
      <div className="relative">
        {children}
        {aiActive ? <span aria-hidden="true" className="pointer-events-none absolute -inset-[3px] rounded-[14px] ring-2 ring-black/15 animate-in fade-in duration-200" /> : null}
      </div>
    </div>
  );
}

function FilePicker({ icon, title, detail, selected, accept, onChange, required = false, multiple = false, showDropboxBadge = true }: { icon: ReactNode; title: string; detail: string; selected: boolean; accept: string; onChange: (event: ChangeEvent<HTMLInputElement>) => void; required?: boolean; multiple?: boolean; showDropboxBadge?: boolean }) {
  return (
    <label className="flex min-h-18 cursor-pointer items-center gap-3 rounded-xl border border-black/10 bg-white px-3 py-3 transition hover:border-black/20 active:scale-[0.99]">
      <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${selected ? "bg-[#0061ff] text-white" : "bg-[#f2f2f2] text-black/55"}`}>
        {selected ? <Check className="h-5 w-5" strokeWidth={2.5} /> : icon}
        {showDropboxBadge ? (
          <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-md border-2 border-white bg-white text-[#0061ff]" aria-hidden="true">
            <DropboxMark className="h-3.5 w-3.5" />
          </span>
        ) : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        <span className="mt-0.5 block truncate text-xs text-black/55">{detail}</span>
      </span>
      <span className="shrink-0 rounded-lg bg-[#f2f2f2] px-3 py-2 text-xs font-semibold text-black/70">
        {selected ? "Replace" : "Choose"}
      </span>
      <input type="file" required={required} multiple={multiple} accept={accept} onChange={onChange} className="sr-only" />
    </label>
  );
}

function DropboxMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 20" className={className} fill="currentColor" aria-hidden="true">
      <path d="M5.9 0 0 3.75 5.9 7.5l5.9-3.75L5.9 0Zm12.2 0-5.9 3.75 5.9 3.75L24 3.75 18.1 0ZM0 11.25 5.9 15l5.9-3.75L5.9 7.5 0 11.25Zm18.1-3.75-5.9 3.75L18.1 15l5.9-3.75-5.9-3.75ZM6.1 16.25 12 20l5.9-3.75L12 12.5l-5.9 3.75Z" />
    </svg>
  );
}
