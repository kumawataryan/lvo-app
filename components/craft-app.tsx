"use client";

import { InstagramGlyph } from "@/components/instagram-glyph";
import { InstallTile } from "@/components/install-prompt";
import { PLAN_DETAILS, RAZORPAY_PLAN_DETAILS } from "@/lib/payments/plans";
import { createContext, forwardRef, Fragment, type FormEvent, startTransition, useCallback, useContext, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useOptimistic, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { BackButton } from "@/components/back-button";
import { KidAvatar } from "@/components/kid-avatar";
import Link from "next/link";
import { createPortal } from "react-dom";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowLeftRight, BookOpen, Bookmark, Check, ChevronDown, ChevronRight, CirclePlay, Clock3, Compass, Download,  FastForward,  Folder, FolderPlus, Heart, Image as ImageIcon, LayoutGrid, LoaderCircle, Lock, LogOut, MoonStar, MoreHorizontal, Pause, Play, Printer, Puzzle, Quote,   Search, Share2, Shapes, UserRound, Volume2, VolumeX, X } from "lucide-react";
import { AgeRangeSelector } from "@/components/age-range-selector";
import { SearchAlerts } from "@/components/search-alerts";
import { SEARCH_ALERTS_ENABLED } from "@/lib/search/config";
import { rememberSearch } from "@/lib/search/recent";
import { trackSearch } from "@/lib/search/client";
import { RecentSearches } from "@/components/recent-searches";
import { BoyIcon, CakeIcon, NewIcon, SavedIcon, CategoriesIcon, CraftShapesIcon, CrownIcon, CategoryOutlineIcon, DifficultyIcon, DifficultyStepsIcon, FlameIcon, GiftIcon, GirlIcon, HomeIcon, MoonIcon, ProfileIcon, SearchIcon } from "@/components/app-icons";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { toast } from "@/components/ui/toast";
import { CANNOT_PRINT_HERE, askToPrint, canShareFile, printFile, printNeedsTap, printWay } from "@/lib/printing/client";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { searchTemplates } from "@/lib/templates/client";
import { templateQueryString } from "@/lib/templates/page-query";
import { usePagedTemplates } from "@/lib/templates/use-paged-templates";
import { releasePlayer, requestPlayer, type PlayerSlot } from "@/lib/video/player-slots";
import { DEFAULT_TEMPLATE_CATEGORIES, type AffiliateProductLink, type PublishedTemplate, type TemplateCategory, type TemplatePage } from "@/lib/templates/types";
import { embedFallbackRatio, parseVideoEmbedUrl } from "@/lib/templates/video-embed";
import { useEmbedPlayer } from "@/lib/video/use-embed-player";
import { useEmbedThumbnail } from "@/lib/video/use-embed-thumbnail";
import { hasSession, loadSupabase } from "@/lib/supabase/lazy";
import { warmUpVimeo } from "@/lib/vimeo/player-api";
import { hasInteracted, subscribeToInteraction } from "@/lib/navigation/interaction";
import { usePhoneHint, useSignedInHint } from "@/components/phone-hint";
import { isPageSettled, subscribeToPageSettled } from "@/lib/navigation/page-settled";
import { useStoryPlayer } from "@/components/story-player";
import { SHOW_SPECIAL_SECTIONS } from "@/lib/features";
import { categoryPath } from "@/lib/templates/category-path";
import { categoryCopy } from "@/lib/templates/category-copy";
import { startNavigationProgress } from "@/lib/navigation/progress";
import { setDownloaded, useHasDownloaded, getDownloadQuota, noteDownloadAnswer, openDownloadLimit, useDownloadQuota } from "@/lib/downloads/quota-client";
import { SetCard, SetStrip, useTemplateSet } from "@/components/template-sets";
import type { TemplateSetSummary } from "@/lib/sets/types";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";

// Parts people open rather than see straight away load on first use, so they don't slow down every page's start.
const ShareOptionsGrid = dynamic(() => import("@/components/share-options").then((module) => module.ShareOptionsGrid), { ssr: false, loading: () => <div className="h-40" /> });
const TemplateGallery = dynamic(() => import("@/components/template-gallery").then((module) => module.TemplateGallery), { ssr: false });
const SearchDialog = dynamic(() => import("@/components/search-dialog").then((module) => module.SearchDialog), { ssr: false });
const CategoriesDialog = dynamic(() => import("@/components/categories-dialog").then((module) => module.CategoriesDialog), { ssr: false });

/** Stays out of the page until first opened; after that it stays, so closing can animate. */
function useOpenedOnce(open: boolean) {
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return opened;
}

function LazySearchDialog(props: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return useOpenedOnce(props.open) ? <SearchDialog {...props} /> : null;
}

function LazyCategoriesDialog(props: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return useOpenedOnce(props.open) ? <CategoriesDialog {...props} /> : null;
}

export type Tab = "templates" | "browse" | "search" | "stories" | "products" | "profile";
export type Story = {
  id: string;
  title: string;
  subtitle: string;
  duration: number;
  palette: [string, string];
  accent: string;
  symbol: "moon" | "shapes" | "compass";
  lines: string[];
  scenes: string[];
  image?: string;
  sceneMedia?: Array<{ type: "image" | "video"; src: string }>;
  lyricsSrc?: string;
  audioSrc?: string;
};

export type TimedLyricLine = { time: number; text: string };

export const demoStories: Story[] = [
  {
    id: "tiny-explorer",
    title: "Nia’s Tiny Adventure",
    subtitle: "A big journey in the backyard",
    duration: 45,
    palette: ["#55321e", "#d9895b"],
    accent: "#ffe0ad",
    image: "/tiny-adventure.jpg",
    audioSrc: "/stories/tiny-explorer-narration.mp3",
    lyricsSrc: "/stories/tiny-explorer.lyrics.json",
    symbol: "compass",
    lines: [
      "Nia packed one snack and a very small map.",
      "The backyard, she decided, was really an entire jungle.",
      "A trail of ants led her beneath the tall sunflowers.",
      "\"Follow the leader,\" she whispered, tiptoeing behind them.",
      "The ants marched in a perfectly straight, busy little line.",
      "She crossed a pebble bridge over a silver puddle.",
      "A beetle waved two shiny antennae from a leaf.",
      "\"Good morning, explorer,\" it seemed to say.",
      "Nia marked the puddle on her map with a tiny star.",
      "The sunflowers swayed like giants bowing as she passed.",
      "She found a feather, a smooth stone, and a snail shell.",
      "Each one went carefully into her adventure pocket.",
      "Before dinner, the explorer found her way home.",
    ],
    scenes: ["Nia opens a map beside the sunflowers", "A tiny trail winds through the grass", "Pebbles become a brave explorer’s bridge", "Nia returns with a pocket full of stories"],
  },
];
type TemplateCollection = { id: string; name: string; templateIds: string[]; childAvatar?: string };
type TemplateCollectionRow = Omit<TemplateCollection, "templateIds"> & { template_collection_items: Array<{ template_id: string }> };
export type TemplateInteractions = {
  liked: Set<string>;
  saved: Set<string>;
  collections: TemplateCollection[];
  toggleLike: (templateId: string) => Promise<void>;
  saveToCollection: (templateId: string, options: { collectionId?: string; newName?: string }) => Promise<boolean>;
  removeSaved: (templateId: string) => Promise<boolean>;
  deleteCollection: (collectionId: string) => Promise<boolean>;
};

export type SubscriptionSummary = {
  planId: keyof typeof PLAN_DETAILS;
  billingType: "subscription" | "one_time";
  status: string;
  gateway: string;
  amount: number;
  currency: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
};
export type ProfileKidSummary = { id: string; name: string; birthYear: number; avatar: string; gender: string | null };

function triggerHaptic(pattern: number | number[] = 10) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(pattern);
  }
}

/** Thrown when a free account has used all of today's downloads. */
class DownloadLimitError extends Error {}

/** Resolves true when the download started, false when it failed, and "limit" when today's free downloads are used up. */
/**
 * The "Download started" toast. For people without a plan it also says how many free downloads are left today
 * and offers the plans: the moment right after getting a craft is when unlimited downloads mean the most.
 * When that was the last free one, the plan screen itself follows (see noteDownloadAnswer), so the toast stays plain.
 */
export function announceDownload(template: Template, subscribed: boolean) {
  const image = template.thumbnailUrl ?? template.galleryImages[0];
  const quota = subscribed ? null : getDownloadQuota();
  if (!quota || quota.left <= 0) {
    toast.add({ title: "Download started", data: { image } });
    return;
  }
  toast.add({ title: "Download started", timeout: 7000, data: { image, note: `${quota.left} free ${quota.left === 1 ? "download" : "downloads"} left today`, action: { label: "Go unlimited", href: "/subscription" } } });
}

/** Shows a problem to the visitor, unless the caller shows it in its own way (a queue of files marks the craft as failed). */
const tell = (message: string, quiet?: boolean) => { if (!quiet) window.alert(message); };

/** Makes sure the service worker (which names downloaded files) is running this page. Waits a moment at most: without it the file still downloads. */
async function fileNamerReady() {
  if (!("serviceWorker" in navigator) || navigator.serviceWorker.controller) return;
  try {
    await Promise.race([
      navigator.serviceWorker.register("/sw.js").then(() => new Promise<void>((resolve) => {
        if (navigator.serviceWorker.controller) resolve();
        else navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
      })),
      new Promise<void>((resolve) => window.setTimeout(resolve, 2000)),
    ]);
  } catch { /* The file is then saved under its stored name. */ }
}

/**
 * Starts a craft's file download. The browser saves the file straight from its link, without it passing through
 * the page's memory: the files can be very large, and holding one in memory fails on phones and on full disks.
 */
export async function downloadTemplate(template: Pick<Template, "slug" | "hasPrintable">, { quiet = false }: { quiet?: boolean } = {}): Promise<boolean | "limit"> {
  if (!template.hasPrintable) {
    tell("The printable file for this template is not available yet.", quiet);
    return false;
  }

  try {
    const [linkResponse] = await Promise.all([fetch(`/api/templates/${template.slug}/download`), fileNamerReady()]);
    const linkData = await linkResponse.json();
    if (linkResponse.status === 401) {
      window.location.href = "/login";
      return false;
    }
    noteDownloadAnswer(linkData);
    if (linkData.limitReached) return "limit";
    if (!linkResponse.ok || !linkData.url) {
      tell(linkData.error || "The printable file could not be downloaded. Please try again.", quiet);
      return false;
    }

    // The link answers as a file to save, so opening it in a hidden frame starts the download and leaves the page as it is.
    const frame = document.createElement("iframe");
    frame.style.display = "none";
    // The file is asked for by its own name: the service worker passes it on under that name (see public/sw.js).
    const filename = typeof linkData.filename === "string" ? linkData.filename : `${template.slug}-template.pdf`;
    frame.src = `/api/downloads/file?u=${encodeURIComponent(linkData.url)}&n=${encodeURIComponent(filename)}`;
    document.body.appendChild(frame);
    window.setTimeout(() => frame.remove(), 120_000);
    return true;
  } catch {
    tell("The printable file could not be downloaded. Please try again.", quiet);
    return false;
  }
}

async function loadPrintableTemplate(template: Pick<Template, "slug" | "hasPrintable">) {
  if (!template.hasPrintable) {
    throw new Error("The printable file for this template is not available yet.");
  }

  const linkResponse = await fetch(`/api/templates/${template.slug}/download`);
  const linkData = await linkResponse.json();
  if (linkResponse.status === 401) {
    window.location.href = "/login";
    return null;
  }
  noteDownloadAnswer(linkData);
  if (linkData.limitReached) throw new DownloadLimitError();
  if (!linkResponse.ok || !linkData.url) {
    throw new Error(linkData.error || "The printable file could not be opened. Please try again.");
  }

  const response = await fetch(linkData.url);
  if (!response.ok) throw new Error(`Printable request failed with status ${response.status}`);
  return response.blob();
}

/** A loaded printable as a named file, as the system's share sheet wants it. */
const printableFile = (blob: Blob, slug: string) => new File([blob], `${slug}.${blob.type === "application/pdf" ? "pdf" : blob.type.split("/")[1] || "pdf"}`, { type: blob.type || "application/pdf" });

/** A craft's printable, loaded and named. "limit" when today's free downloads are used up; null when it could not be loaded. */
export async function loadPrintableFile(template: Pick<Template, "slug" | "hasPrintable">): Promise<File | "limit" | null> {
  try {
    const blob = await loadPrintableTemplate(template);
    return blob ? printableFile(blob, template.slug) : null;
  } catch (error) {
    return error instanceof DownloadLimitError ? "limit" : null;
  }
}

/**
 * Prints one craft, in the way this device can (see lib/printing/client.ts): the browser's print dialog where it
 * works, the system's own sheet on phones, a new tab where only the browser's file viewer can print.
 * Resolves "limit" when today's free downloads are used up, so the caller can offer a plan.
 */
export async function printTemplate(template: Pick<Template, "slug" | "name" | "hasPrintable">): Promise<boolean | "limit"> {
  try {
    const blob = await loadPrintableTemplate(template);
    if (!blob) return false;
    const file = printableFile(blob, template.slug);
    const way = printWay(file);
    if (way === "none") {
      window.alert(CANNOT_PRINT_HERE);
      return false;
    }
    if (!printNeedsTap(way)) {
      if (await printFile(file, template.name, way)) return true;
      // A file that could not be drawn into the page (Android) can still be handed to another app.
      if (way === "page" && canShareFile(file)) return await askToPrint(file, template.name, "sheet");
      throw new Error("The printable file could not be opened for printing. Download it and print it from the file.");
    }
    // The sheet and the new tab only open straight after a tap. If the file loaded quickly enough the tap that asked
    // for it still counts; otherwise a small prompt asks for one more.
    if (navigator.userActivation?.isActive && await printFile(file, template.name, way)) return true;
    return await askToPrint(file, template.name, way);
  } catch (error) {
    if (error instanceof DownloadLimitError) return "limit";
    window.alert(error instanceof Error && !/fetch/i.test(error.message) ? error.message : "The printable file could not be opened for printing. Download it and print it from the file.");
    return false;
  }
}

export type Template = {
  id: string;
  name: string;
  slug: string;
  category: string;
  categorySlug?: string;
  /** Main (root) category ids of every category the template is in, for the home category filter. */
  categoryRootIds: string[];
  /** Every category id the template is assigned to, including subcategories. */
  categoryIds: string[];
  time: string;
  downloadCount: number;
  badge: string | null;
  difficulty: "Easy" | "Medium" | "Advanced";
  supplies: string;
  description: string;
  videoSrc: string | null;
  videoEmbedUrl: string | null;
  thumbnailUrl: string | null;
  galleryImages: string[];
  galleryAltText: string[];
  supplyItems: Array<{ name: string; icon: string | null }>;
  specs: Array<{ label: string; value: string }>;
  affiliateProducts: AffiliateProductLink[];
  tags: string[];
  hasPrintable: boolean;
  canPrint: boolean;
  isFree: boolean;
  minimumAge: number | null;
  maximumAge: number | null;
  gender: "boy" | "girl" | null;
  publishedAt: string | null;
  palette?: [string, string, string];
  motif?: "flowers" | "lantern" | "origami" | "card" | "wreath" | "clay" | "vase" | "hanger";
};

export function mapPublishedTemplate(template: PublishedTemplate): Template {
  const difficulty = `${template.difficulty[0].toUpperCase()}${template.difficulty.slice(1)}` as Template["difficulty"];
  return {
    id: template.id,
    name: template.title,
    slug: template.slug,
    category: template.category.name,
    categorySlug: template.category.slug,
    // Cached template data from before this field existed has only its primary category.
    categoryRootIds: template.categoryRootIds ?? [template.category.parentId ?? template.category.id],
    categoryIds: template.categoryIds ?? [template.category.id],
    time: `${template.durationMinutes} min`,
    downloadCount: template.downloadCount ?? 0,
    badge: template.badge ?? null,
    difficulty,
    supplies: `${template.supplies.length} ${template.supplies.length === 1 ? "supply" : "supplies"}`,
    description: template.shortDescription,
    videoSrc: template.videoUrl,
    videoEmbedUrl: template.videoEmbedUrl,
    thumbnailUrl: template.thumbnailUrl,
    galleryImages: template.galleryImages.map((image) => image.url),
    galleryAltText: template.galleryImages.map((image) => image.altText),
    supplyItems: template.supplies.map((supply) => ({ name: supply.name, icon: supply.icon })),
    specs: template.specs.map((spec) => ({ label: spec.label, value: spec.value })),
    // Cached template data from before this field existed has no affiliateProducts.
    affiliateProducts: template.affiliateProducts ?? [],
    tags: template.tags ?? [],
    hasPrintable: template.hasPrintable,
    canPrint: template.hasPrintable && !template.printableIsZip,
    isFree: template.isFree,
    minimumAge: template.minimumAge,
    maximumAge: template.maximumAge,
    // Cached template data from before this field existed has no gender.
    gender: template.gender ?? null,
    publishedAt: template.publishedAt ?? null,
  };
}

export function useTemplateInteractions(): TemplateInteractions {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [liked, setLiked] = useState<Set<string>>(() => new Set());
  const [saved, setSaved] = useState<Set<string>>(() => new Set());
  const [collections, setCollections] = useState<TemplateCollection[]>([]);

  const loadInteractions = async (nextUser: User | null) => {
    setUser(nextUser);
    if (!nextUser) {
      setLiked(new Set());
      setSaved(new Set());
      setCollections([]);
      return;
    }

    const supabase = await loadSupabase();
    const [likesResult, collectionsResult, kidsResult, downloadsResult] = await Promise.all([
      supabase.from("template_likes").select("template_id").eq("user_id", nextUser.id),
      supabase.from("template_collections").select("id, name, template_collection_items(template_id)").eq("user_id", nextUser.id).order("created_at"),
      supabase.from("kids").select("collection_id, avatar").eq("user_id", nextUser.id),
      supabase.from("template_downloads").select("template_id").eq("user_id", nextUser.id),
    ]);
    if (!downloadsResult.error) setDownloaded((downloadsResult.data ?? []).map((item: { template_id: string }) => item.template_id));
    if (!likesResult.error) setLiked(new Set((likesResult.data ?? []).map((item: { template_id: string }) => item.template_id)));
    if (!collectionsResult.error) {
      const rows = (collectionsResult.data ?? []) as TemplateCollectionRow[];
      const childAvatarRows = (kidsResult.data ?? []) as Array<{ collection_id: string; avatar: string }>;
      const childAvatars = new Map<string, string>(childAvatarRows.map((kid) => [kid.collection_id, kid.avatar]));
      setCollections(rows
        .map(({ id, name, template_collection_items }) => ({ id, name, templateIds: template_collection_items.map((item) => item.template_id), childAvatar: childAvatars.get(id) }))
        .sort((a, b) => Number(Boolean(b.childAvatar)) - Number(Boolean(a.childAvatar))));
      setSaved(new Set(rows.flatMap((collection) => collection.template_collection_items.map((item) => item.template_id))));
    }
  };

  // Signed-out visitors have nothing to load, so they never download the database client. The listener reports the
  // current session as soon as it starts, so asking for it separately would load everything twice.
  useEffect(() => {
    if (!hasSession()) return;
    let active = true;
    let stop: (() => void) | undefined;
    let loadedFor: string | null | undefined;
    void loadSupabase().then((supabase) => {
      if (!active) return;
      const { data: listener } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
        const nextUser = session?.user ?? null;
        // Token refreshes repeat the same person.
        if (loadedFor === (nextUser?.id ?? null)) return;
        loadedFor = nextUser?.id ?? null;
        window.setTimeout(() => { if (active) void loadInteractions(nextUser); }, 0);
      });
      stop = () => listener.subscription.unsubscribe();
    });
    return () => {
      active = false;
      stop?.();
    };
  }, []);

  const requireUser = async () => {
    if (user) return user;
    // Tapped before the session finished loading: check rather than sending a signed-in person to the login page.
    if (hasSession()) {
      const { data } = await (await loadSupabase()).auth.getUser();
      if (data.user) return data.user;
    }
    router.push("/login");
    return null;
  };

  const toggleLike = async (templateId: string) => {
    const activeUser = await requireUser();
    if (!activeUser) return;
    const wasLiked = liked.has(templateId);
    setLiked((current) => {
      const next = new Set(current);
      if (wasLiked) next.delete(templateId);
      else next.add(templateId);
      return next;
    });

    const supabase = await loadSupabase();
    const { error } = wasLiked
      ? await supabase.from("template_likes").delete().eq("user_id", activeUser.id).eq("template_id", templateId)
      : await supabase.from("template_likes").insert({ user_id: activeUser.id, template_id: templateId });
    if (error) {
      setLiked((current) => {
        const next = new Set(current);
        if (wasLiked) next.add(templateId);
        else next.delete(templateId);
        return next;
      });
    }
  };

  const saveToCollection = async (templateId: string, options: { collectionId?: string; newName?: string }) => {
    const activeUser = await requireUser();
    if (!activeUser) return false;
    const supabase = await loadSupabase();
    let collectionId = options.collectionId;

    if (!collectionId) {
      const name = options.newName?.trim();
      if (!name) return false;
      const existing = collections.find((collection) => collection.name.toLowerCase() === name.toLowerCase());
      if (existing) collectionId = existing.id;
      else {
        const { data, error } = await supabase.from("template_collections").insert({ user_id: activeUser.id, name }).select("id, name").single();
        if (error || !data) return false;
        collectionId = data.id;
        setCollections((current) => [...current, { ...data, templateIds: [] }]);
      }
    }

    const { error } = await supabase.from("template_collection_items").upsert(
      { collection_id: collectionId, template_id: templateId },
      { onConflict: "collection_id,template_id", ignoreDuplicates: true },
    );
    if (error) return false;
    setSaved((current) => new Set(current).add(templateId));
    setCollections((current) => current.map((collection) => collection.id === collectionId && !collection.templateIds.includes(templateId)
      ? { ...collection, templateIds: [...collection.templateIds, templateId] }
      : collection));
    return true;
  };

  const removeSaved = async (templateId: string) => {
    const activeUser = await requireUser();
    if (!activeUser) return false;
    const supabase = await loadSupabase();
    const { error } = await supabase.from("template_collection_items").delete().eq("template_id", templateId);
    if (error) return false;
    setSaved((current) => {
      const next = new Set(current);
      next.delete(templateId);
      return next;
    });
    setCollections((current) => current.map((collection) => ({ ...collection, templateIds: collection.templateIds.filter((id) => id !== templateId) })));
    return true;
  };

  const deleteCollection = async (collectionId: string) => {
    const activeUser = await requireUser();
    if (!activeUser) return false;
    const supabase = await loadSupabase();
    const { error } = await supabase.rpc("delete_template_collection", { collection_id_input: collectionId });
    if (error) return false;
    const remaining = collections.filter((collection) => collection.id !== collectionId);
    setCollections(remaining);
    setSaved(new Set(remaining.flatMap((collection) => collection.templateIds)));
    return true;
  };

  return { liked, saved, collections, toggleLike, saveToCollection, removeSaved, deleteCollection };
}

const EMPTY_SETS: TemplateSetSummary[] = [];

type AppShellContextValue = {
  initialPage: TemplatePage | null;
  sets: TemplateSetSummary[];
  categories: TemplateCategory[];
  subcategories: TemplateCategory[];
  interactions: TemplateInteractions;
  subscribed: boolean;
  canAddTemplates: boolean;
  isAdmin: boolean;
  trialOffer: boolean;
  currency: "INR" | "USD";
  parentName: string;
  subscription: SubscriptionSummary | null;
  profileKids: ProfileKidSummary[];
  activeTab: Tab;
  goToTab: (tab: Tab) => void;
  openTemplate: (template: Template) => void;
};

const AppShellContext = createContext<AppShellContextValue | null>(null);

export function useAppShell() {
  const context = useContext(AppShellContext);
  if (!context) throw new Error("useAppShell must be used within AppShell");
  return context;
}

export const TAB_ROUTES: Partial<Record<Tab, string>> = {
  templates: "/",
  browse: "/browse",
  search: "/search",
  profile: "/profile",
  stories: "/stories",
};

export function tabRoute(tab: Tab): string {
  return TAB_ROUTES[tab] ?? "/";
}

function AppShell({ children, initialPage = null, initialSets = EMPTY_SETS, initialCategories = DEFAULT_TEMPLATE_CATEGORIES, canAddTemplates = false, isAdmin = false, trialOffer = false, currency = "INR", subscribed = false, parentName = "", subscription = null, profileKids = [] }: { children: ReactNode; initialPage?: TemplatePage | null; /** The sets shown between the crafts of the home feed. */ initialSets?: TemplateSetSummary[]; initialCategories?: TemplateCategory[]; canAddTemplates?: boolean; isAdmin?: boolean; trialOffer?: boolean; currency?: "INR" | "USD"; subscribed?: boolean; parentName?: string; subscription?: SubscriptionSummary | null; profileKids?: ProfileKidSummary[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const player = useStoryPlayer();
  const storyDetailRef = useRef<StoryDetailHandle | null>(null);
  const interactions = useTemplateInteractions();
  const allCategories = initialCategories
    .filter((category) => category.slug !== "craft-classes" && category.slug !== "stories");
  // Browse and search list main categories; subcategories are only used by the home category filter.
  const categories = allCategories.filter((category) => !category.parentId);
  const subcategories = allCategories.filter((category) => category.parentId);

  const openTemplate = (template: Template) => {
    router.push(`/t/${template.slug}`);
  };

  const routeTab: Tab = pathname === "/browse" ? "browse" : pathname === "/search" ? "search" : pathname === "/profile" ? "profile" : "templates";
  // Highlight the tapped tab immediately; it reverts to the route's tab once navigation settles.
  const [activeTab, setOptimisticTab] = useOptimistic<Tab>(routeTab);

  const goToTab = (nextTab: Tab) => {
    const targetUrl = tabRoute(nextTab);
    startNavigationProgress(targetUrl);
    const navigate = () => startTransition(() => {
      setOptimisticTab(nextTab);
      router.push(targetUrl);
    });
    if (player.story) {
      player.setPlaying(false);
      if (!player.minimized) {
        const finish = () => { player.minimize(); navigate(); };
        if (storyDetailRef.current) storyDetailRef.current.minimize(finish);
        else finish();
        return;
      }
    }
    navigate();
  };

  const contextValue: AppShellContextValue = {
    initialPage, sets: initialSets, categories, subcategories, interactions, subscribed, canAddTemplates, isAdmin, trialOffer, currency,
    parentName, subscription, profileKids, activeTab, goToTab, openTemplate,
  };

  return (
    <AppShellContext.Provider value={contextValue}>
      <main className="h-dvh w-full overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
        <div className="relative isolate flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--background)]">
          {children}
        </div>

        {player.story && !player.minimized ? (
          <StoryDetail
            ref={storyDetailRef}
            story={player.story}
            progress={player.progress}
            playing={player.playing}
            onProgressChange={player.setProgress}
            onPlayingChange={player.setPlaying}
            onMinimize={() => { player.minimize(); router.push("/stories"); }}
          />
        ) : null}

        <BottomNav subscribed={subscribed} active={player.story && !player.minimized ? "stories" : activeTab} nowPlaying={player.story ? { story: player.story, progress: player.progress, playing: player.playing, onOpen: () => {
          const story = player.story!;
          if (player.minimized) {
            player.restore();
            router.push(`/stories/${story.id}`);
          } else if (storyDetailRef.current) {
            storyDetailRef.current.minimize();
          } else {
            player.minimize();
            router.push("/stories");
          }
        }, onTogglePlaying: () => player.setPlaying(!player.playing) } : undefined} onChange={goToTab} />
      </main>
    </AppShellContext.Provider>
  );
}

type HomeFilters = {
  ageMin: number | null;
  ageMax: number | null;
  category: string | null;
  gender: "boy" | "girl" | null;
  freeOnly: boolean;
  difficulty: Template["difficulty"] | null;
  sort: "popular" | "new" | null;
};

const EMPTY_HOME_FILTERS: HomeFilters = { ageMin: null, ageMax: null, category: null, gender: null, freeOnly: false, difficulty: null, sort: null };

function homeQuery(filters: HomeFilters, category: string | undefined) {
  return templateQueryString({
    category,
    ageMin: filters.ageMin ?? undefined,
    ageMax: filters.ageMax ?? undefined,
    difficulty: filters.difficulty ? (filters.difficulty.toLowerCase() as PublishedTemplate["difficulty"]) : undefined,
    free: filters.freeOnly || undefined,
    gender: filters.gender ?? undefined,
    sort: filters.sort ?? undefined,
  });
}

/** The cards of a paged list, plus what TemplateFeed needs to load more of it. */
function useTemplateFeed(query: string, initialQuery: string, initialPage: TemplatePage | null) {
  const { items, total, hasMore, failed, retry, loadMore } = usePagedTemplates(query, initialQuery, initialPage);
  const templates = useMemo(() => (items ?? []).map(mapPublishedTemplate), [items]);
  return { templates, total, paging: { loading: items === null, hasMore, failed, onRetry: retry, onEndReached: loadMore } };
}

export function TemplatesTabContent() {
  const { initialPage, sets, categories, subcategories, subscribed, trialOffer, currency, interactions, activeTab, goToTab, openTemplate, profileKids } = useAppShell();
  const [filters, setFilters] = useState<HomeFilters>(EMPTY_HOME_FILTERS);
  const filtersActive = Object.entries(filters).some(([key, value]) => value !== EMPTY_HOME_FILTERS[key as keyof HomeFilters]);
  const category = [...categories, ...subcategories].find((item) => item.id === filters.category)?.slug;
  const { templates, paging } = useTemplateFeed(homeQuery(filters, category), "", initialPage);
  // Main categories in display order with their subcategories nested inside; the counts come with them.
  const categoryGroups = useMemo<CategoryFilterGroup[]>(() => categories.filter((item) => item.templateCount).map((item) => ({
    id: item.id,
    name: item.name,
    count: item.templateCount ?? 0,
    children: subcategories.filter((child) => child.parentId === item.id && child.templateCount).map((child) => ({ id: child.id, name: child.name, count: child.templateCount ?? 0 })),
  })), [categories, subcategories]);
  const initialCount = initialPage?.data.length ?? 0;
  // Random position for the install tile, picked once in the browser so server and client markup match.
  // It lands below the first screen: adding a tile moves every card after it, which must not happen in view.
  const [installIndex, setInstallIndex] = useState<number | null>(null);
  useEffect(() => {
    if (initialCount <= INSTALL_TILE_FIRST_INDEX) return;
    setInstallIndex(INSTALL_TILE_FIRST_INDEX + Math.floor(Math.random() * (Math.min(initialCount, 24) - INSTALL_TILE_FIRST_INDEX)));
  }, [initialCount]);
  // Promo tiles would crowd a filtered result list, so they only appear in the unfiltered feed.
  const signedIn = useSignedInHint();
  // A few sets sit between the crafts, each as one card showing what is inside. Tapping one opens the set's own page.
  const inserts = filtersActive ? [] : [{ at: installIndex, node: <InstallTile /> }, { at: 10, node: <RequestTemplateCard /> }, ...(subscribed ? [] : [{ at: 4, node: <PlanCard currency={currency} /> }, { at: 32, node: <PlanCard currency={currency} /> }]), ...sets.slice(0, 3).map((set, index) => ({ at: 2 + index * 7, node: <SetCard set={set} subscribed={subscribed} eager={index === 0} /> }))];
  return (
    <section className="m-0 flex min-h-0 flex-1 flex-col bg-white p-0">
      <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} activeTab={activeTab} onTabChange={goToTab} />
      <HomeFilterBar filters={filters} onChange={setFilters} categoryGroups={categoryGroups} active={filtersActive} kids={profileKids} tight={signedIn} />
      <TemplateFeed templates={templates} paging={paging} scrollResetKey={JSON.stringify(filters)} empty={filtersActive ? <EmptyFilterResults onClear={() => setFilters(EMPTY_HOME_FILTERS)} /> : undefined} leading={trialOffer && !filtersActive ? <TrialOfferCard /> : null} inserts={inserts} onOpenDetail={openTemplate} subscribed={subscribed} interactions={interactions} />
    </section>
  );
}

type CategoryFilterGroup = {
  id: string;
  name: string;
  count: number;
  children: Array<{ id: string; name: string; count: number }>;
};

// The chip shows the picked category's name; a subcategory name that also exists in another group gets its group added.
function categoryFilterLabel(groups: CategoryFilterGroup[], categoryId: string | null) {
  if (!categoryId) return null;
  for (const group of groups) {
    if (group.id === categoryId) return group.name;
    const child = group.children.find((item) => item.id === categoryId);
    if (!child) continue;
    const repeated = groups.some((other) => other.id !== group.id && other.children.some((item) => item.name === child.name));
    return repeated ? `${child.name} · ${group.name}` : child.name;
  }
  return null;
}

/** The age and gender filters that show crafts suited to one child. */
function kidFilters(kid: ProfileKidSummary): Pick<HomeFilters, "ageMin" | "ageMax" | "gender"> {
  const age = Math.min(Math.max(new Date().getFullYear() - kid.birthYear, 0), 16);
  return { ageMin: age, ageMax: age, gender: kid.gender === "boy" || kid.gender === "girl" ? kid.gender : null };
}

function HomeFilterBar({ filters, onChange, categoryGroups, active, categoryLabel = "Category", kids = [], tight = false }: { /** Home, for signed-in visitors: the row sits closer to the bar above and the crafts below. */ tight?: boolean; /** The signed-in person's children: each gets a chip that shows crafts for their age. */ kids?: ProfileKidSummary[]; /** Name of the category menu; the category page uses it to list types. */ categoryLabel?: string; filters: HomeFilters; onChange: (filters: HomeFilters) => void; categoryGroups: CategoryFilterGroup[]; active: boolean }) {
  const update = (patch: Partial<HomeFilters>) => onChange({ ...filters, ...patch });
  const ageLabel = filters.ageMin === null || filters.ageMax === null
    ? "Age"
    : filters.ageMin === filters.ageMax ? `Age ${filters.ageMin}` : `Age ${filters.ageMin}–${filters.ageMax}`;
  const toggle = <K extends keyof HomeFilters>(key: K, value: HomeFilters[K]) => update({ [key]: filters[key] === value ? EMPTY_HOME_FILTERS[key] : value } as Partial<HomeFilters>);

  return (
    <div role="toolbar" aria-label="Filter templates" className={`flex shrink-0 items-center gap-2 overflow-x-auto px-3 pt-0 [scrollbar-width:none] md:px-4 lg:px-5 [&::-webkit-scrollbar]:hidden ${tight ? "-mt-1.5 pb-1.5" : "pb-3"}`}>
      {active ? (
        <button type="button" aria-label="Clear all filters" onClick={() => onChange(EMPTY_HOME_FILTERS)} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#f2f2f2] text-black transition active:scale-95 hover:bg-[#e9e9e9] min-[1033px]:h-14 min-[1033px]:w-14 min-[1033px]:rounded-[18px]">
          <X className="h-5 w-5" strokeWidth={2.25} />
        </button>
      ) : null}

      {kids.map((kid) => {
        const wanted = kidFilters(kid);
        const selected = filters.ageMin === wanted.ageMin && filters.ageMax === wanted.ageMax && filters.gender === wanted.gender;
        return (
          <button key={kid.id} type="button" aria-pressed={selected} aria-label={`Crafts for ${kid.name}`} onClick={() => { triggerHaptic(); update(selected ? { ageMin: null, ageMax: null, gender: null } : wanted); }} className={`${filterChipClass(selected)} pl-1.5 min-[1033px]:pl-2`}>
            <KidAvatar avatar={kid.avatar} size={32} className="bg-white min-[1033px]:!h-10 min-[1033px]:!w-10" />
            <span className="max-w-24 truncate">{kid.name}</span>
          </button>
        );
      })}

      <FilterChip icon={<FlameIcon />} selected={filters.sort === "popular"} onClick={() => toggle("sort", "popular")}>Popular</FilterChip>
      <FilterChip icon={<NewIcon />} selected={filters.sort === "new"} onClick={() => toggle("sort", "new")}>New</FilterChip>

      {/* The menu stays open so a range can be picked with two taps. */}
      <FilterMenu icon={<CakeIcon />} label={ageLabel} selected={filters.ageMin !== null} title="Age range" className="w-80">
        <AgeRangeSelector minimumAge={filters.ageMin} maximumAge={filters.ageMax} onChange={(ageMin, ageMax) => update({ ageMin, ageMax })} allowClear startAge={2} />
      </FilterMenu>
      {categoryGroups.length > (categoryLabel === "Category" ? 1 : 0) || categoryGroups.some((group) => group.children.length) ? (
        <FilterMenu icon={<CraftShapesIcon />} label={categoryFilterLabel(categoryGroups, filters.category) ?? categoryLabel} selected={filters.category !== null} title={categoryLabel} className="w-64">
          <CategoryFilterOptions groups={categoryGroups} value={filters.category} onSelect={(category) => update({ category })} />
        </FilterMenu>
      ) : null}
      <FilterChip icon={<GiftIcon />} selected={filters.freeOnly} onClick={() => update({ freeOnly: !filters.freeOnly })}>Free</FilterChip>
      <FilterChip icon={<BoyIcon />} selected={filters.gender === "boy"} onClick={() => toggle("gender", "boy")}>Boys</FilterChip>
      <FilterChip icon={<GirlIcon />} selected={filters.gender === "girl"} onClick={() => toggle("gender", "girl")}>Girls</FilterChip>
      <FilterMenu icon={filters.difficulty ? <DifficultyIcon level={filters.difficulty} /> : <DifficultyStepsIcon />} label={filters.difficulty ?? "Difficulty"} selected={filters.difficulty !== null} title="Difficulty">
        <FilterOptions options={(["Easy", "Medium", "Advanced"] as const).map((level) => ({ value: level, label: level, icon: <DifficultyIcon level={level} className="h-5 w-5 shrink-0" /> }))} value={filters.difficulty} onSelect={(difficulty) => update({ difficulty })} />
      </FilterMenu>
    </div>
  );
}

function FilterChip({ icon, selected, onClick, children }: { icon: ReactNode; selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={selected} onClick={() => { triggerHaptic(); onClick(); }} className={filterChipClass(selected)}>
      {icon}
      {children}
    </button>
  );
}

function EmptyFilterResults({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-3 px-8 text-center">
      <p className="text-sm text-black/60">No templates match these filters.</p>
      <button type="button" onClick={onClear} className="h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition active:scale-95">Clear filters</button>
    </div>
  );
}

export function filterChipClass(selected: boolean) {
  // Same size, shape and colors as the navbar buttons above.
  return `flex h-12 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl px-4 text-[15px] font-medium transition active:scale-95 min-[1033px]:h-14 min-[1033px]:rounded-[18px] min-[1033px]:px-5 min-[1033px]:text-sm ${selected ? "bg-brand text-white" : "bg-[#f2f2f2] text-black hover:bg-[#e9e9e9]"}`;
}

function FilterMenu({ icon, label, selected, title, className = "w-56", children }: { icon: ReactNode; label: string; selected: boolean; title: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={filterChipClass(selected)}>
        {icon}
        {label}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={2.4} />
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={6} className={`${className} rounded-2xl bg-white p-3`}>
        <PopoverTitle className="sr-only">{title}</PopoverTitle>
        <div onClick={(event) => { if ((event.target as HTMLElement).closest("[data-closes-menu]")) setOpen(false); }}>{children}</div>
      </PopoverContent>
    </Popover>
  );
}

function FilterOptions<T extends string>({ options, value, onSelect }: { options: Array<{ value: T; label: string; icon?: ReactNode }>; value: T | null; onSelect: (value: T | null) => void }) {
  return (
    <div className="flex max-h-72 flex-col gap-0.5 overflow-y-auto">
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <button key={option.value} type="button" data-closes-menu aria-pressed={selected} onClick={() => onSelect(selected ? null : option.value)} className={`flex h-10 items-center justify-between rounded-lg px-3 text-left text-sm transition ${selected ? "bg-black/[0.06] font-semibold text-black" : "text-black/75 hover:bg-black/[0.04]"}`}>
            <span className="flex min-w-0 items-center gap-2.5">{option.icon}<span className="truncate">{option.label}</span></span>
            {selected ? <Check className="h-4 w-4" strokeWidth={2.4} /> : null}
          </button>
        );
      })}
    </div>
  );
}

// Two-step menu: main categories first; one with subcategories opens its own list ("All …" plus each type),
// with a back arrow. The menu reopens on the group holding the current choice.
function CategoryFilterOptions({ groups, value, onSelect }: { groups: CategoryFilterGroup[]; value: string | null; onSelect: (value: string | null) => void }) {
  const [openGroupId, setOpenGroupId] = useState<string | null>(() => groups.find((group) => group.children.some((child) => child.id === value))?.id ?? null);
  const openGroup = groups.find((group) => group.id === openGroupId) ?? null;
  const rowClass = (selected: boolean) => `flex h-11 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm transition ${selected ? "bg-black/[0.06] font-semibold text-black" : "text-black/75 hover:bg-black/[0.04]"}`;
  const count = (amount: number) => <span className="ml-auto shrink-0 pl-2 text-xs tabular-nums text-black/55">{amount}</span>;
  // Tapping the current choice again clears it.
  const pick = (id: string) => onSelect(value === id ? null : id);

  if (openGroup) {
    const allSelected = value === openGroup.id;
    return (
      <div className="flex max-h-80 flex-col gap-0.5 overflow-y-auto">
        <button type="button" onClick={() => setOpenGroupId(null)} className="mb-1 flex h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-black transition hover:bg-black/[0.04]">
          <ArrowLeft className="h-4 w-4" strokeWidth={2.2} />
          <span className="truncate">{openGroup.name}</span>
        </button>
        <button type="button" data-closes-menu aria-pressed={allSelected} onClick={() => pick(openGroup.id)} className={rowClass(allSelected)}>
          <span className="truncate">All {openGroup.name}</span>
          {count(openGroup.count)}
          {allSelected ? <Check className="h-4 w-4 shrink-0" strokeWidth={2.4} /> : null}
        </button>
        {openGroup.children.map((child) => {
          const selected = value === child.id;
          return (
            <button key={child.id} type="button" data-closes-menu aria-pressed={selected} onClick={() => pick(child.id)} className={rowClass(selected)}>
              <span className="truncate">{child.name}</span>
              {count(child.count)}
              {selected ? <Check className="h-4 w-4 shrink-0" strokeWidth={2.4} /> : null}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex max-h-80 flex-col gap-0.5 overflow-y-auto">
      {groups.map((group) => {
        const hasTypes = group.children.length > 0;
        // A group counts as chosen when it, or one of its types, is the current filter.
        const selected = value === group.id || group.children.some((child) => child.id === value);
        return (
          <button
            key={group.id}
            type="button"
            data-closes-menu={hasTypes ? undefined : true}
            aria-pressed={selected}
            aria-haspopup={hasTypes ? "menu" : undefined}
            onClick={() => (hasTypes ? setOpenGroupId(group.id) : pick(group.id))}
            className={rowClass(selected)}
          >
            <span className="truncate">{group.name}</span>
            {count(group.count)}
            {hasTypes ? <ChevronRight className="h-4 w-4 shrink-0 text-black/55" strokeWidth={2.2} /> : selected ? <Check className="h-4 w-4 shrink-0" strokeWidth={2.4} /> : null}
          </button>
        );
      })}
    </div>
  );
}

export function BrowseTabContent({ covers = {} }: { /** The first three craft pictures of each category, by category id. */ covers?: Record<string, string[]> }) {
  const { categories, subscribed, activeTab, goToTab } = useAppShell();
  const router = useRouter();
  return (
    <section className="flex min-h-0 flex-1 flex-col bg-white">
      <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} activeTab={activeTab} onTabChange={goToTab} />
      <div className="mx-auto min-h-0 w-full max-w-none flex-1 overflow-y-auto px-4 pb-28 pt-1 min-[1033px]:max-w-3xl">
        <h1 className="sr-only">Categories</h1>
        {/* Each category is a neat deck: its first craft as a square picture, with the plain edges of two more cards showing
            above it, and the name and size written underneath where they are easy to read. */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:gap-x-5">
          {categories.map((category, position) => (
            <DeckCard key={category.id} href={categoryPath(category.slug)} picture={covers[category.id]?.[0]} name={category.name} caption={category.templateCount ? `${category.templateCount} ${category.templateCount === 1 ? "craft" : "crafts"}` : undefined} eager={position < 6} empty={<CategoryIcon icon={category.icon} name={category.name} className="h-8 w-8" />} />
          ))}
        </div>
        {SHOW_SPECIAL_SECTIONS ? <>
        <p className="mb-2.5 mt-8 text-xs font-medium text-black/55">Special</p>
        <div className="grid grid-cols-1 gap-3">
          <button
            type="button"
            onClick={() => router.push("/craft-classes")}
            className="flex h-14 items-center justify-between rounded-2xl bg-brand px-4 text-white transition hover:bg-brand/90 active:scale-[0.98]"
          >
            <span className="flex items-center gap-2">
              <CirclePlay aria-hidden="true" className="h-5 w-5 text-white" strokeWidth={2.5} />
              <span className="text-[15px] font-semibold">Craft Classes</span>
            </span>
            <ChevronRight aria-hidden="true" className="h-4 w-4 text-white/45" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={() => router.push("/stories")}
            className="flex h-14 items-center justify-between rounded-2xl bg-brand px-4 text-white transition hover:bg-brand/90 active:scale-[0.98]"
          >
            <span className="flex items-center gap-2">
              <BookOpen aria-hidden="true" className="h-5 w-5 text-white" strokeWidth={2.25} />
              <span className="text-[15px] font-semibold">Stories</span>
            </span>
            <ChevronRight aria-hidden="true" className="h-4 w-4 text-white/45" strokeWidth={2} />
          </button>
          <Link prefetch={false}
            href="/games"
            className="flex h-14 items-center justify-between rounded-2xl bg-brand px-4 text-white transition hover:bg-brand/90 active:scale-[0.98]"
          >
            <span className="flex items-center gap-2">
              <Puzzle aria-hidden="true" className="h-5 w-5 text-white" strokeWidth={2.25} />
              <span className="text-[15px] font-semibold">Games</span>
            </span>
            <ChevronRight aria-hidden="true" className="h-4 w-4 text-white/45" strokeWidth={2} />
          </Link>
        </div>
        </> : null}
      </div>
    </section>
  );
}

export function SearchTabContent() {
  const { initialPage, subscribed, activeTab, goToTab, interactions, openTemplate } = useAppShell();
  return <SearchScreen initialPage={initialPage} onOpenDetail={openTemplate} subscribed={subscribed} activeTab={activeTab} onTabChange={goToTab} interactions={interactions} />;
}

export function ProfileTabContent() {
  const { interactions, subscribed, canAddTemplates, isAdmin, activeTab, goToTab, parentName, subscription, profileKids } = useAppShell();
  return <ProfileScreen interactions={interactions} subscribed={subscribed} canAddTemplates={canAddTemplates} isAdmin={isAdmin} activeTab={activeTab} onTabChange={goToTab} parentName={parentName} subscription={subscription} profileKids={profileKids} />;
}

export function StoriesScreen({ onOpenStory }: { onOpenStory: (story: Story) => void }) {
  const player = useStoryPlayer();

  return (
    <section className="relative min-h-0 flex-1 overflow-hidden bg-white text-black">
      <div className="h-full overflow-y-auto pb-44 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="grid grid-cols-2 gap-2 px-2 pb-2 pt-5 sm:grid-cols-3 md:grid-cols-4 md:gap-3 md:px-3 lg:grid-cols-5 lg:gap-4 lg:px-4 xl:grid-cols-6 2xl:grid-cols-8">
          {demoStories.map((story) => {
            const isNowPlaying = player.story?.id === story.id;
            const fraction = isNowPlaying && story.duration > 0 ? Math.min(Math.max(player.progress / story.duration, 0), 1) : 0;
            return (
              <div
                key={story.id}
                role="button"
                tabIndex={0}
                onClick={() => { triggerHaptic(10); onOpenStory(story); }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  triggerHaptic(10);
                  onOpenStory(story);
                }}
                className="group relative aspect-[3/4] min-w-0 cursor-pointer overflow-hidden rounded-[18px] bg-[#202020] text-left text-white transition active:scale-[0.98]"
              >
                <StoryArtwork story={story} className="absolute inset-0" large />
                <span className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
                {isNowPlaying ? (
                  <button
                    type="button"
                    aria-label={player.playing ? "Pause" : "Play"}
                    onClick={(event) => {
                      event.stopPropagation();
                      triggerHaptic(10);
                      player.setPlaying(!player.playing);
                    }}
                    className="absolute right-2.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-white text-black transition active:scale-90"
                  >
                    {player.playing ? <Pause className="h-4 w-4" fill="currentColor" /> : <Play className="ml-0.5 h-4 w-4" fill="currentColor" />}
                  </button>
                ) : (
                  <span className="absolute right-2.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-white text-black">
                    <Play className="ml-0.5 h-4 w-4" fill="currentColor" />
                  </span>
                )}
                <span className="absolute inset-x-3 bottom-3 min-w-0">
                  <span className="block truncate text-sm font-semibold">{story.title}</span>
                  <span className="mt-1 flex items-center gap-1 text-xs text-white/75"><Clock3 className="h-3 w-3" />{Math.ceil(story.duration / 60)} min</span>
                </span>
                {isNowPlaying ? (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-white/25">
                    <span className="block h-full bg-white transition-[width] duration-1000 ease-linear" style={{ width: `${fraction * 100}%` }} />
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export type StoryDetailHandle = { minimize: (onDone?: () => void) => void };

export const StoryDetail = forwardRef<StoryDetailHandle, { story: Story; progress: number; playing: boolean; onProgressChange: (progress: number) => void; onPlayingChange: (playing: boolean) => void; onMinimize: () => void }>(function StoryDetail({ story, progress, playing, onProgressChange, onPlayingChange, onMinimize }, ref) {
  const [view, setView] = useState<"lyrics" | "carousel">("carousel");
  const [timedLyrics, setTimedLyrics] = useState<TimedLyricLine[] | null>(null);

  useEffect(() => {
    setView("carousel");
  }, [story]);

  useEffect(() => {
    setTimedLyrics(null);
    if (!story.lyricsSrc) return;
    const controller = new AbortController();
    fetch(story.lyricsSrc, { signal: controller.signal })
      .then((response) => response.json())
      .then((data: TimedLyricLine[]) => setTimedLyrics(data))
      .catch((error: unknown) => {
        if ((error as { name?: string }).name !== "AbortError") console.error("Failed to load lyrics", error);
      });
    return () => controller.abort();
  }, [story]);

  const handleMinimize = () => onMinimize();

  useImperativeHandle(ref, () => ({ minimize: (onDone) => (onDone ?? onMinimize)() }));

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const previousHtmlBackground = html.style.backgroundColor;
    const previousBodyBackground = body.style.backgroundColor;
    const previousBodyOverscroll = body.style.overscrollBehavior;

    html.style.backgroundColor = "#000000";
    body.style.backgroundColor = "#000000";
    body.style.overscrollBehavior = "none";

    return () => {
      html.style.backgroundColor = previousHtmlBackground;
      body.style.backgroundColor = previousBodyBackground;
      body.style.overscrollBehavior = previousBodyOverscroll;
    };
  }, []);

  const lines = timedLyrics ? timedLyrics.map((entry) => entry.text) : story.lines;
  const activeLine = timedLyrics
    ? Math.max(0, timedLyrics.findLastIndex((entry) => progress >= entry.time))
    : Math.min(Math.floor((progress / story.duration) * lines.length), lines.length - 1);
  const activeScene = Math.min(Math.floor((progress / story.duration) * story.scenes.length), story.scenes.length - 1);

  const handleLineTap = (index: number) => {
    if (index === activeLine) {
      onPlayingChange(!playing);
      return;
    }
    onProgressChange(timedLyrics ? timedLyrics[index].time : Math.floor((index / lines.length) * story.duration));
    onPlayingChange(true);
  };

  const actionButtonClass = "flex h-11 w-11 items-center justify-center rounded-xl bg-black/40 backdrop-blur-md transition active:scale-90";

  return (
    <div className="fixed inset-0 z-[2000] h-dvh w-full overflow-hidden bg-black text-white">
      <div className="relative mx-auto h-dvh w-full max-w-[430px] overflow-hidden bg-black">
      <StoryArtwork story={story} className={`absolute inset-0 transition-[filter] duration-500 ${view === "lyrics" ? "scale-110 blur-2xl" : ""}`} large scene={activeScene} />
      <div className="absolute inset-0 bg-black/45" aria-hidden="true" />
      <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/90 via-black/50 to-transparent" aria-hidden="true" />

      <div className="relative flex h-full flex-col">
        <div className="flex shrink-0 items-center justify-between px-4 pt-4">
          <button type="button" aria-label="Minimize" onClick={handleMinimize} className={actionButtonClass}><ChevronDown className="h-5 w-5" /></button>
          <button
            type="button"
            aria-label={view === "lyrics" ? "Switch to gallery view" : "Switch to lyrics view"}
            onClick={() => setView((current) => (current === "lyrics" ? "carousel" : "lyrics"))}
            className={actionButtonClass}
          >
            {view === "lyrics" ? <ImageIcon className="h-5 w-5" /> : <Quote className="h-5 w-5" />}
          </button>
        </div>

        {view === "lyrics" ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="space-y-5" aria-live="polite">
              {lines.map((line, index) => (
                <button
                  key={line}
                  type="button"
                  onClick={() => handleLineTap(index)}
                  aria-label={index === activeLine ? (playing ? "Pause" : "Play") : "Jump to this line"}
                  className={`block w-full text-left text-2xl font-bold leading-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)] transition-colors duration-500 ${index === activeLine ? "text-white" : "text-white/40"}`}
                >
                  {line}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="relative min-h-0 flex-1 overflow-hidden">
            {story.scenes.map((scene, index) => (
              <SceneMedia
                key={scene}
                story={story}
                index={index}
                className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${index === activeScene ? "opacity-100" : "opacity-0"}`}
              />
            ))}
          </div>
        )}
      </div>
      </div>
    </div>
  );
});

function StoryArtwork({ story, className, large = false, scene = 0 }: { story: Story; className?: string; large?: boolean; scene?: number }) {
  if (story.image) {
    return (
      <span className={className}>
        <span className="relative block h-full w-full overflow-hidden">
          <Image src={story.image} alt="" fill sizes={large ? "430px" : "32px"} className="object-cover" />
        </span>
      </span>
    );
  }

  const Icon = story.symbol === "moon" ? MoonStar : story.symbol === "shapes" ? Shapes : Compass;
  return (
    <span className={className}>
      <span className="relative block h-full w-full overflow-hidden" style={{ background: `linear-gradient(${135 + scene * 18}deg, ${story.palette[0]}, ${story.palette[1]})` }}>
        <span className="absolute -right-[12%] -top-[18%] h-[70%] w-[70%] rounded-full bg-white/10" />
        <span className="absolute -bottom-[22%] -left-[12%] h-[65%] w-[65%] rounded-full bg-black/15" />
        <span className="absolute inset-0 flex items-center justify-center" style={{ color: story.accent }}><Icon className={large ? "h-20 w-20" : "h-8 w-8"} strokeWidth={1.15} /></span>
        {large ? <span className="absolute left-[18%] top-[22%] h-2 w-2 rounded-full bg-white/60" /> : null}
        {large ? <span className="absolute right-[20%] top-[35%] h-1.5 w-1.5 rounded-full bg-white/45" /> : null}
      </span>
    </span>
  );
}

function SceneMedia({ story, index, className }: { story: Story; index: number; className: string }) {
  const media = story.sceneMedia?.[index];

  if (media?.type === "video") {
    return <video src={media.src} className={`${className} object-cover`} autoPlay muted loop playsInline preload="metadata" />;
  }

  if (media?.type === "image") {
    return (
      <span className={className}>
        <span className="relative block h-full w-full overflow-hidden">
          <Image src={media.src} alt="" fill sizes="430px" className="object-cover" />
        </span>
      </span>
    );
  }

  return <StoryArtwork story={story} className={className} large scene={index} />;
}

/** The mark subscribers carry beside their name and on their profile button. Yellow, so it shows on grey and on the brand purple alike. */
function ProBadge({ small = false, className = "" }: { small?: boolean; className?: string }) {
  return <span aria-hidden={small || undefined} className={`${className} shrink-0 rounded-md bg-[#ffd23f] font-bold uppercase leading-none tracking-wide text-black ${small ? "px-1 py-0.5 text-[10px] ring-2 ring-white" : "px-1.5 py-1 text-xs"}`}>Pro</span>;
}

// Search shown as an open field in the top bar. It is a link to the search page that looks like a text box:
// typing happens in the search popup it opens, where the results are.
function SearchField({ dark, onOpen, className = "" }: { dark: boolean; onOpen: () => void; className?: string }) {
  return (
    <Link prefetch={false} href={tabRoute("search")} role="search" aria-label="Search crafts" onNavigate={(event) => { event.preventDefault(); onOpen(); }} className={`${className} items-center gap-3 rounded-[18px] px-4 text-sm transition active:scale-[0.99] ${dark ? "bg-white/15 text-white hover:bg-white/20" : "bg-[#f2f2f2] text-black/60 hover:bg-[#e9e9e9]"}`}>
      <SearchIcon className={`h-5 w-5 shrink-0 ${dark ? "" : "text-black"}`} />
      <span className="min-w-0 flex-1 truncate">Search crafts, themes, ages…</span>
    </Link>
  );
}

export function TemplateTopBar({ activeCategory, onCategoryChange, dark = false, subscribed = false, categoriesOverride, categoryOptions, activeTab, onTabChange, alwaysShowNav = false, leading }: { activeCategory: string; onCategoryChange: (category: string) => void; dark?: boolean; subscribed?: boolean; categoriesOverride?: string[]; categoryOptions?: TemplateCategory[]; activeTab?: Tab; onTabChange?: (tab: Tab) => void; alwaysShowNav?: boolean; /** Replaces the logo on the left, e.g. with a back button and page title. */ leading?: ReactNode }) {
  // Pages with the bottom navigation (no back button, no nav in the bar): on phones and tablets the logo and Subscribe
  // live down there, so the bar has nothing to show and shrinks to a little room above the page.
  const bareOnPhones = !leading && !alwaysShowNav;
  const filterCategories = categoriesOverride ?? (categoryOptions ?? []).map((category) => category.name);
  const categoryIcons = new Map((categoryOptions ?? []).map((category) => [category.name, category.icon]));
  const router = useRouter();
  const pathname = usePathname();
  // Every page gets the same navigation: pages that pass no handler (contact, policies, stories…) navigate
  // directly, and the current section is worked out from the address when the page doesn't say.
  const changeTab = onTabChange ?? ((tab: Tab) => {
    startNavigationProgress(tabRoute(tab));
    router.push(tabRoute(tab));
  });
  const currentTab: Tab | undefined = activeTab ?? (
    pathname === "/" ? "templates"
      : pathname === "/search" ? "search"
        : pathname === "/browse" || pathname.startsWith("/categories/") ? "browse"
          : pathname === "/profile" || pathname === "/saved" || pathname.startsWith("/collections/") ? "profile"
            : undefined
  );
  const desktopNavItems: { tab: Tab; label: string; icon: (props: { className?: string }) => ReactNode }[] = [
    { tab: "search", label: "Search", icon: SearchIcon },
    { tab: "browse", label: "Categories", icon: CategoriesIcon },
    { tab: "profile", label: "Profile", icon: ProfileIcon },
  ];
  const [searchOpen, setSearchOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  // On every screen size the field opens the search popup over the page, so nobody is sent somewhere else to type.
  const openSearch = () => setSearchOpen(true);
  // ⌘K / Ctrl+K, or "/" when not typing in a field, opens the search popup from anywhere on the page.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = Boolean(target?.closest("input, textarea, select, [contenteditable='true']"));
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header className={`shrink-0 px-3 pb-3 pt-3 md:px-4 lg:px-5 ${bareOnPhones ? "max-[1032px]:pb-0" : ""} ${dark ? "bg-brand text-white" : "bg-white text-black"}`}>
      <div className="flex items-center gap-3">
        {/* The logo is for wide screens: on phones and tablets it is the home button of the bottom navigation. */}
        {leading ? <div className="flex min-w-0 items-center gap-3">{leading}</div> : <div className="hidden shrink-0 items-center gap-2 min-[1033px]:flex">
          <Link prefetch={false}
            href="/"
            aria-label="Go to home"
            onClick={(event) => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              changeTab("templates");
            }}
            className="transition active:scale-95"
          >
            <Image src="/lovely-logo.png" alt="Lovely" width={400} height={126} sizes="102px" loading="eager" className="h-8 w-auto" />
          </Link>
        </div>}
        {/* Wide screens: search is always open in the bar, as wide as the bar allows. */}
        {currentTab === "search" ? null : <SearchField dark={dark} onOpen={openSearch} className="hidden h-14 min-w-0 flex-1 min-[1033px]:flex" />}
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <nav aria-label="Main" className={`shrink-0 items-center gap-1 sm:gap-2 ${alwaysShowNav ? "flex" : "hidden min-[1033px]:flex"}`}>
              {desktopNavItems.filter(({ tab }) => tab !== "profile").map(({ tab, label, icon: Icon }) => (
                <Link prefetch={false}
                  key={tab}
                  href={tabRoute(tab)}
                  aria-label={label}
                  aria-current={currentTab === tab ? "page" : undefined}
                  // A real link (open in new tab, long-press, prefetch). Normal clicks go through the app's tab switch,
                  // except Search and Categories on desktop, which open popups instead of leaving the page.
                  onNavigate={(event) => { event.preventDefault(); if (tab === "search") setSearchOpen(true); else if (tab === "browse" && usesPopups()) setCategoriesOpen(true); else changeTab(tab); }}
                  className={`${tab === "search" && currentTab !== "search" ? "hidden" : "flex"} h-14 w-14 items-center justify-center rounded-[18px] transition active:scale-95 ${currentTab === tab ? "bg-brand text-white" : "bg-[#f2f2f2] text-black hover:bg-[#e9e9e9]"}`}
                >
                  <Icon className="h-5 w-5" />
                </Link>
              ))}
          </nav>
          {/* Subscribe is in the bottom navigation on phones and tablets. Inner pages have no bottom navigation, so there it stays in the bar. */}
          {subscribed ? null : <PlanButton dark={dark} className={bareOnPhones ? "hidden min-[1033px]:flex" : "flex"} />}
          <div className={`shrink-0 items-center gap-2 ${alwaysShowNav ? "flex" : "hidden min-[1033px]:flex"}`}>
              {desktopNavItems.filter(({ tab }) => tab === "profile").map(({ tab, label, icon: Icon }) => (
                <Link prefetch={false}
                  key={tab}
                  href={tabRoute(tab)}
                  aria-label={subscribed ? `${label}, Pro member` : label}
                  aria-current={currentTab === tab ? "page" : undefined}
                  // A real link (open in new tab, long-press, prefetch); normal clicks go through the app's tab switch.
                  onNavigate={(event) => { event.preventDefault(); changeTab(tab); }}
                  className={`relative flex h-14 w-14 items-center justify-center rounded-[18px] transition active:scale-95 ${currentTab === tab ? "bg-brand text-white" : "bg-[#f2f2f2] text-black hover:bg-[#e9e9e9]"}`}
                >
                  <Icon className="h-5 w-5" />
                  {/* Subscribers carry a small Pro tag on their profile button. */}
                  {subscribed ? <ProBadge small className="absolute -right-1 -top-1" /> : null}
                </Link>
              ))}
          </div>
        </div>
      </div>
      {/* Phones and tablets: the same field on its own row, full width, on every page. */}
      {categoryOptions?.length ? (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5 md:gap-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8">
          {categoryOptions.map((category) => (
            <button
              key={category.id}
              type="button"
              aria-pressed={activeCategory === category.name}
              onClick={() => onCategoryChange(category.name)}
              className={`flex min-w-0 items-center gap-2 rounded-2xl p-2.5 text-left transition active:scale-[0.98] ${activeCategory === category.name ? "bg-brand text-white" : "bg-[#f2f2f2] text-black"}`}
            >
              <span className="flex h-9 w-7 shrink-0 items-center justify-center">
                <CategoryIcon name={category.name} icon={category.icon} />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{category.name}</span>
              <ChevronRight className={`h-4 w-4 shrink-0 ${activeCategory === category.name ? "text-white/55" : "text-black/30"}`} strokeWidth={2} />
            </button>
          ))}
        </div>
      ) : filterCategories.length ? (
        <div className="mt-5 flex flex-wrap gap-2">
          {filterCategories.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => onCategoryChange(category)}
              className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-[14px] px-4 py-[9px] text-[15px] font-medium backdrop-blur-xl transition active:scale-95 ${activeCategory === category ? (dark ? "bg-white/90 text-black" : "bg-black/85 text-white") : (dark ? "bg-white/20 text-white hover:bg-white/25" : "bg-black/[0.07] text-black/60 hover:bg-black/11")}`}
            >
              {category !== "All" ? <CategoryIcon name={category} icon={categoryIcons.get(category)} /> : null}
              {category}
            </button>
          ))}
        </div>
      ) : null}
      <LazyCategoriesDialog open={categoriesOpen} onOpenChange={setCategoriesOpen} />
      <LazySearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}

export function CategoryDetailScreen({ category, types: typeOptions, initialCategory, initialPage, subscribed = false, kids = [] }: { /** The signed-in person's children, for the "crafts for this child" filter chips. */ kids?: ProfileKidSummary[]; category: TemplateCategory; /** Subcategories that have templates. */ types: TemplateCategory[]; /** Slug the server-rendered first page belongs to. */ initialCategory: string; initialPage: TemplatePage | null; subscribed?: boolean }) {
  const router = useRouter();
  // Read from the address (/categories/diy/paper), so the filter also follows links to another type of this same category.
  const pathname = usePathname();
  const activeSubcategory = typeOptions.find((subcategory) => categoryPath(category.slug, subcategory.slug) === pathname)?.slug;
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  // Same filters as the home page. The type is kept in the address instead of here (see chooseType).
  const [otherFilters, setOtherFilters] = useState<HomeFilters>(EMPTY_HOME_FILTERS);
  const typeId = typeOptions.find((subcategory) => subcategory.slug === activeSubcategory)?.id ?? null;
  const filters: HomeFilters = { ...otherFilters, category: typeId };
  const filtersActive = Object.entries(filters).some(([key, value]) => value !== EMPTY_HOME_FILTERS[key as keyof HomeFilters]);
  const typeGroups: CategoryFilterGroup[] = typeOptions.map((subcategory) => ({ id: subcategory.id, name: subcategory.name, count: subcategory.templateCount ?? 0, children: [] }));
  const { templates, total, paging } = useTemplateFeed(homeQuery(otherFilters, activeSubcategory ?? category.slug), homeQuery(EMPTY_HOME_FILTERS, initialCategory), initialPage);
  const hasTemplates = Boolean(category.templateCount);
  const interactions = useTemplateInteractions();
  // The chosen type has its own heading and subtext; otherwise the category's are shown.
  const shownCategory = typeOptions.find((subcategory) => subcategory.slug === activeSubcategory) ?? category;
  const { heading, subtext } = categoryCopy(shownCategory);

  // The chosen type lives in the address (/categories/diy/paper), so refresh, back/forward and shared links keep it.
  // replaceState updates the address without reloading the page from the server. It must get null: Next.js
  // ignores calls that pass its own history.state, and usePathname would then keep the old value.
  const chooseType = (slug: string | undefined) => {
    window.history.replaceState(null, "", categoryPath(category.slug, slug));
  };
  const changeFilters = ({ category: nextTypeId, ...rest }: HomeFilters) => {
    setOtherFilters({ ...rest, category: null });
    if (nextTypeId !== typeId) chooseType(typeOptions.find((subcategory) => subcategory.id === nextTypeId)?.slug);
  };
  const navigate = (href: string) => {
    startNavigationProgress(href);
    router.push(href);
  };

  const intro = (
    <div className="max-w-3xl">
      <nav aria-label="Breadcrumb" className="mb-2 hidden text-xs min-[1033px]:block text-black/55">
        <ol className="flex items-center gap-1.5">
          <li><Link prefetch={false} href="/" onClick={() => startNavigationProgress("/")} className="transition hover:text-black">Home</Link></li>
          <li aria-hidden="true" className="text-black/20">/</li>
          {activeSubcategory ? (
            <>
              {/* Going up a level only clears the type, so it happens in place like the filter. */}
              <li><Link prefetch={false} href={categoryPath(category.slug)} onNavigate={(event) => { event.preventDefault(); chooseType(undefined); }} className="transition hover:text-black">{category.name}</Link></li>
              <li aria-hidden="true" className="text-black/20">/</li>
            </>
          ) : null}
          <li aria-current="page" className="min-w-0 truncate text-black/60">{shownCategory.name}</li>
        </ol>
      </nav>
      <h1 className="text-balance text-2xl font-semibold tracking-tight md:text-3xl">
        {heading} <span className="whitespace-nowrap text-base font-normal tabular-nums tracking-normal text-black/55 md:text-lg">{total ?? ""}<span className="sr-only"> {total === 1 ? "item" : "items"}</span></span>
      </h1>
      {subtext ? <p className="mt-2 text-pretty text-sm leading-6 text-black/55 md:text-base">{subtext}</p> : null}
    </div>
  );

  return (
    <main className="h-dvh w-full overflow-hidden bg-white text-black">
      <div className="flex h-full w-full flex-col bg-white">
        {/* The tab pages' top navbar, with the back button where the logo usually sits. */}
        <div className="shrink-0 pt-[env(safe-area-inset-top)]">
          <TemplateTopBar
            subscribed={subscribed}
            activeCategory=""
            onCategoryChange={() => undefined}
            categoriesOverride={[]}
            activeTab="browse"
            onTabChange={(tab) => navigate(tabRoute(tab))}
            leading={(
              <>
                <BackButton onClick={() => navigate(usesPopups() ? "/" : "/browse")} />
              </>
            )}
          />
        </div>

        {/* One feed for every state, so an open filter menu survives a choice that leaves no results. */}
        <div className="min-h-0 flex-1">
          <TemplateFeed
            header={intro}
            // No padding above: a sticky row stops below it, which would let cards show through under the top bar.
            topPadding="pt-0"
            stickyHeader={hasTemplates ? <HomeFilterBar filters={filters} onChange={changeFilters} categoryGroups={typeGroups} categoryLabel="Type" active={filtersActive} kids={kids} /> : undefined}
            templates={templates}
            paging={paging}
            inserts={subscribed || filtersActive ? undefined : PLAN_INSERT}
            scrollResetKey={JSON.stringify(filters)}
            onOpenDetail={(template) => navigate(`/t/${template.slug}`)}
            subscribed={subscribed}
            interactions={interactions}
            empty={hasTemplates ? <EmptyFilterResults onClear={() => changeFilters(EMPTY_HOME_FILTERS)} /> : (
              <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
                <p className="text-sm font-semibold">No templates here yet</p>
                <p className="mt-1 text-sm text-black/55">Check back soon, or explore another category.</p>
                <button type="button" onClick={() => (usesPopups() ? setCategoriesOpen(true) : navigate("/browse"))} className="mt-5 h-11 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition active:scale-95">Browse categories</button>
              </div>
            )}
          />
        </div>
        <BottomNav subscribed={subscribed} active="browse" onChange={(tab) => navigate(tabRoute(tab))} />
        <LazyCategoriesDialog open={categoriesOpen} onOpenChange={setCategoriesOpen} />
      </div>
    </main>
  );
}

// The typed text is kept here so typing is never held up; the address (?q=…) follows after a short pause.
function MobileSearchField({ query, onCancel }: { query: string; onCancel: () => void }) {
  const [text, setText] = useState(query);
  const [written, setWritten] = useState(query);
  const [seen, setSeen] = useState(query);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The address changed some other way (back, forward, a link): show that term.
  if (query !== seen) {
    setSeen(query);
    if (query !== written) {
      setWritten(query);
      setText(query);
    }
  }
  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const change = (value: string, delay: number) => {
    setText(value);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const term = value.trim();
      setWritten(term);
      const url = new URL(window.location.href);
      if (term) url.searchParams.set("q", term);
      else url.searchParams.delete("q");
      window.history.replaceState(null, "", url);
    }, delay);
  };

  return (
    <>
    <div className="flex h-14 w-full min-w-0 items-center gap-1 rounded-2xl bg-[#f2f2f2] pl-4 pr-2 ring-black/10 focus-within:ring-2">
      <Search aria-hidden="true" className="h-4.5 w-4.5 shrink-0 text-black/55" />
      <input
        autoFocus={!query}
        type="search"
        enterKeyHint="search"
        maxLength={80}
        value={text}
        onChange={(event) => change(event.target.value, 250)}
        onKeyDown={(event) => { if (event.key === "Enter") { rememberSearch(text); change(text, 0); event.currentTarget.blur(); } }}
        placeholder="Search templates"
        aria-label="Search templates"
        className="ml-1 h-full min-w-0 flex-1 bg-transparent text-base text-black outline-none placeholder:text-black/55 [&::-webkit-search-cancel-button]:hidden"
      />
      <button type="button" aria-label={text ? "Clear search" : "Cancel search"} onClick={() => (text ? change("", 0) : onCancel())} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-black/55 transition active:scale-90">
        <X className="h-5 w-5" />
      </button>
    </div>
    {/* Before typing: the same recent searches as the desktop popup. */}
    {text.trim() ? null : <div className="empty:hidden mt-3"><RecentSearches onPick={(term) => { rememberSearch(term); change(term, 0); }} /></div>}
    </>
  );
}

function SearchScreen({ initialPage, onOpenDetail, subscribed, activeTab, onTabChange, interactions }: { initialPage: TemplatePage | null; onOpenDetail: (template: Template) => void; subscribed: boolean; isAdmin?: boolean; activeTab?: Tab; onTabChange?: (tab: Tab) => void; interactions: TemplateInteractions }) {
  const router = useRouter();
  // The term comes from the address; the search popup is where it is typed.
  const query = (useSearchParams().get("q") ?? "").slice(0, 80);
  const [searchOpen, setSearchOpen] = useState(false);
  const [serverSearch, setServerSearch] = useState<{ query: string; templates: Template[]; failed?: boolean } | null>(null);

  useEffect(() => {
    const search = query.trim();
    if (!search) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchTemplates(search, 48, controller.signal)
        .then((items) => setServerSearch({ query: search.toLowerCase(), templates: items.map(mapPublishedTemplate) }))
        .catch((error: unknown) => {
          if ((error as { name?: string }).name !== "AbortError") setServerSearch({ query: search.toLowerCase(), templates: [], failed: true });
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // Counted once someone settles on a term, not on every keystroke.
  useEffect(() => {
    const term = query.trim().toLowerCase();
    if (!term || serverSearch?.query !== term || serverSearch.failed) return;
    const timer = window.setTimeout(() => void trackSearch(term, serverSearch.templates.length > 0), 1500);
    return () => window.clearTimeout(timer);
  }, [query, serverSearch]);

  const { templates: recentTemplates } = useTemplateFeed("", "", initialPage);
  // Results belong to the term they were fetched for; until they arrive the feed shows placeholders.
  const results = serverSearch?.query === query.trim().toLowerCase() ? serverSearch : null;

  return (
    <section className="m-0 flex min-h-0 flex-1 flex-col bg-white p-0">
      {/* Desktop: the shared top bar, whose Search button opens the popup prefilled with this page's term. */}
      <div className="hidden shrink-0 min-[1033px]:block">
        <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} activeTab={activeTab} onTabChange={onTabChange} />
      </div>
      {/* Phones and tablets: this page is where you type. */}
      <div className="shrink-0 px-3 pb-4 pt-[calc(12px+env(safe-area-inset-top))] md:px-4 min-[1033px]:hidden">
        <MobileSearchField query={query} onCancel={() => (onTabChange ? onTabChange("templates") : router.push("/"))} />
      </div>
      <div className="hidden shrink-0 items-center gap-2 px-3 pb-3 min-[1033px]:flex md:px-4 lg:px-5">
        {/* Same clear button as the home filters: first in the row. */}
        {query ? (
          <button type="button" aria-label="Clear search" onClick={() => router.push("/search")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f2f2f2] text-black transition active:scale-95 hover:bg-[#e9e9e9] min-[1033px]:h-14 min-[1033px]:w-14 min-[1033px]:rounded-2xl">
            <X className="h-5 w-5" strokeWidth={2.25} />
          </button>
        ) : null}
        <button type="button" aria-label={query ? `Change search: ${query}` : "Search templates"} onClick={() => setSearchOpen(true)} className="min-w-0 truncate text-left text-lg font-semibold tracking-tight">
          {query ? <>Results for &ldquo;{query}&rdquo;</> : "Search templates"}
        </button>
      </div>
      <LazySearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      {SEARCH_ALERTS_ENABLED && query.trim().length >= 3 && serverSearch?.query === query.trim().toLowerCase() ? <div className="shrink-0 px-3 pb-3 md:px-4 lg:px-5"><SearchAlerts term={query.trim()} /></div> : null}
      <TemplateFeed templates={query.trim() ? results?.templates ?? [] : recentTemplates} paging={query.trim() ? { loading: !results, hasMore: false, failed: false } : undefined} scrollResetKey={query} onOpenDetail={(template) => { rememberSearch(query); onOpenDetail(template); }} inserts={subscribed ? undefined : PLAN_INSERT} subscribed={subscribed} interactions={interactions} topPadding="pt-0" horizontalPadding="px-3 md:px-4 lg:px-5" />
    </section>
  );
}

function TrialOfferCard() {
  const router = useRouter();
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState("");

  const claim = async () => {
    setClaiming(true);
    setError("");
    try {
      const response = await fetch("/api/trial/claim", { method: "POST" });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(result.error || "Could not start your free month.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not start your free month.");
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="rounded-[22px] bg-[#f2eee8] p-5">
      <p className="text-base font-semibold leading-tight">Your first month is free</p>
      <p className="mt-2 text-sm leading-5 text-black/65">You&apos;ve downloaded 50 free templates. Try everything for 30 days, no card needed.</p>
      <ul className="mt-3 space-y-1.5 text-xs text-black/70">
        <li>Unlimited downloads</li>
        <li>Print-ready files</li>
        <li>New templates each month</li>
      </ul>
      <button type="button" disabled={claiming} onClick={claim} className="mt-4 h-11 w-full rounded-xl bg-brand text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60">{claiming ? "Starting…" : "Start free month"}</button>
      {error ? <p role="alert" className="mt-2 text-xs text-red-600">{error}</p> : null}
    </div>
  );
}

// Feed column counts, matching the Tailwind breakpoints the feed has always used (widest first).
const FEED_COLUMN_BREAKPOINTS: Array<[query: string, columns: number]> = [
  ["(min-width: 1536px)", 8],
  ["(min-width: 1280px)", 6],
  ["(min-width: 1033px)", 5],
  ["(min-width: 1024px)", 4],
  ["(min-width: 640px)", 3],
];

// Desktop opens Search and Categories as popups. Below this width (where the bottom bar shows) they are pages.
function usesPopups() {
  return window.matchMedia("(min-width: 1033px)").matches;
}

function feedColumnCount() {
  return FEED_COLUMN_BREAKPOINTS.find(([query]) => window.matchMedia(query).matches)?.[1] ?? 2;
}

// The quiet line under a craft's download buttons that leads to the plans. Shown to everyone who isn't subscribed.
function DetailPlanStrip({ isFree, className = "" }: { isFree: boolean; className?: string }) {
  return (
    <Link prefetch={false} href="/subscription" onClick={() => startNavigationProgress("/subscription")} className={`${className} flex items-center gap-2 rounded-xl bg-brand/10 px-3 py-2.5 text-xs font-medium text-black transition hover:bg-brand/15 active:scale-[0.99]`}>
      <CrownIcon className="h-4 w-4 shrink-0 text-brand" />
      <span className="min-w-0 flex-1">{isFree ? "Go unlimited: every craft, no daily limit" : "This craft is for subscribers. Unlock every craft"}</span>
      <span className="shrink-0 font-semibold text-brand">See plans</span>
    </Link>
  );
}

// The subscription tile for feeds outside the home page, a little way down so crafts come first.
const PLAN_INSERT = [{ at: 6, node: <PlanCard /> }];

/** For screens that build their own grid (tags, liked, a collection): the same tile, slipped in after the first few crafts. */
export function withPlanTile(items: Array<{ key: string; node: ReactNode }>, subscribed: boolean) {
  if (subscribed || items.length < 4) return items;
  const at = Math.min(PLAN_INSERT[0].at, items.length);
  return [...items.slice(0, at), { key: "plan-tile", node: PLAN_INSERT[0].node }, ...items.slice(at)];
}

// Cards before this one can be on screen when the page opens (also on wide screens with many columns).
const INSTALL_TILE_FIRST_INDEX = 12;

function subscribeToFeedColumns(onChange: () => void) {
  const lists = FEED_COLUMN_BREAKPOINTS.map(([query]) => window.matchMedia(query));
  lists.forEach((list) => list.addEventListener("change", onChange));
  return () => lists.forEach((list) => list.removeEventListener("change", onChange));
}

// Cards are dealt into fixed columns in order (1st → column 1, 2nd → column 2, …), so grids read left to
// right and a card that changes height (an image finishing loading) never pushes others into another
// column, unlike CSS columns, which rebalance on every height change. Used by every template card grid.
export function MasonryColumns({ items, className = "" }: { items: Array<{ key: string; node: ReactNode }>; className?: string }) {
  // A phone always has two columns, so the server deals them out too and the first paint is the final layout.
  const phone = usePhoneHint();
  const columnCount = useSyncExternalStore(subscribeToFeedColumns, feedColumnCount, () => (phone ? 2 : 0));
  if (!columnCount) {
    // Server render and first paint on tablets and computers, before the column count is known: the same items in CSS columns.
    return (
      <div className={`columns-2 gap-5 sm:columns-3 md:gap-6 lg:columns-4 min-[1033px]:columns-5 xl:columns-6 2xl:columns-8 ${className}`}>
        {items.map((item) => <div key={item.key} className="mb-5 break-inside-avoid empty:hidden md:mb-6">{item.node}</div>)}
      </div>
    );
  }
  const columns: Array<typeof items> = Array.from({ length: columnCount }, () => []);
  items.forEach((item, index) => columns[index % columnCount].push(item));
  return (
    <div className={`flex items-start gap-5 md:gap-6 ${className}`}>
      {columns.map((column, columnIndex) => (
        <div key={columnIndex} className="flex min-w-0 flex-1 flex-col gap-5 md:gap-6">
          {/* empty:hidden drops tiles that render nothing (e.g. the install tile), so they leave no gap. */}
          {column.map((item, row) => <div key={item.key} className={row < 3 ? "empty:hidden" : "empty:hidden [contain-intrinsic-size:auto_320px] [content-visibility:auto]"}>{item.node}</div>)}
        </div>
      ))}
    </div>
  );
}

const FEED_PLACEHOLDERS = Array.from({ length: 12 }, (_, index) => ({ key: `placeholder-${index}`, node: <div aria-hidden="true" className="aspect-[9/16] w-full animate-pulse rounded-[22px] bg-[#f2f2f2]" /> }));

type FeedPaging = { loading: boolean; hasMore: boolean; failed: boolean; onRetry?: () => void; onEndReached?: () => void };

function TemplateFeed(props: {
  dark?: boolean;
  /** Full-width content above the cards that scrolls with them. */
  header?: ReactNode;
  /** Sits under the header, then sticks to the top while scrolling. Brings its own side padding. */
  stickyHeader?: ReactNode;
  leading?: ReactNode;
  inserts?: Array<{ at: number | null; node: ReactNode }>;
  templates: Template[];
  onOpenDetail: (template: Template) => void;
  subscribed: boolean;
  interactions: TemplateInteractions;
  topPadding?: string;
  horizontalPadding?: string;
  // Changing this scrolls the feed back to the top, e.g. when filters change.
  scrollResetKey?: string;
  empty?: ReactNode;
  /** For lists loaded a page at a time. */
  paging?: FeedPaging;
}) {
  const { templates, leading = null, dark = false, topPadding = "pt-3", horizontalPadding = "px-3 md:px-4 lg:px-5", scrollResetKey } = props;
  const scrollRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [scrollResetKey]);

  const { loading = false, hasMore = false, failed = false, onRetry, onEndReached } = props.paging ?? {};
  // Loads the next page a little before the end is reached. Re-observing after each page also covers the case
  // where the new cards don't fill the screen.
  const endRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const target = endRef.current;
    if (!target || !hasMore || failed || !onEndReached) return;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) onEndReached(); }, { root: scrollRef.current, rootMargin: "600px 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMore, failed, onEndReached, templates.length]);

  const items: Array<{ key: string; node: ReactNode }> = [];
  if (leading) items.push({ key: "leading", node: leading });
  templates.forEach((template, index) => {
    (props.inserts ?? []).filter((item) => item.at === index).forEach((item, slot) => items.push({ key: `insert-${index}-${slot}`, node: item.node }));
    items.push({
      key: template.id,
      node: (
        <TemplateCard
          template={template}
          eager={index < 4}
          lead={index < 2}
          onOpenDetail={() => props.onOpenDetail(template)}
          interactions={props.interactions}
          subscribed={props.subscribed}
        />
      ),
    });
  });

  return (
    <div ref={scrollRef} className={`relative m-0 h-full overscroll-y-contain ${horizontalPadding} pb-24 ${topPadding} overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${dark ? "bg-black" : "bg-white"}`}>
      {props.header ? <div className="mb-5 pt-2">{props.header}</div> : null}
      {props.stickyHeader ? <div className="sticky top-0 z-30 -mx-3 mb-4 bg-white md:-mx-4 md:mb-5 lg:-mx-5">{props.stickyHeader}</div> : null}
      <MasonryColumns items={loading && !failed ? FEED_PLACEHOLDERS : items} />
      {failed ? (
        <div className="flex min-h-32 flex-col items-center justify-center gap-3 px-8 text-center text-sm text-black/60">
          <p>Templates didn&apos;t load.</p>
          <button type="button" onClick={onRetry} className="h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition active:scale-95">Try again</button>
        </div>
      ) : !loading && templates.length === 0 ? (props.empty ?? <div className="flex min-h-48 items-center justify-center px-8 text-center text-sm text-black/55">No templates match your search.</div>) : null}
      <div ref={endRef} aria-hidden="true" className={hasMore && !failed ? "flex h-16 items-center justify-center text-black/30" : ""}>{hasMore && !failed ? <LoaderCircle className="h-5 w-5 animate-spin" /> : null}</div>
    </div>
  );
}

/** Up to three photos stacked like cards, with how many more there are. Fills a relative parent 4px larger than `size`. */
function PhotoStack({ photos, size }: { photos: string[]; size: number }) {
  const shown = photos.slice(0, 3);
  return (
    <>
      {shown.map((src, depth) => ({ src, depth })).reverse().map(({ src, depth }) => (
        <span key={`${src}-${depth}`} className="absolute bottom-0 right-0 overflow-hidden rounded-xl" style={{ width: size, height: size, transform: `translate(${-depth * 2}px, ${-depth * 2}px)` }}>
          <Image src={src} alt="" fill sizes={`${size}px`} className="object-cover" />
        </span>
      ))}
      {photos.length > 1 ? <span className="absolute bottom-0 right-0 flex items-center justify-center rounded-xl bg-black/35 text-sm font-semibold text-white" style={{ width: size, height: size }}>+{photos.length - 1}</span> : null}
    </>
  );
}

export function TemplateCard({
  template,
  onOpenDetail,
  interactions,
  subscribed = false,
  statusIcon,
  eager = false,
  lead = false,
}: {
  template: Template;
  onOpenDetail?: () => void;
  interactions: TemplateInteractions;
  subscribed?: boolean;
  statusIcon?: "like" | "save";
  /** Among the first cards of a list: on screen straight away, so its picture isn't lazy-loaded. */
  eager?: boolean;
  /** One of the very first cards, usually the largest thing on screen: its picture is fetched before anything else. */
  lead?: boolean;
}) {
  const detailHref = `/t/${template.slug}`;
  const openDetail = onOpenDetail ? () => {
    startNavigationProgress(detailHref);
    triggerHaptic(8);
    onOpenDetail();
  } : undefined;
  // Set when the person shows intent to open this card (hover or touch), to start a full preload.
  const [wantsDetail, setWantsDetail] = useState(false);
  // A mouse has to rest on the card for a moment before its page is preloaded: sweeping the pointer across the
  // grid would otherwise render a page on the server for every card it crossed.
  const hoverIntent = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(hoverIntent.current), []);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelAnchorRef = useRef<HTMLButtonElement | null>(null);
  const sheetMode = useSheetMode();
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState<"save" | "share" | null>(null);
  const [cardFeedback, setCardFeedback] = useState<{ action: "like" | "save"; active: boolean; nonce: number } | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [hovered, setHovered] = useState(false);
  const hasVideo = Boolean(template.videoSrc) || Boolean(template.videoEmbedUrl);
  const liked = interactions.liked.has(template.id);
  const saved = interactions.saved.has(template.id);
  // Free accounts download only the crafts marked free, a few a day. Paid crafts, and free ones once the day's
  // are used, lead to the plans instead.
  const quota = useDownloadQuota(!subscribed);
  const alreadyDownloaded = useHasDownloaded(template.id);
  // A free craft they already have can always be got again.
  const canDownload = subscribed || (template.isFree && (quota?.left !== 0 || alreadyDownloaded));

  useEffect(() => () => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
  }, []);

  const runPrint = () => { void printTemplate(template).finally(() => setPrinting(false)); };

  const showFeedback = (action: "like" | "save", active: boolean) => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    setCardFeedback({ action, active, nonce: Date.now() });
    feedbackTimerRef.current = setTimeout(() => setCardFeedback(null), 900);
  };

  const handleLike = () => {
    triggerHaptic(10);
    showFeedback("like", !liked);
    void interactions.toggleLike(template.id);
  };

  const handleDownload = () => {
    if (!canDownload) {
      openDownloadLimit(template.isFree ? "limit" : "paid");
      return;
    }
    if (downloading) return;
    setDownloading(true);
    void downloadTemplate(template).then((started) => { if (started === true) announceDownload(template, subscribed); }).finally(() => setDownloading(false));
  };

  const handlePrint = () => {
    if (!canDownload) {
      openDownloadLimit(template.isFree ? "limit" : "paid");
      return;
    }
    if (printing) return;
    setPrinting(true);
    runPrint();
  };

  const quickActions = (
    <>
          <button type="button" aria-label="Download" onClick={() => { handleDownload(); setMenuOpen(false); }} className="flex h-11 w-11 items-center justify-center rounded-xl text-white transition active:scale-90 hover:bg-white/15">{downloading ? <LoaderCircle className="h-5.5 w-5.5 animate-spin" /> : <Download className="h-5.5 w-5.5" />}</button>
          {template.canPrint ? <button type="button" aria-label="Print" onClick={() => { handlePrint(); setMenuOpen(false); }} className="flex h-11 w-11 items-center justify-center rounded-xl text-white transition active:scale-90 hover:bg-white/15">{printing ? <LoaderCircle className="h-5.5 w-5.5 animate-spin" /> : <Printer className="h-5.5 w-5.5" />}</button> : null}
          <button type="button" aria-label={liked ? "Unlike" : "Like"} onClick={() => { handleLike(); setMenuOpen(false); }} className={`flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-90 hover:bg-white/15 ${liked ? "text-red-500" : "text-white"}`}><Heart className="h-5.5 w-5.5" fill={liked ? "currentColor" : "none"} /></button>
          <button type="button" aria-label="Share" onClick={(event) => { panelAnchorRef.current = event.currentTarget.closest(".template-card-desktop-actions") ? event.currentTarget : triggerRef.current; setMenuOpen(false); setPanel("share"); }} className="flex h-11 w-11 items-center justify-center rounded-xl text-white transition active:scale-90 hover:bg-white/15"><Share2 className="h-5.5 w-5.5" /></button>
          <button type="button" aria-label="Save" onClick={(event) => { panelAnchorRef.current = event.currentTarget.closest(".template-card-desktop-actions") ? event.currentTarget : triggerRef.current; setMenuOpen(false); setPanel("save"); }} className="flex h-11 w-11 items-center justify-center rounded-xl text-white transition active:scale-90 hover:bg-white/15"><Bookmark className="h-5.5 w-5.5" fill={saved ? "currentColor" : "none"} /></button>
    </>
  );

  // One photo adds nothing to the card, so the gallery needs at least two.
  const galleryButton = template.galleryImages.length > 1 ? (
    <button type="button" aria-label={`View gallery of ${template.name}, ${template.galleryImages.length} photos`} title="View gallery" onClick={() => setGalleryOpen(true)} className="relative block h-11 w-11 touch-manipulation rounded-xl transition active:scale-95">
      <PhotoStack photos={template.galleryImages} size={40} />
    </button>
  ) : null;

  return (
    <article
      className={`template-card relative m-0 w-full cursor-pointer touch-manipulation overflow-hidden rounded-[22px] bg-[#f2eee8] p-0 ${hasVideo ? "aspect-[9/16]" : "ring-1 ring-black/10"}`}
      onContextMenu={(event) => event.preventDefault()}
      onClick={openDetail}
      onPointerDown={() => setWantsDetail(true)}
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse") { setWantsDetail(true); return; }
        setHovered(true);
        window.clearTimeout(hoverIntent.current);
        hoverIntent.current = window.setTimeout(() => setWantsDetail(true), 150);
      }}
      onPointerLeave={() => { window.clearTimeout(hoverIntent.current); setHovered(false); }}
    >
      <ReelMedia template={template} eager={eager} lead={lead} hovered={hovered} />
      {/* Free crafts say so to people without a plan, so nobody finds out by tapping Download. */}
      {template.badge || (template.isFree && !subscribed) ? (
        <span className={`pointer-events-none absolute z-10 flex flex-wrap gap-1 pr-2 left-2 top-2 ${hasVideo ? "[@media(hover:hover)]:left-11 [@media(hover:hover)]:top-3" : ""}`}>
          {template.isFree && !subscribed ? <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white shadow-sm">Free</span> : null}
          {template.badge ? <span className="rounded-full bg-white/90 px-2 py-0.5 text-xs font-medium text-black/75 shadow-sm">{template.badge}</span> : null}
        </span>
      ) : null}
      {onOpenDetail ? (
        <Link
          href={detailHref}
          // Fully preload the template page once the pointer lands on the card (or a finger touches it),
          // so it's usually ready by the time the click/tap completes. Not for every card in view: that
          // would render dozens of pages on the server.
          prefetch={wantsDetail}
          aria-label={`View ${template.name}`}
          className="absolute inset-0 z-[1] rounded-[22px] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand"
          onClick={(event) => event.stopPropagation()}
          onNavigate={(event) => { event.preventDefault(); openDetail?.(); }}
        />
      ) : null}
      {statusIcon ? (
        <span aria-hidden="true" className="pointer-events-none absolute right-2.5 top-2.5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md">
          {statusIcon === "like" ? <Heart className="h-4 w-4" fill="currentColor" /> : <Bookmark className="h-4 w-4" fill="currentColor" />}
        </span>
      ) : null}
      {cardFeedback ? (
        <span key={cardFeedback.nonce} aria-live="polite" aria-label={cardFeedback.active ? (cardFeedback.action === "like" ? "Liked" : "Saved") : (cardFeedback.action === "like" ? "Like removed" : "Removed from saved")} className="card-action-feedback pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <span className="flex items-center justify-center text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.7)]">
            {cardFeedback.action === "like" ? <Heart className="h-8 w-8" fill={cardFeedback.active ? "currentColor" : "none"} strokeWidth={2.2} /> : <Bookmark className="h-8 w-8" fill={cardFeedback.active ? "currentColor" : "none"} strokeWidth={2.2} />}
          </span>
        </span>
      ) : null}
      {downloading ? (
        <span aria-live="polite" aria-label="Downloading template" className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/45 backdrop-blur-[2px]">
          <LoaderCircle className="h-8 w-8 animate-spin text-white" strokeWidth={2.2} />
          <span className="text-[11px] font-semibold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]">Downloading…</span>
        </span>
      ) : null}

      {/* Stops here so using the gallery never opens the template underneath (portal events bubble too). */}
      {galleryOpen ? <span className="contents" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}>{createPortal(<TemplateGallery template={template} onClose={() => setGalleryOpen(false)} />, document.body)}</span> : null}

      <div
        className="template-card-desktop-actions absolute top-2 right-2 z-20 max-h-[calc(100%-1rem)] flex-col items-center gap-2 [&>button]:min-h-6 [&>button]:bg-black/20 [&>button]:backdrop-blur-xl [&>button:hover]:bg-black/30"
        onClick={(event) => event.stopPropagation()}
      >
        {quickActions}
        {galleryButton ? <div onPointerDown={(event) => event.stopPropagation()}>{galleryButton}</div> : null}
      </div>

      {/* Phones have no actions on the card: a tap opens the craft, and the craft's page has every action. */}
      {sheetMode ? null : (
        <button
          ref={triggerRef}
          type="button"
          aria-label={menuOpen ? `Close quick actions for ${template.name}` : `Quick actions for ${template.name}`}
          aria-expanded={menuOpen}
          onClick={(event) => {
            event.stopPropagation();
            setMenuOpen((open) => !open);
          }}
          // The small dot, with an invisible ring around it that makes it an easy 48px target.
          className="template-card-actions-trigger absolute bottom-2 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition after:absolute after:-inset-2 after:content-[''] active:scale-90"
        >
          {menuOpen ? <X className="h-4 w-4" strokeWidth={2.2} /> : <MoreHorizontal className="h-4 w-4" strokeWidth={2.2} />}
        </button>
      )}

      <Popover open={menuOpen} onOpenChange={setMenuOpen}>
        <PopoverContent
          anchor={triggerRef}
          side="top"
          align="end"
          sideOffset={8}
          className="flex w-auto min-w-0 flex-col gap-1.5 rounded-2xl bg-black/35 p-1.5 shadow-none backdrop-blur-xl"
          onClick={(event) => event.stopPropagation()}
        >
          {quickActions}
        </PopoverContent>
      </Popover>

      <Popover open={!sheetMode && panel === "save"} onOpenChange={(open) => setPanel(open ? "save" : null)}>
        <PopoverContent anchor={panelAnchorRef} align="end" onClick={(event) => event.stopPropagation()}>
          <SaveToCollectionOptions
            template={template}
            interactions={interactions}
            onClose={() => setPanel(null)}
            onChange={(active) => showFeedback("save", active)}
            renderTitle={(title) => <PopoverTitle>{title}</PopoverTitle>}
            compact
          />
        </PopoverContent>
      </Popover>

      <Popover open={!sheetMode && panel === "share"} onOpenChange={(open) => setPanel(open ? "share" : null)}>
        <PopoverContent anchor={panelAnchorRef} align="end" onClick={(event) => event.stopPropagation()}>
          <PopoverTitle>Share template</PopoverTitle>
          <PopoverDescription className="sr-only">Choose where to share {template.name}.</PopoverDescription>
          <ShareOptionsGrid template={template} onClose={() => setPanel(null)} />
        </PopoverContent>
      </Popover>

      {sheetMode && panel === "share" ? <ShareSheet template={template} onClose={() => setPanel(null)} /> : null}
      {sheetMode && panel === "save" ? <SaveSheet template={template} interactions={interactions} onClose={() => setPanel(null)} onChange={(active) => showFeedback("save", active)} /> : null}

    </article>
  );
}

function SignInSheet({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nextPath = () => `${window.location.pathname}${window.location.search}`;

  const continueWithGoogle = async () => {
    setBusy(true);
    setError("");
    const supabase = await loadSupabase();
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      // Google always shows its "Choose an account" page (see the login form).
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath())}`, queryParams: { prompt: "select_account" } },
    });
    if (oauthError) {
      setError("Google sign-in isn't available right now. Try email instead.");
      setBusy(false);
    }
  };

  return (
    <Drawer open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DrawerContent>
        <DrawerTitle className="text-xl font-semibold tracking-tight">Sign in to download</DrawerTitle>
        <DrawerDescription className="mt-1 text-sm text-black/55">It&apos;s free to join, and your downloads are saved to your account.</DrawerDescription>
        <button type="button" onClick={continueWithGoogle} disabled={busy} className="mt-5 h-12 w-full rounded-xl bg-brand text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60">{busy ? "Connecting…" : "Continue with Google"}</button>
        <button type="button" onClick={() => { onClose(); router.push(`/login?next=${encodeURIComponent(nextPath())}`); }} className="mt-2 h-12 w-full rounded-xl bg-[#f2f2f2] text-sm font-semibold text-black transition active:scale-[0.98]">Use email instead</button>
        {error ? <p role="alert" className="mt-3 text-xs text-red-600">{error}</p> : null}
      </DrawerContent>
    </Drawer>
  );
}

function EmailGateSheet({ template, onClose, onSignIn }: { template: Template; onClose: () => void; onSignIn: () => void }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/leads/download", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, slug: template.slug }),
      });
      const result = (await response.json().catch(() => ({}))) as { url?: string; filename?: string; error?: string };
      if (!response.ok || !result.url) throw new Error(result.error || "Something went wrong. Please try again.");
      // Browsers ignore the download name on links to another site (Dropbox), which saved files as
      // "printable.pdf". Fetching the file first lets it be saved as "<slug>-template.pdf".
      const fileResponse = await fetch(result.url);
      if (!fileResponse.ok) throw new Error("The printable couldn't be downloaded. Please try again.");
      const objectUrl = URL.createObjectURL(await fileResponse.blob());
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = result.filename || `${template.slug}-template.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  return (
    <Drawer open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DrawerContent>
        <DrawerTitle className="text-xl font-semibold tracking-tight">Enter your email to get this printable</DrawerTitle>
        <DrawerDescription className="mt-1 text-sm text-black/55">{template.name}. We&apos;ll also send you free printables from time to time. Unsubscribe anytime.</DrawerDescription>
        <form onSubmit={submit} className="mt-5 space-y-3">
          <input type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" className="h-12 w-full rounded-xl bg-[#f2f2f2] px-4 text-sm outline-none ring-black/10 transition placeholder:text-black/55 focus:ring-2" />
          <button type="submit" disabled={busy} className="h-12 w-full rounded-xl bg-brand text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60">{busy ? "Preparing…" : "Get printable"}</button>
        </form>
        {error ? <p role="alert" className="mt-3 text-xs text-red-600">{error}</p> : null}
        <button type="button" onClick={onSignIn} className="mt-4 w-full text-center text-xs text-black/60 underline">Already have an account? Sign in</button>
      </DrawerContent>
    </Drawer>
  );
}

/** The subscription tile that sits between crafts in a feed. Screens that don't know the visitor's currency leave it out, and the tile shows no price. */
export function PlanCard({ currency }: { currency?: "INR" | "USD" }) {
  const router = useRouter();
  const prices = currency === "USD" ? PLAN_DETAILS : RAZORPAY_PLAN_DETAILS;
  const monthly = prices.monthly;
  const yearly = prices.yearly;
  return (
    <div className="rounded-[22px] bg-[#f2eee8] p-5">
      <p className="text-base font-semibold leading-tight">Unlimited printables</p>
      {currency ? (
        <>
          <p className="mt-2 text-2xl font-semibold tracking-tight">{monthly.price}<span className="text-sm font-normal text-black/55"> / month</span></p>
          <p className="mt-1 text-xs text-black/55">or {yearly.price} a year{yearly.badge ? `, ${yearly.badge.toLowerCase()}` : ""}</p>
        </>
      ) : <p className="mt-2 text-sm leading-5 text-black/65">Every craft on Lovely, with no daily limit.</p>}
      <ul className="mt-3 space-y-1.5 text-xs text-black/70">
        <li>Unlimited downloads and printing</li>
        <li>New templates added every week</li>
        <li>Print-ready files for home and classroom</li>
      </ul>
      <button type="button" onClick={() => router.push("/subscription")} className="mt-4 h-11 w-full rounded-xl bg-brand text-sm font-semibold text-white transition active:scale-[0.98]">See plans</button>
    </div>
  );
}

function RequestTemplateCard() {
  const router = useRouter();
  return (
    <div className="rounded-[22px] bg-[#f2eee8] p-5">
      <p className="text-base font-semibold leading-tight">Can&apos;t find what you need?</p>
      <p className="mt-2 text-xs leading-5 text-black/65">Tell us what your kids are working on, and we&apos;ll make a custom template for them.</p>
      <button type="button" onClick={() => router.push("/contact")} className="mt-4 h-11 w-full rounded-xl bg-brand text-sm font-semibold text-white transition active:scale-[0.98]">Request a template</button>
    </div>
  );
}

// Share and Save open as a bottom sheet on phones, and as a small popover beside the button on larger screens.
const SHEET_QUERY = "(max-width: 899px)";
function subscribeToSheetMode(onChange: () => void) {
  const list = window.matchMedia(SHEET_QUERY);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
}
function useSheetMode() {
  return useSyncExternalStore(subscribeToSheetMode, () => window.matchMedia(SHEET_QUERY).matches, () => false);
}

// The sheet is drawn outside the card, but its taps still travel up through the card in React. Stop them here,
// so tapping the sheet or the dimmed area behind it never opens the craft underneath.
function ActionSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <div className="contents" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}>
      <Drawer open onOpenChange={(open) => { if (!open) onClose(); }}>
        <DrawerContent>{children}</DrawerContent>
      </Drawer>
    </div>
  );
}

function ShareSheet({ template, onClose }: { template: Template; onClose: () => void }) {
  return (
    <ActionSheet onClose={onClose}>
      <DrawerTitle className="text-xl font-semibold tracking-tight">Share this craft</DrawerTitle>
      <DrawerDescription className="mb-4 mt-1 truncate text-sm text-black/60">{template.name}</DrawerDescription>
      <ShareOptionsGrid template={template} onClose={onClose} variant="sheet" />
    </ActionSheet>
  );
}

function SaveSheet({ template, interactions, onClose, onChange }: { template: Template; interactions: TemplateInteractions; onClose: () => void; onChange?: (active: boolean) => void }) {
  return (
    <ActionSheet onClose={onClose}>
      <DrawerDescription className="sr-only">Choose a collection for {template.name}.</DrawerDescription>
      <SaveToCollectionOptions template={template} interactions={interactions} onClose={onClose} onChange={onChange} renderTitle={(title) => <DrawerTitle className="text-xl font-semibold tracking-tight">{title}</DrawerTitle>} />
    </ActionSheet>
  );
}

function SaveToCollectionOptions({ template, interactions, onClose, onChange, renderTitle, compact = false }: { template: Template; interactions: TemplateInteractions; onClose: () => void; onChange?: (active: boolean) => void; renderTitle?: (title: string) => ReactNode; compact?: boolean }) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const avatarSize = compact ? 28 : 36;

  const saveToCollection = async (options: { collectionId?: string; newName?: string }) => {
    setSaving(true);
    const newName = options.newName?.trim() ?? "";
    const collectionName = options.collectionId
      ? interactions.collections.find((collection) => collection.id === options.collectionId)?.name
      : interactions.collections.find((collection) => collection.name.toLowerCase() === newName.toLowerCase())?.name ?? newName;
    const saved = await interactions.saveToCollection(template.id, options);
    setSaving(false);
    if (saved) {
      toast.add({ title: collectionName ? `Saved to ${collectionName}` : "Saved to collection", data: { image: template.thumbnailUrl ?? template.galleryImages[0] } });
      onChange?.(true);
      onClose();
    }
  };

  const removeSaved = async () => {
    setSaving(true);
    const collectionNames = interactions.collections.filter((collection) => collection.templateIds.includes(template.id)).map((collection) => collection.name).join(", ");
    const removed = await interactions.removeSaved(template.id);
    setSaving(false);
    if (removed) {
      toast.add({ title: collectionNames ? `Removed from ${collectionNames}` : "Removed from collection", data: { image: template.thumbnailUrl ?? template.galleryImages[0] } });
      onChange?.(false);
      onClose();
    }
  };

  const title = creating ? "New collection" : "Save to collection";

  return (
    <div>
      <div className="flex items-center gap-2">
        {creating ? <button type="button" aria-label="Back" onClick={() => setCreating(false)} className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.05]"><ArrowLeft className="h-4 w-4" /></button> : null}
        {renderTitle ? renderTitle(title) : <span className="text-lg font-semibold tracking-tight">{title}</span>}
      </div>
      {creating ? (
        <div className={`space-y-3 ${compact ? "mt-2" : "mt-4"}`}>
          <input id="quick-collection-name" aria-label="Collection name" autoFocus value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && name.trim()) void saveToCollection({ newName: name }); }} placeholder="Collection name" className="h-12 w-full rounded-xl bg-[#f2f2f2] px-4 text-sm outline-none ring-black/10 transition focus:ring-2" />
          <button type="button" disabled={!name.trim() || saving} onClick={() => void saveToCollection({ newName: name })} className="h-12 w-full rounded-xl bg-black text-sm font-semibold text-white transition active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-black/15">{saving ? "Saving…" : "Create and save"}</button>
        </div>
      ) : (
        <div className={compact ? "mt-2 space-y-1.5" : "mt-4 space-y-2"}>
          <button type="button" onClick={() => setCreating(true)} className={`flex w-full items-center gap-3 rounded-xl bg-black text-left text-sm font-semibold text-white transition active:scale-[0.99] ${compact ? "px-3 py-2.5" : "px-4 py-3.5"}`}><FolderPlus className="h-5 w-5" /> New collection</button>
          <div className={compact ? "max-h-64 space-y-1.5 overflow-y-auto" : "max-h-[42dvh] space-y-2 overflow-y-auto overscroll-contain"}>
            {interactions.collections.map((collection) => (
              <button key={collection.id} type="button" disabled={saving} onClick={() => void saveToCollection({ collectionId: collection.id })} className={`flex w-full items-center gap-3 rounded-xl bg-[#f2f2f2] text-left text-sm font-medium text-black/75 transition active:scale-[0.99] disabled:opacity-50 ${compact ? "px-2.5 py-2" : "px-3 py-2.5"}`}>
                {collection.childAvatar
                  ? <KidAvatar avatar={collection.childAvatar} size={avatarSize} />
                  : <span className={`flex shrink-0 items-center justify-center rounded-full bg-white ${compact ? "h-7 w-7" : "h-9 w-9"}`}><Folder className="h-4 w-4 text-black/55" /></span>}
                <span className="min-w-0 flex-1 truncate">{collection.name}</span>
                {collection.templateIds.includes(template.id) ? <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-white"><Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /><span className="sr-only">Saved here</span></span> : null}
              </button>
            ))}
            {interactions.saved.has(template.id) ? <button type="button" disabled={saving} onClick={() => void removeSaved()} className="flex w-full items-center justify-center rounded-xl px-4 py-3 text-sm font-medium text-black/55 transition active:scale-[0.99] disabled:opacity-50">Remove from saved</button> : null}
          </div>
        </div>
      )}
    </div>
  );
}

const DISCOVERY_PLACEHOLDERS = 12;
const DISCOVERY_PLACEHOLDER_RATIOS = ["aspect-[4/5]", "aspect-square", "aspect-[3/4]", "aspect-[5/6]"];

function DiscoveryPlaceholderCard({ variant }: { variant: number }) {
  return <div className={`w-full ${DISCOVERY_PLACEHOLDER_RATIOS[variant % DISCOVERY_PLACEHOLDER_RATIOS.length]} animate-pulse rounded-[22px] bg-[#f2f2f2]`} aria-hidden="true" />;
}

const MASONRY_BREAKPOINTS: Array<{ min: number; columns: number }> = [
  { min: 0, columns: 2 },
  { min: 640, columns: 3 },
  { min: 1024, columns: 4 },
  { min: 1033, columns: 5 },
  { min: 1280, columns: 6 },
  { min: 1536, columns: 8 },
];
const MASONRY_GAP = 20;

function useMasonryColumns() {
  const [columns, setColumns] = useState(MASONRY_BREAKPOINTS[0].columns);
  useEffect(() => {
    const compute = () => {
      const width = window.innerWidth;
      let value = MASONRY_BREAKPOINTS[0].columns;
      for (const breakpoint of MASONRY_BREAKPOINTS) if (width >= breakpoint.min) value = breakpoint.columns;
      setColumns(value);
    };
    // iPad/phone rotation can report the old width during the first event, so measure again once it settles.
    let frame = 0;
    let settle: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(compute);
      clearTimeout(settle);
      settle = setTimeout(compute, 350);
    };
    compute();
    window.addEventListener("resize", schedule);
    window.addEventListener("orientationchange", schedule);
    window.visualViewport?.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("orientationchange", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
    };
  }, []);
  return columns;
}

// span can depend on the column count, e.g. so a hero tile leaves more room for neighbours on mid-size screens.
type MasonryTile = { key: string; span: number | ((columns: number) => number); render: ReactNode };

function tileSpan(tile: MasonryTile, columns: number) {
  const span = typeof tile.span === "function" ? tile.span(columns) : tile.span;
  return Math.max(1, Math.min(span, columns));
}

// Static class names (so Tailwind generates them) for each breakpoint's column count, used by the
// no-JavaScript fallback grid to give each tile the same span the packed layout will use.
const FALLBACK_SPAN_CLASSES: Array<{ columns: number; classes: string[] }> = [
  { columns: 2, classes: ["col-span-1", "col-span-2"] },
  { columns: 3, classes: ["sm:col-span-1", "sm:col-span-2", "sm:col-span-3"] },
  { columns: 4, classes: ["lg:col-span-1", "lg:col-span-2", "lg:col-span-3", "lg:col-span-4"] },
  { columns: 5, classes: ["min-[1033px]:col-span-1", "min-[1033px]:col-span-2", "min-[1033px]:col-span-3", "min-[1033px]:col-span-4", "min-[1033px]:col-span-5"] },
  { columns: 6, classes: ["xl:col-span-1", "xl:col-span-2", "xl:col-span-3", "xl:col-span-4", "xl:col-span-5", "xl:col-span-6"] },
  { columns: 8, classes: ["2xl:col-span-1", "2xl:col-span-2", "2xl:col-span-3", "2xl:col-span-4", "2xl:col-span-5", "2xl:col-span-6", "2xl:col-span-7", "2xl:col-span-8"] },
];

function fallbackSpanClasses(tile: MasonryTile) {
  return FALLBACK_SPAN_CLASSES.map(({ columns, classes }) => classes[tileSpan(tile, columns) - 1]).join(" ");
}

// Real (JS-packed) masonry, not CSS columns: needed so the first tile can span
// multiple columns while the rest keep flowing into whichever column is shortest,
// Pinterest-style. CSS multi-column layout can't do a partial column span.
function MasonryGrid({ tiles }: { tiles: MasonryTile[] }) {
  const columns = useMasonryColumns();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemElsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const [containerWidth, setContainerWidth] = useState(0);
  const [positions, setPositions] = useState<Map<string, { x: number; y: number; width: number }>>(new Map());
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width) setContainerWidth(width);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const columnWidth = columns > 0 && containerWidth > 0 ? (containerWidth - MASONRY_GAP * (columns - 1)) / columns : 0;

  const recompute = useCallback(() => {
    if (!columnWidth) return;
    const columnHeights = new Array(columns).fill(0);
    const next = new Map<string, { x: number; y: number; width: number }>();

    for (const tile of tiles) {
      const span = tileSpan(tile, columns);
      const el = itemElsRef.current.get(tile.key);
      const measuredHeight = el?.getBoundingClientRect().height || columnWidth;

      let bestStart = 0;
      let bestMax = Infinity;
      for (let start = 0; start <= columns - span; start++) {
        let maxInRange = 0;
        for (let i = start; i < start + span; i++) maxInRange = Math.max(maxInRange, columnHeights[i]);
        if (maxInRange < bestMax) { bestMax = maxInRange; bestStart = start; }
      }

      next.set(tile.key, { x: bestStart * (columnWidth + MASONRY_GAP), y: bestMax, width: span * columnWidth + (span - 1) * MASONRY_GAP });
      const newHeight = bestMax + measuredHeight + MASONRY_GAP;
      for (let i = bestStart; i < bestStart + span; i++) columnHeights[i] = newHeight;
    }

    setPositions(next);
    setHeight(Math.max(0, ...columnHeights) - MASONRY_GAP);
  }, [tiles, columns, columnWidth]);

  useEffect(() => { recompute(); }, [recompute]);

  // Tiles sized from the screen height (the template card) change height on rotation or window resizes
  // without the column count changing, so re-pack on those too, once the browser has settled.
  useEffect(() => {
    let frame = 0;
    let settle: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(recompute);
      clearTimeout(settle);
      settle = setTimeout(recompute, 350);
    };
    window.addEventListener("resize", schedule);
    window.addEventListener("orientationchange", schedule);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("orientationchange", schedule);
    };
  }, [recompute]);

  useEffect(() => {
    const observers = Array.from(itemElsRef.current.values()).map((el) => {
      const observer = new ResizeObserver(() => recompute());
      observer.observe(el);
      return observer;
    });
    return () => observers.forEach((observer) => observer.disconnect());
  }, [recompute]);

  // Until the tiles have been measured and packed (before JavaScript runs, or if it fails to load),
  // they show in a plain responsive grid with the same columns, instead of an empty, invisible page.
  // The same elements are reused once packed, so size observers and measurements stay attached.
  // items-start: grid rows would otherwise stretch short tiles to the tallest one in the row, and those
  // stretched heights would be measured and packed as if real.
  const packed = positions.size > 0;

  return (
    <div
      ref={containerRef}
      className={packed ? "relative w-full" : "grid w-full grid-cols-2 items-start gap-5 sm:grid-cols-3 lg:grid-cols-4 min-[1033px]:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8"}
      style={packed ? { height: height || undefined } : undefined}
    >
      {tiles.map((tile) => {
        const pos = positions.get(tile.key);
        return (
          <div
            key={tile.key}
            ref={(el) => { if (el) itemElsRef.current.set(tile.key, el); else itemElsRef.current.delete(tile.key); }}
            className={packed ? "absolute left-0 top-0" : fallbackSpanClasses(tile)}
            style={packed ? {
              width: pos?.width ?? tileSpan(tile, columns) * columnWidth + (tileSpan(tile, columns) - 1) * MASONRY_GAP,
              transform: `translate(${pos?.x ?? 0}px, ${pos?.y ?? 0}px)`,
              opacity: pos ? 1 : 0,
              transition: "transform 200ms ease, opacity 200ms ease",
            } : undefined}
          >
            {tile.render}
          </div>
        );
      })}
    </div>
  );
}

export function TemplateDetail({ template, related, onBack, subscribed = false, signedIn = false, interactions, categoryTrail = null }: { template: Template; related: Template[] | null; onBack: () => void; subscribed?: boolean; canAddTemplates?: boolean; signedIn?: boolean; interactions: TemplateInteractions; categoryTrail?: { category: TemplateCategory; parent: TemplateCategory | null } | null }) {
  const router = useRouter();
  const [heartBurst, setHeartBurst] = useState(false);
  const [sharePopoverOpen, setSharePopoverOpen] = useState(false);
  const sheetMode = useSheetMode();
  const [savePopoverOpen, setSavePopoverOpen] = useState(false);
  const [galleryTemplate, setGalleryTemplate] = useState<Template | null>(null);
  // Replays a one-shot icon animation: the nonce changes on every trigger so the icon remounts.
  const [iconAnimation, setIconAnimation] = useState<{ action: "like" | "share" | "save"; nonce: number } | null>(null);
  const animateIcon = (action: "like" | "share" | "save") => setIconAnimation({ action, nonce: Date.now() });
  const iconAnimationKey = (action: "like" | "share" | "save") => (iconAnimation?.action === action ? iconAnimation.nonce : 0);
  const [downloading, setDownloading] = useState(false);
  const [downloadDone, setDownloadDone] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);

  const runDetailPrint = () => { void printTemplate(template).finally(() => setPrinting(false)); };

  const liked = interactions.liked.has(template.id);
  const saved = interactions.saved.has(template.id);
  // Free accounts download only the crafts marked free, a few a day. Paid crafts, and free ones once the day's
  // are used, lead to the plans instead.
  const quota = useDownloadQuota(!subscribed);
  const alreadyDownloaded = useHasDownloaded(template.id);
  // A free craft they already have can always be got again.
  const canDownload = subscribed || (template.isFree && (quota?.left !== 0 || alreadyDownloaded));

  const requestDownload = () => {
    if (!signedIn) {
      if (template.isFree) setGateOpen(true);
      else setSignInOpen(true);
      return;
    }
    if (!canDownload) {
      openDownloadLimit(template.isFree ? "limit" : "paid");
      return;
    }
    if (downloading) return;
    setDownloading(true);
    void downloadTemplate(template)
      .then((started) => {
        if (started !== true) return;
        announceDownload(template, subscribed);
        setDownloadDone(true);
        window.setTimeout(() => setDownloadDone(false), 2500);
      })
      .finally(() => setDownloading(false));
  };

  const requestPrint = () => {
    if (!signedIn) {
      setSignInOpen(true);
      return;
    }
    if (!canDownload) {
      openDownloadLimit(template.isFree ? "limit" : "paid");
      return;
    }
    if (printing) return;
    setPrinting(true);
    runDetailPrint();
  };

  const handleDoubleTap = () => {
    void interactions.toggleLike(template.id);
    setHeartBurst(true);
    triggerHaptic([10, 25, 14]);
    window.setTimeout(() => setHeartBurst(false), 850);
  };

  // Opened from a set's page, the craft shows that set as a strip to move through. Opened any other way, it shows no set.
  const templateSet = useTemplateSet(template.slug, useSearchParams().get("set"));
  const setStrip = templateSet ? <SetStrip set={templateSet} currentSlug={template.slug} subscribed={subscribed} /> : null;
  // Placeholders only while the related cards are on their way.
  const discoverySlots: Array<Template | null> = related ?? Array.from({ length: DISCOVERY_PLACEHOLDERS }, () => null);

  const photos = template.galleryImages;
  const heroMedia = (
    <section
      onDoubleClick={(event) => {
        if ((event.target as HTMLElement).closest("button, input")) return;
        handleDoubleTap();
      }}
      className="relative w-full touch-manipulation select-none overflow-hidden rounded-2xl min-[900px]:h-full min-[900px]:rounded-none"
    >
      <DetailVideoPlayer
        key={template.id}
        template={template}
        active
      />
      {heartBurst ? (
        <div className="heart-burst pointer-events-none absolute inset-0 z-20 flex items-center justify-center text-white drop-shadow-[0_8px_24px_rgba(0,0,0,0.4)]">
          <Heart fill="currentColor" strokeWidth={1.5} />
        </div>
      ) : null}
    </section>
  );

  const suppliesSection = template.supplyItems.length ? (
    <section className="min-w-0">
      <h2 className="mb-1 text-sm font-semibold tracking-tight min-[900px]:mb-1 min-[900px]:text-[13px] min-[900px]:tracking-normal min-[900px]:text-black/50">Supplies Needed</h2>
      <p className="break-words text-[13px] leading-5 text-black/75 min-[900px]:text-[13px] min-[900px]:leading-5 min-[900px]:text-black/80">
        {template.supplyItems.map((supply) => supply.name).join(", ")}
      </p>
    </section>
  ) : null;

  const ageGroup = template.minimumAge != null && template.maximumAge != null
    ? `${template.minimumAge}–${template.maximumAge} years`
    : template.minimumAge != null
      ? `${template.minimumAge}+ years`
      : "All ages";
  const specRows: Array<{ label: string; value: string }> = [
    ...template.specs,
    { label: "Age Group", value: ageGroup },
  ];
  const specsTable = (
    <section className="min-w-0">
      <h2 className="mb-2 text-sm font-semibold tracking-tight min-[900px]:mb-1.5 min-[900px]:text-[13px] min-[900px]:tracking-normal min-[900px]:text-black/50">What&apos;s Included</h2>
      <div className="overflow-hidden rounded-2xl border border-black/10 text-[13px] leading-5 min-[900px]:rounded-lg min-[900px]:text-[12px] min-[900px]:leading-4">
        {specRows.map((row, index) => (
          <div key={row.label} className={`flex items-center justify-between gap-4 px-3.5 py-2 min-[900px]:gap-3 min-[900px]:px-2.5 min-[900px]:py-1 ${index ? "border-t border-black/[0.06]" : ""}`}>
            <span className="shrink-0 text-black/60 min-[900px]:text-black/50">{row.label}</span>
            <span className="min-w-0 break-words text-right font-medium text-black/85 min-[900px]:font-normal min-[900px]:text-black/80">{row.value}</span>
          </div>
        ))}
      </div>
    </section>
  );

  const tiles: MasonryTile[] = [
    {
      key: template.id,
      // Full width on phones and iPad portrait; 3 columns on iPad landscape and MacBook Air-size screens
      // (4–6 columns), so the template isn't too wide and more related templates sit beside it;
      // 4 of 8 on large screens.
      span: (columns) => (columns <= 3 ? columns : columns >= 8 ? 4 : 3),
      render: (
        // Below the two-column layout, keep a portrait (9:16) video no taller than the screen: the card
        // narrows and centres on tablets in portrait and phones in landscape, so the title and buttons stay
        // in view. Portrait phones are already narrow enough to be unaffected.
        <div className="mx-auto flex w-full flex-col gap-1.5 max-[899px]:max-w-[max(18rem,calc((100svh-7rem)*0.5625))] min-[900px]:gap-3">
        <div className="grid w-full grid-cols-1 overflow-hidden rounded-2xl bg-white min-[900px]:h-[clamp(28rem,calc(100svh-7rem),60rem)] min-[900px]:border min-[900px]:border-black/10 min-[900px]:grid-cols-2 min-[900px]:grid-rows-[auto_minmax(0,1fr)]">
          <div className={`relative z-30 col-start-1 row-start-1 m-3 flex flex-col items-end gap-2 p-0 self-start justify-self-end min-[900px]:z-auto min-[900px]:col-start-2 min-[900px]:row-start-1 min-[900px]:m-0 min-[900px]:grid min-[900px]:auto-cols-fr min-[900px]:grid-flow-col min-[900px]:gap-2 min-[900px]:self-stretch min-[900px]:justify-self-stretch min-[900px]:px-4 min-[900px]:pb-0 min-[900px]:pt-4`}>
            <div className="flex flex-col gap-2 min-[900px]:hidden">
              <button type="button" aria-label="Download" title="Download" onClick={requestDownload} disabled={downloading} aria-busy={downloading} className="flex h-14 w-14 touch-manipulation items-center justify-center rounded-2xl bg-brand text-white transition active:scale-95 hover:bg-brand/90 disabled:opacity-70">
                {downloading ? <LoaderCircle className="h-6 w-6 animate-spin" /> : downloadDone ? <Check className="h-6 w-6" /> : <Download className="h-6 w-6" />}
              </button>
              {template.canPrint ? (
                <button type="button" aria-label="Print" title="Print" onClick={requestPrint} disabled={printing} aria-busy={printing} className="flex h-14 w-14 touch-manipulation items-center justify-center rounded-2xl bg-white text-black transition active:scale-95 hover:bg-[#f2f2f2] disabled:opacity-70">
                  {printing ? <LoaderCircle className="h-6 w-6 animate-spin" /> : <Printer className="h-6 w-6" />}
                </button>
              ) : null}
            </div>
            <div role="separator" className="my-1 mr-2 h-px w-10 bg-white/50 min-[900px]:hidden" />
            <button type="button" aria-label="Like" aria-pressed={liked} onClick={() => { animateIcon("like"); triggerHaptic(12); void interactions.toggleLike(template.id); }} className={`group flex h-14 w-14 shrink-0 min-w-0 touch-manipulation select-none min-[900px]:flex-row min-[900px]:gap-0 min-[900px]:h-20 min-[900px]:w-auto items-center justify-center rounded-2xl cursor-pointer transition active:scale-90 active:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black min-[900px]:active:scale-[0.98] min-[900px]:active:bg-transparent min-[900px]:focus-visible:outline-black bg-black/20 backdrop-blur-xl hover:bg-black/30 min-[900px]:bg-[#f2f2f2] min-[900px]:hover:bg-[#e9e9e9] min-[900px]:backdrop-blur-none ${liked ? "text-red-500" : "text-white min-[900px]:text-black/75"}`}>
              <Heart key={iconAnimationKey("like")} className={`h-6 w-6 stroke-2 min-[900px]:stroke-[1.7] min-[900px]:h-9 min-[900px]:w-9 transition-transform duration-200 group-hover:scale-110 ${iconAnimation?.action === "like" && liked ? "animate-icon-pop" : ""}`} fill={liked ? "currentColor" : "none"} strokeWidth={1.7} />
            </button>

            <Popover open={!sheetMode && sharePopoverOpen} onOpenChange={setSharePopoverOpen}>
              <PopoverTrigger aria-label="Share" onClick={() => { animateIcon("share"); triggerHaptic(12); }} className="group flex h-14 w-14 shrink-0 min-w-0 touch-manipulation select-none min-[900px]:flex-row min-[900px]:gap-0 min-[900px]:h-20 min-[900px]:w-auto items-center justify-center rounded-2xl cursor-pointer transition active:scale-90 active:bg-black/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black min-[900px]:active:scale-[0.98] min-[900px]:active:bg-transparent min-[900px]:focus-visible:outline-black text-white min-[900px]:text-black/75 bg-black/20 backdrop-blur-xl hover:bg-black/30 min-[900px]:bg-[#f2f2f2] min-[900px]:hover:bg-[#e9e9e9] min-[900px]:backdrop-blur-none">
                <Share2 key={iconAnimationKey("share")} className={`h-6 w-6 stroke-2 min-[900px]:stroke-[1.7] min-[900px]:h-9 min-[900px]:w-9 transition-transform duration-200 group-hover:scale-110 ${iconAnimation?.action === "share" ? "animate-icon-wiggle" : ""}`} strokeWidth={1.7} />
              </PopoverTrigger>
              <PopoverContent>
                <PopoverTitle>Share template</PopoverTitle>
                <PopoverDescription className="sr-only">Choose where to share {template.name}.</PopoverDescription>
                <ShareOptionsGrid template={template} onClose={() => setSharePopoverOpen(false)} />
              </PopoverContent>
            </Popover>


            <Popover open={!sheetMode && savePopoverOpen} onOpenChange={setSavePopoverOpen}>
              <PopoverTrigger aria-label="Save" onClick={() => triggerHaptic(12)} className={`group flex h-14 w-14 min-[900px]:ml-0 min-[900px]:px-0 shrink-0 min-w-0 touch-manipulation select-none min-[900px]:flex-row min-[900px]:gap-0 min-[900px]:h-20 min-[900px]:w-auto items-center justify-center rounded-2xl cursor-pointer transition active:scale-90 active:bg-brand/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black min-[900px]:active:scale-[0.98] min-[900px]:active:bg-transparent min-[900px]:focus-visible:outline-black bg-black/20 text-white backdrop-blur-xl hover:bg-black/30 min-[900px]:backdrop-blur-none ${saved ? "min-[900px]:text-black min-[900px]:bg-[#e9e9e9] min-[900px]:hover:bg-[#dedede]" : "min-[900px]:text-black/75 min-[900px]:bg-[#f2f2f2] min-[900px]:hover:bg-[#e9e9e9]"}`}>
                <Bookmark key={iconAnimationKey("save")} className={`h-6 w-6 text-white min-[900px]:text-inherit stroke-2 min-[900px]:stroke-[1.7] min-[900px]:h-9 min-[900px]:w-9 transition-transform duration-200 group-hover:scale-110 ${iconAnimation?.action === "save" && saved ? "animate-icon-pop" : ""}`} fill={saved ? "currentColor" : "none"} strokeWidth={1.7} />
              </PopoverTrigger>
              <PopoverContent>
                <SaveToCollectionOptions
                  template={template}
                  interactions={interactions}
                  onClose={() => setSavePopoverOpen(false)}
                  onChange={(active) => { if (active) animateIcon("save"); }}
                  renderTitle={(title) => <PopoverTitle>{title}</PopoverTitle>}
                  compact
                />
              </PopoverContent>
            </Popover>

            {photos.length ? (
              <button
                type="button"
                aria-label={`View gallery, ${photos.length} ${photos.length === 1 ? "photo" : "photos"}`}
                title="View gallery"
                onClick={() => setGalleryTemplate(template)}
                className="relative h-14 w-14 shrink-0 touch-manipulation overflow-hidden rounded-2xl border-2 border-white transition active:scale-95 min-[900px]:hidden"
              >
                <Image src={photos[0]} alt="" fill sizes="56px" className="object-cover" />
                <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-black/40 text-sm font-semibold text-white">{photos.length}</span>
              </button>
            ) : null}
          </div>

          <div className="relative col-start-1 row-start-1 w-full overflow-hidden rounded-2xl bg-[#f2f2f2] min-[900px]:col-start-1 min-[900px]:row-start-1 min-[900px]:row-span-2 min-[900px]:h-full min-[900px]:rounded-none">
            {heroMedia}
            <BackButton onClick={onBack} tone="overlay" className="absolute left-3 top-3 z-20 min-[900px]:left-4 min-[900px]:top-4" />
          </div>

          <div className={`row-start-2 hidden min-w-0 flex-col gap-2 p-3 min-[900px]:flex min-[900px]:min-h-0 min-[900px]:bg-white min-[900px]:col-start-2 min-[900px]:row-start-2 min-[900px]:gap-4 min-[900px]:p-4 min-[900px]:pb-4 min-[900px]:pt-6`}>
            {/* The card is as tall as the screen, so long details scroll here while Download/Print stay in view below. */}
            <div className="flex flex-col gap-2 min-[900px]:-mr-2 min-[900px]:min-h-0 min-[900px]:flex-1 min-[900px]:gap-5 min-[900px]:overflow-y-auto min-[900px]:overscroll-contain min-[900px]:pr-2">
              <div className="hidden min-[900px]:block">
                {template.categorySlug ? (
                  <nav aria-label="Category" className="hidden min-[900px]:inline-flex min-[900px]:mb-3 h-6 items-stretch divide-x divide-white/20 overflow-hidden rounded-lg bg-brand text-[11px] font-semibold text-white">
                    {categoryTrail?.parent ? (
                      <Link prefetch={false} href={categoryPath(categoryTrail.parent.slug)} aria-label={`Browse ${categoryTrail.parent.name}`} className="inline-flex h-full items-center px-2.5 transition hover:bg-white/15 active:bg-white/25">
                        {categoryTrail.parent.name}
                      </Link>
                    ) : null}
                    <Link prefetch={false} href={categoryTrail?.parent ? categoryPath(categoryTrail.parent.slug, categoryTrail.category.slug) : categoryPath(template.categorySlug ?? "")} aria-label={`Browse ${template.category}`} className={`inline-flex h-full items-center px-2.5 transition hover:bg-white/15 active:bg-white/25 ${categoryTrail?.parent ? "font-medium" : ""}`}>
                      {template.category}
                    </Link>
                  </nav>
                ) : null}
                <h1 className="text-balance text-lg min-[900px]:text-[27px] font-semibold leading-tight tracking-tight">{template.name}</h1>
                {template.badge ? <span className="mt-2 inline-flex w-fit rounded-full bg-[#f2eee8] px-2.5 py-0.5 text-xs font-medium text-black/70 min-[900px]:text-sm">{template.badge}</span> : null}
                <DetailDescription description={template.description} tags={[]} />
                {(template.downloadCount ?? 0) > 0 ? <p className="mt-2 flex items-center gap-1.5 text-xs text-black/60 min-[900px]:text-sm"><Download className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />{(template.downloadCount ?? 0).toLocaleString()} downloads</p> : null}
                <div className="mt-4"><DetailDescription description="" tags={template.tags} /></div>
                {setStrip ? <div className="mt-4">{setStrip}</div> : null}
                {photos.length ? (
                  <button
                    type="button"
                    aria-label={`View gallery, ${photos.length} ${photos.length === 1 ? "photo" : "photos"}`}
                    title="View gallery"
                    onClick={() => setGalleryTemplate(template)}
                    className="relative mt-6 hidden h-14 w-14 shrink-0 touch-manipulation rounded-2xl transition active:scale-95 min-[900px]:block"
                  >
                    <PhotoStack photos={photos} size={52} />
                  </button>
                ) : null}
              </div>
              <div className="mb-3 hidden min-[900px]:block">
                <div>
                  {specsTable}
                  {(template.affiliateProducts ?? []).length ? (
                  <div className="mt-3">
                    <p className="mb-1 text-[11px] font-semibold text-black/60 min-[900px]:text-[13px]">Supplies</p>
                    <div className="-mx-1 -mb-2 flex snap-x gap-2 overflow-x-auto px-1 pb-5 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {template.affiliateProducts.map((product) => (
                        <a key={product.name} href={product.href} target="_blank" rel="sponsored noopener noreferrer" aria-label={product.name} className="group block w-[21%] shrink-0 snap-start transition-transform duration-300 ease-out hover:-rotate-2">
                          <span className="relative block rounded-xl bg-white p-1.5 pb-2.5 shadow-lg">
                            {product.imageUrl ? <Image src={product.imageUrl} alt="" width={160} height={160} className="aspect-square w-full rounded-lg object-contain" /> : null}
                            <span className="absolute bottom-0 left-1/2 max-w-[90%] -translate-x-1/2 translate-y-1/2 truncate rounded-md bg-white px-2 py-0.5 text-[10px] font-medium leading-3.5 text-black min-[900px]:text-[11px]">{product.shortName}</span>
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="mt-auto hidden shrink-0 flex-col gap-2 border-black/10 min-[900px]:flex min-[900px]:border-t min-[900px]:pt-3">
              <div className="mb-2 flex items-center gap-2 text-xs text-black/60">
                <Link prefetch={false} href="/contact" className="group">
                  <span className="text-black/80 group-hover:text-black">Need a custom template?</span>
                </Link>
                <span aria-hidden="true" className="h-3 w-px bg-black/15" />
                <Link prefetch={false} href="/contact" className="group">
                  <span className="text-black/80 group-hover:text-black">Need help?</span>
                </Link>
              </div>
              <div className="grid auto-cols-fr grid-flow-col gap-2">
                <button type="button" onClick={requestDownload} disabled={downloading} aria-busy={downloading} className="group flex h-14 min-w-0 flex-row min-[900px]:h-24 min-[900px]:flex-col items-center justify-center gap-2 rounded-2xl bg-brand text-[13px] font-semibold text-white transition active:scale-95 hover:bg-brand/85 disabled:opacity-70">
                  {downloading ? <LoaderCircle className="h-5 w-5 min-[900px]:h-8 min-[900px]:w-8 animate-spin" strokeWidth={1.8} /> : downloadDone ? <Check className="h-5 w-5 min-[900px]:h-8 min-[900px]:w-8 animate-icon-pop" strokeWidth={2.5} /> : canDownload ? <Download className="h-5 w-5 min-[900px]:h-8 min-[900px]:w-8 animate-icon-bob" strokeWidth={1.8} /> : <Lock className="h-5 w-5 min-[900px]:h-8 min-[900px]:w-8" strokeWidth={1.8} />}
                  {downloading ? "Getting it ready…" : downloadDone ? "Done!" : "Download"}
                </button>
                {template.canPrint ? (
                  <button type="button" onClick={requestPrint} disabled={printing} aria-busy={printing} className="group flex h-14 min-w-0 flex-row min-[900px]:h-24 min-[900px]:flex-col items-center justify-center gap-2 rounded-2xl bg-[#f2f2f2] text-[13px] font-semibold text-black transition active:scale-95 hover:bg-[#e9e9e9] disabled:opacity-70">
                    {printing ? <LoaderCircle className="h-5 w-5 min-[900px]:h-8 min-[900px]:w-8 animate-spin" strokeWidth={1.8} /> : canDownload ? <Printer className="h-5 w-5 min-[900px]:h-8 min-[900px]:w-8 transition group-hover:scale-110" strokeWidth={1.8} /> : <Lock className="h-5 w-5 min-[900px]:h-8 min-[900px]:w-8" strokeWidth={1.8} />}
                    {printing ? "Getting it ready…" : "Print"}
                  </button>
                ) : null}
              </div>
              {subscribed ? null : <DetailPlanStrip isFree={template.isFree} className="mt-2" />}
            </div>
          </div>
        </div>
        {/* Phones and portrait tablets: everything to read sits below the video or image, never on top of it. */}
        <div className="flex w-full flex-col gap-5 px-1 pb-6 pt-2 min-[900px]:hidden">
          <div>
            <h1 className="text-balance text-lg font-semibold leading-snug tracking-tight">{template.name}</h1>
            <DetailDescription description={template.description} tags={[]} />
            {(template.downloadCount ?? 0) > 0 ? <p className="mt-1.5 text-xs text-black/60">{(template.downloadCount ?? 0).toLocaleString()} downloads</p> : null}
          </div>
          {subscribed ? null : <DetailPlanStrip isFree={template.isFree} />}
          {setStrip}
          {suppliesSection}
          {specsTable}
        </div>
        </div>
      ),
    },
    ...discoverySlots.map((item, index): MasonryTile => ({
      key: item?.id ?? `placeholder-${index}`,
      span: 1,
      render: item ? (
        <TemplateCard template={item} onOpenDetail={() => router.push(`/t/${item.slug}`)} interactions={interactions} subscribed={subscribed} />
      ) : (
        <DiscoveryPlaceholderCard variant={index} />
      ),
    })),
  ];

  return (
    <main className="fixed inset-0 flex w-screen max-w-none flex-col bg-white text-black">
      {sheetMode && sharePopoverOpen ? <ShareSheet template={template} onClose={() => setSharePopoverOpen(false)} /> : null}
      {sheetMode && savePopoverOpen ? <SaveSheet template={template} interactions={interactions} onClose={() => setSavePopoverOpen(false)} onChange={(active) => { if (active) animateIcon("save"); }} /> : null}
      {signInOpen ? <SignInSheet onClose={() => setSignInOpen(false)} /> : null}
      {gateOpen ? <EmailGateSheet template={template} onClose={() => setGateOpen(false)} onSignIn={() => { setGateOpen(false); setSignInOpen(true); }} /> : null}
      {/* This page has no bottom bar, so tablets (768–1032px) get the full top navigation too. */}
      <div className="hidden shrink-0 md:block">
        <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} onTabChange={(tab) => { startNavigationProgress(tabRoute(tab)); router.push(tabRoute(tab)); }} alwaysShowNav />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="w-full px-3 pb-10 pt-2 md:px-5 md:pb-16 lg:px-6">
          <MasonryGrid tiles={tiles} />
        </div>
      </div>

      {galleryTemplate ? <TemplateGallery template={galleryTemplate} onClose={() => setGalleryTemplate(null)} /> : null}
    </main>
  );
}

const COLLAPSED_DESCRIPTION_LINES = 3;
const COLLAPSED_TAG_COUNT = 4;

type DescriptionSearch = { count: number; lo: number; hi: number; done: boolean };

const tagHref = (tag: string) => `/tags/${tag.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

function DetailDescription({ description, tags }: { description: string; tags: string[] }) {
  const textRef = useRef<HTMLParagraphElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [width, setWidth] = useState(0);
  const tokens = useMemo(() => description.split(/\s+/).filter(Boolean), [description]);
  const [search, setSearch] = useState<DescriptionSearch>({ count: tokens.length, lo: 0, hi: tokens.length, done: false });

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const next = Math.round(entries[0]?.contentRect.width ?? 0);
      setWidth((current) => (current === next ? current : next));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Restart the fit search whenever the content or the available width change.
  useLayoutEffect(() => {
    setSearch({ count: tokens.length, lo: 0, hi: tokens.length, done: false });
  }, [tokens, width]);

  // Collapsed: binary-search the most words/tags that still leave "… See more" inside the line limit.
  useLayoutEffect(() => {
    if (expanded || search.done) return;
    const container = textRef.current;
    const toggle = toggleRef.current;
    if (!container || !toggle) return;
    const lineHeight = Number.parseFloat(window.getComputedStyle(container).lineHeight);
    const overflows = toggle.getBoundingClientRect().top - container.getBoundingClientRect().top >= lineHeight * COLLAPSED_DESCRIPTION_LINES;
    const lo = overflows ? search.lo : search.count;
    const hi = overflows ? search.count - 1 : search.hi;
    if (lo >= hi || hi < 0) setSearch({ count: Math.max(0, lo), lo, hi: lo, done: true });
    else setSearch({ count: Math.ceil((lo + hi) / 2), lo, hi, done: false });
  }, [expanded, search]);

  if (!tokens.length && !tags.length) return null;
  const truncated = search.count < tokens.length;
  const showToggle = tokens.length > 0 && (expanded || !search.done || truncated);
  return (
    <div className="mt-1.5">
      {tokens.length ? (
        <p ref={textRef} className="text-[13px] leading-5 text-black/70 min-[900px]:text-base min-[900px]:leading-6 min-[900px]:text-black/65">
          {expanded ? <span className="whitespace-pre-line">{description}</span> : tokens.slice(0, search.count).join(" ")}
          {!expanded && truncated ? "… " : " "}
          {showToggle ? <button ref={toggleRef} type="button" onClick={() => setExpanded((current) => !current)} className="text-[13px] font-semibold text-black min-[900px]:text-base">{expanded ? "Show less" : "Read more"}</button> : null}
        </p>
      ) : null}
      {tags.length ? (
        <div className={`flex flex-wrap gap-1.5 text-xs min-[900px]:text-[11px] ${tokens.length ? "mt-2 min-[900px]:mt-4" : ""}`}>
          {(tagsExpanded ? tags : tags.slice(0, COLLAPSED_TAG_COUNT)).map((tag) => <Link prefetch={false} key={tag} href={tagHref(tag)} className="rounded-lg bg-[#f2f2f2] px-2.5 py-1 text-black/60 min-[900px]:rounded-md min-[900px]:px-2 min-[900px]:py-1 transition hover:bg-[#e9e9e9] hover:text-black">{tag}</Link>)}
          {tags.length > COLLAPSED_TAG_COUNT ? (
            <button type="button" onClick={() => setTagsExpanded((current) => !current)} className="rounded-lg bg-[#f2f2f2] px-2.5 py-1 font-medium text-black/60 min-[900px]:rounded min-[900px]:px-2 min-[900px]:py-0.5 transition hover:bg-[#e9e9e9] hover:text-black">
              {tagsExpanded ? "Show less" : `+${tags.length - COLLAPSED_TAG_COUNT} more`}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

// One white capsule of the bottom navigation: solid, with a soft shadow that lifts it off the page.
const NAV_CAPSULE = "pointer-events-auto rounded-[22px] bg-white shadow-[0_6px_24px_rgba(0,0,0,0.14),0_0_0_1px_rgba(0,0,0,0.05)]";

export function BottomNav({ active, onChange, nowPlaying, subscribed }: { /** Whether the visitor has a plan. Pages that know pass it: those without one get a Subscribe item. */ subscribed?: boolean; active: Tab; onChange: (tab: Tab) => void; nowPlaying?: { story: Story; progress: number; playing: boolean; onOpen: () => void; onTogglePlaying: () => void } }) {
  const dark = active === "stories";
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  // The bar slides away while the page is scrolled down and comes back on the first scroll up, so the crafts get the whole screen.
  // It always stays while search is in use: with the search popup open, and on the search page.
  // Pages scroll inside their own boxes, so scrolling is listened for on the whole document.
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const last = new WeakMap<EventTarget, number>();
    const onScroll = (event: Event) => {
      const target = event.target === document ? document.scrollingElement : event.target;
      if (!(target instanceof Element)) return;
      // Scrolling inside a popup (the search results, a sheet) is not the page moving: the bar stays as it is.
      if (target.closest('[role="dialog"]')) return;
      const top = target.scrollTop;
      const delta = top - (last.get(target) ?? 0);
      last.set(target, top);
      // Sideways rows (filters, strips) and tiny moves are left out.
      if (top < 60 || delta < -6) setHidden(false);
      else if (delta > 6) setHidden(true);
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  }, []);
  const items: { tab: Tab; label: string; icon: NavIconName; /** A page outside the tabs: the item is a plain link to it. */ href?: string; }[] = [
    // Home is the logo beside the capsule.
    { tab: "browse", label: "Categories", icon: "browse" },
    { tab: "search", label: "Search", icon: "search" },
    // The way to the plans, for everyone without one. Left out where the page does not know (so a subscriber is never asked).
    ...(subscribed === false ? [{ tab: "profile" as Tab, label: "Subscribe", icon: "subscribe" as NavIconName, href: "/subscription" }] : []),
    // Subscribers have that place for their library: the page of their collections, liked crafts and downloads.
    ...(subscribed ? [{ tab: "profile" as Tab, label: "Library", icon: "saved" as NavIconName, href: "/saved" }] : []),
    // { tab: "products", label: "Products", icon: "products" },
    { tab: "profile", label: "Profile", icon: "profile" },
  ];

  return (
    <>
    <nav className="mobile-nav" aria-label="Main navigation" data-hidden={hidden && !searchOpen && active !== "search" ? "true" : undefined} data-raised={searchOpen ? "true" : undefined}>
      {/* The logo is the home button, on its own; the other tabs sit in one capsule beside it. A dark ring marks it while home is showing. */}
      <Link prefetch={false} href="/" aria-label="Home" aria-current={active === "templates" && !searchOpen ? "page" : undefined} onNavigate={(event) => { event.preventDefault(); triggerHaptic(10); setSearchOpen(false); onChange("templates"); }} className={`${NAV_CAPSULE} relative block h-[58px] w-[58px] shrink-0 overflow-hidden transition active:scale-95 ${active === "templates" && !searchOpen ? "ring-2 ring-black" : ""}`}>
        <Image src="/icons/icon-192.png" alt="" fill sizes="58px" className="scale-[0.84] object-contain" />
      </Link>
      <div className={`${NAV_CAPSULE} grid min-w-0 max-w-xs flex-1 auto-cols-fr grid-flow-col p-1`}>
        {items.map((item) => {
          // An item that is a plain link (Saved, Subscribe) is the current one while its own page is showing, and then
          // the tab it borrows (Profile) is not.
          // A collection is part of the Saved page.
          const showing = (href?: string) => Boolean(href) && (href === pathname || (href === "/saved" && pathname.startsWith("/collections/")));
          const onLinkedPage = items.some((other) => showing(other.href));
          const current = searchOpen ? item.tab === "search" : item.href ? showing(item.href) : active === item.tab && !onLinkedPage;
          const isNowPlaying = item.tab === "stories" && nowPlaying && active === "stories";
          const itemClassName = `pointer-events-auto flex h-[50px] min-w-0 flex-1 cursor-pointer touch-manipulation select-none flex-col items-center justify-center gap-0.5 rounded-[18px] text-[10px] leading-[12px] tracking-[0.01em] transition-colors active:scale-95 ${current ? "bg-[#f0f0f0] font-semibold text-black" : "font-medium text-neutral-500 hover:text-black"}`;

          if (isNowPlaying) {
            return (
              <div
                key={item.tab}
                id="story-nav-anchor"
                role="button"
                tabIndex={0}
                onClick={() => { triggerHaptic(10); nowPlaying.onOpen(); }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter" && event.key !== " ") return;
                  event.preventDefault();
                  triggerHaptic(10);
                  nowPlaying.onOpen();
                }}
                aria-label={`Open ${nowPlaying.story.title}`}
                aria-current={active === item.tab ? "page" : undefined}
                className={itemClassName}
              >
                <StoryThumbnailIcon
                  story={nowPlaying.story}
                  progress={nowPlaying.progress}
                  playing={nowPlaying.playing}
                  dark={dark}
                  onTogglePlaying={() => {
                    triggerHaptic(10);
                    nowPlaying.onTogglePlaying();
                  }}
                />
              </div>
            );
          }

          return (
            <Link prefetch={false}
              key={item.label}
              href={item.href ?? tabRoute(item.tab)}
              // A real link (long-press, open in new tab, prefetch); normal taps go through the app's tab switch.
              onNavigate={(event) => {
                triggerHaptic(10);
                if (item.href) { setSearchOpen(false); startNavigationProgress(item.href); return; }
                event.preventDefault();
                // Search opens the same popup as the search field, over the page the person is on.
                if (item.tab === "search") setSearchOpen(true);
                // Going to another tab from the open search popup closes it.
                else { setSearchOpen(false); onChange(item.tab); }
              }}
              aria-current={current ? "page" : undefined}
              className={itemClassName}
            >
              {/* Subscribers get the Pro mark on their profile tab, as on the profile button of the top bar. */}
              <span className="relative">
                <NavIcon name={item.icon} active={active === item.tab} dark={dark} />
                {subscribed && item.icon === "profile" ? <ProBadge small className="absolute -right-4 -top-1.5" /> : null}
              </span>
              <span className="truncate">{item.label}{subscribed && item.icon === "profile" ? <span className="sr-only">, Pro member</span> : null}</span>
            </Link>
          );
        })}
      </div>
    </nav>
    {searchOpen ? <LazySearchDialog open onOpenChange={setSearchOpen} /> : null}
    </>
  );
}

type NavIconName = "templates" | "browse" | "search" | "stories" | "products" | "profile" | "subscribe" | "saved";

function NavIcon({ name }: { name: NavIconName; active: boolean; dark: boolean }) {
  const Icon = name === "templates"
    ? HomeIcon
    : name === "browse"
      ? CategoriesIcon
      : name === "search"
        ? SearchIcon
        : name === "stories"
          ? MoonIcon
          : name === "products"
            ? CraftShapesIcon
            : name === "subscribe"
              ? CrownIcon
              : name === "saved"
                ? SavedIcon
              : ProfileIcon;

  // The colour comes from the nav item: black for the page being looked at, a little faded for the others.
  return <Icon className="h-6 w-6" />;
}

function StoryThumbnailIcon({ story, progress, playing, dark, onTogglePlaying }: { story: Story; progress: number; playing: boolean; dark: boolean; onTogglePlaying: () => void }) {
  const size = 32;
  const strokeWidth = 2;
  const cornerRadius = 9;
  const color = "#ffffff";
  const track = "rgba(255,255,255,0.3)";
  const fraction = story.duration > 0 ? Math.min(Math.max(progress / story.duration, 0), 1) : 0;

  return (
    <span className="relative flex shrink-0 items-center justify-center" style={{ height: size, width: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0" aria-hidden="true">
        <rect
          x={strokeWidth / 2}
          y={strokeWidth / 2}
          width={size - strokeWidth}
          height={size - strokeWidth}
          rx={cornerRadius}
          fill="none"
          stroke={track}
          strokeWidth={strokeWidth}
        />
        <rect
          x={strokeWidth / 2}
          y={strokeWidth / 2}
          width={size - strokeWidth}
          height={size - strokeWidth}
          rx={cornerRadius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={100}
          strokeDashoffset={100 - fraction * 100}
          style={{ transition: "stroke-dashoffset 1s linear" }}
        />
      </svg>
      <span className="relative h-7 w-7 overflow-hidden rounded-lg">
        <StoryArtwork story={story} className="absolute inset-0" />
        <span className="absolute inset-0 bg-black/25" aria-hidden="true" />
        <button
          type="button"
          aria-label={playing ? "Pause" : "Play"}
          onClick={(event) => {
            event.stopPropagation();
            onTogglePlaying();
          }}
          className="absolute inset-0 flex items-center justify-center"
        >
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-black">
            {playing ? <Pause className="h-2.5 w-2.5" fill="currentColor" /> : <Play className="ml-0.5 h-2.5 w-2.5" fill="currentColor" />}
          </span>
        </button>
      </span>
    </span>
  );
}

/**
 * One group of crafts (a category, a collection) as a neat deck: a square picture of its first craft, with the plain
 * edges of two more cards showing above it, and its name and size written underneath. The same card everywhere.
 */
export function DeckCard({ href, picture, name, caption, eager = false, empty }: { href: string; picture?: string; name: string; caption?: string; eager?: boolean; /** Shown in place of the picture when there is none. */ empty?: ReactNode }) {
  return (
    <Link prefetch={false} href={href} onClick={() => startNavigationProgress(href)} className="group block min-w-0 text-left transition active:scale-[0.98]">
      <span className="relative block pt-3.5">
        {/* The two cards behind: each a little narrower and higher, so only their top edges show. */}
        <span aria-hidden="true" className="absolute inset-x-[14%] top-0 h-10 rounded-t-[14px] bg-[#ebe8e3] transition-transform duration-200 group-hover:-translate-y-0.5" />
        <span aria-hidden="true" className="absolute inset-x-[7%] top-[7px] h-10 rounded-t-[16px] bg-[#dcd8d2]" />
        <span className="relative block aspect-square overflow-hidden rounded-[20px] bg-[#f2eee8]">
          {picture ? <Image src={picture} alt="" fill sizes="(max-width: 639px) 50vw, 240px" loading={eager ? "eager" : "lazy"} className="object-cover" /> : <span className="absolute inset-0 flex items-center justify-center text-black/30">{empty}</span>}
        </span>
      </span>
      <span className="mt-2.5 block truncate px-0.5 text-[15px] font-semibold leading-tight">{name}</span>
      {caption ? <span className="mt-0.5 block px-0.5 text-xs text-black/55">{caption}</span> : null}
    </Link>
  );
}

/** A person's collections, each as the same deck card as a category. */
export function CollectionsGrid({ interactions }: { interactions: TemplateInteractions }) {
  const collections = interactions.collections.filter((collection) => collection.templateIds.length > 0);
  // Collection covers: the picture of the first craft of each, read straight from the database.
  const previewIds = useMemo(() => [...new Set(interactions.collections.flatMap((collection) => collection.templateIds.slice(0, 1)))], [interactions.collections]);
  const [previewImages, setPreviewImages] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!previewIds.length) return;
    let active = true;
    void loadSupabase().then(async (supabase) => {
      const { data }: { data: Array<{ id: string; thumbnail_path: string | null }> | null } = await supabase.from("templates").select("id, thumbnail_path").in("id", previewIds.slice(0, 100));
      if (!active) return;
      setPreviewImages(Object.fromEntries((data ?? []).flatMap(({ id, thumbnail_path: path }) => (path
        ? [[id, path.startsWith("/lvo-files/") ? `/api/dropbox/content?path=${encodeURIComponent(path)}` : supabase.storage.from("template-media").getPublicUrl(path).data.publicUrl]]
        : []))));
    });
    return () => { active = false; };
  }, [previewIds]);

  if (!collections.length) {
    return (
      <div className="flex flex-col items-center rounded-2xl bg-[#f2f2f2] px-5 py-10 text-center">
        <p className="text-sm font-medium text-black/60">No saved crafts yet</p>
        <p className="mt-1 text-xs text-black/55">They’ll appear here when you save one.</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:gap-x-5 lg:grid-cols-4 xl:grid-cols-6">
      {collections.map((collection, position) => (
        <DeckCard key={collection.id} href={`/collections/${collection.id}`} picture={previewImages[collection.templateIds[0]]} name={collection.name} caption={`${collection.templateIds.length} ${collection.templateIds.length === 1 ? "craft" : "crafts"}`} eager={position < 6} empty={<Bookmark className="h-7 w-7" />} />
      ))}
    </div>
  );
}

function ProfileScreen({ interactions, subscribed = false, canAddTemplates = false, isAdmin = false, onTabChange, parentName = "", subscription = null, profileKids = [] }: { interactions: TemplateInteractions; subscribed?: boolean; canAddTemplates?: boolean; isAdmin?: boolean; activeTab?: Tab; onTabChange?: (tab: Tab) => void; parentName?: string; subscription?: SubscriptionSummary | null; profileKids?: ProfileKidSummary[] }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>();
  const collectionCount = interactions.collections.filter((collection) => collection.templateIds.length > 0).length;

  useEffect(() => {
    let active = true;
    let stop: (() => void) | undefined;
    void loadSupabase().then((supabase) => {
      if (!active) return;
      // Reports the current session straight away, then any change.
      const { data: listener } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, nextSession: Session | null) => {
        if (nextSession?.user) setUser(nextSession.user);
        else router.replace("/login");
      });
      stop = () => listener.subscription.unsubscribe();
    });
    return () => {
      active = false;
      stop?.();
    };
  }, [router]);

  if (!user) return <section className="h-full bg-white" aria-label="Loading profile" />;

  const displayName = parentName || (typeof user.user_metadata.full_name === "string"
    ? user.user_metadata.full_name
    : typeof user.user_metadata.name === "string"
      ? user.user_metadata.name
      : user.email?.split("@")[0] || "Your account");
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
  const subscriptionPlan = subscription ? PLAN_DETAILS[subscription.planId] : null;
  const subscriptionDate = subscription?.currentPeriodEnd
    ? new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(subscription.currentPeriodEnd))
    : null;
  const subscriptionAmount = subscription
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: subscription.currency, maximumFractionDigits: 2 }).format(subscription.amount / 100)
    : null;
  const subscriptionStatus = subscription?.cancelAtPeriodEnd
    ? subscriptionDate ? `Ending · ${subscriptionDate}` : "Ending"
    : subscription?.status === "completed" && subscription.billingType === "one_time"
      ? "Lifetime"
      : subscription ? subscriptionDate ? `Active · Renews ${subscriptionDate}` : "Active" : subscribed ? "Active" : "Inactive";
  const subscriptionStatusTone = !subscription
    ? subscribed ? "bg-emerald-100 text-emerald-700" : "bg-black/[0.06] text-black/55"
    : subscription.cancelAtPeriodEnd
      ? "bg-red-100 text-red-700"
      : subscription.billingType === "one_time"
        ? "bg-blue-100 text-blue-700"
        : "bg-emerald-100 text-emerald-700";

  const signOut = async () => {
    const supabase = await loadSupabase();
    // This device only: the account's other device stays signed in.
    await supabase.auth.signOut({ scope: "local" });
    router.replace("/login");
    router.refresh();
  };

  return (
    <section className="flex h-full w-full flex-col bg-white text-black">
      {/* No top bar here. Desktop has no bottom bar either, so it gets a way back home. */}
      <div className="hidden shrink-0 px-5 pt-3 min-[1033px]:block">
        <BackButton label="Back to home" onClick={() => (onTabChange ? onTabChange("templates") : router.push("/"))} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-24 pt-[calc(8px+env(safe-area-inset-top))]">
      <div className="mx-auto mt-4 w-full max-w-none whitespace-nowrap min-[1033px]:max-w-3xl">
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <div aria-hidden="true" className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-brand text-xl font-semibold text-white">{initials || "U"}</div>
          {subscribed ? (
            <button type="button" aria-label="Manage subscription" onClick={() => router.push("/subscription/manage")} className="absolute -right-1 -top-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#f2f2f2] text-black transition active:scale-90">
              <CrownIcon className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{displayName}</h1>
            {subscribed ? <ProBadge /> : null}
          </div>
          <p className="mt-1 truncate text-sm text-black/55">{user.email}</p>
        </div>
      </div>

      {subscribed ? null : (
        <div className="mt-6 space-y-2">
          <FreeDownloadsLeft />
        <Link prefetch={false} href="/subscription" onClick={() => startNavigationProgress("/subscription")} className="flex items-center gap-3 whitespace-normal rounded-2xl bg-brand p-4 text-white transition active:scale-[0.98]">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20"><CrownIcon className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold leading-tight">Go unlimited</span>
            <span className="mt-0.5 block text-xs text-white/90">Every craft, unlimited downloads and printing.</span>
          </span>
          <span className="shrink-0 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-brand">See plans</span>
        </Link>
        </div>
      )}
      <div className={`${subscribed ? "mt-6" : "mt-2"} space-y-2`}>
        <button type="button" onClick={() => router.push(subscribed ? "/subscription/manage" : "/subscription")} className="flex w-full items-start gap-3 rounded-2xl bg-[#f2f2f2] p-4 text-left transition active:scale-[0.98]">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><CrownIcon className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1 pt-0.5">
            <span className="flex items-center gap-2"><span className="truncate text-sm font-semibold">{subscriptionPlan ? `${subscriptionPlan.name} plan` : "Subscription"}</span><span className={`rounded-md px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${subscriptionStatusTone}`}>{subscriptionStatus}</span></span>
            {subscription ? <span className="mt-1 block text-xs font-medium text-black/60">{subscriptionAmount} · {subscriptionPlan?.period}</span> : <span className="mt-1 block text-xs text-black/55">Choose a plan to unlock all templates</span>}
          </span>
          <ChevronRight className="mt-3.5 h-4 w-4 shrink-0 text-black/30" />
        </button>
        <button type="button" onClick={() => router.push("/kids")} className="flex w-full items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 text-left transition active:scale-[0.98]">
          {profileKids.length ? <span className="flex shrink-0 -space-x-2">{profileKids.slice(0, 3).map((kid) => <span key={kid.id} className="rounded-full border-2 border-[#f2f2f2] bg-white"><KidAvatar avatar={kid.avatar} size={36} /></span>)}{profileKids.length > 3 ? <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#f2f2f2] bg-black text-[10px] font-semibold text-white">+{profileKids.length - 3}</span> : null}</span> : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><UserRound className="h-5 w-5" /></span>}
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Manage kids</span><span className="mt-1 block truncate text-xs text-black/55">{profileKids.length ? profileKids.map((kid) => kid.name).join(", ") : "No kids added"}</span></span>
          <ChevronRight className="h-4 w-4 shrink-0 text-black/30" />
        </button>
        {canAddTemplates ? (
          <button type="button" onClick={() => router.push("/templates/manage")} className="flex w-full items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 text-left transition active:scale-[0.98]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><LayoutGrid className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Manage templates</span><span className="mt-1 block truncate text-xs text-black/55">Edit templates you&apos;ve added</span></span>
            <ChevronRight className="h-4 w-4 shrink-0 text-black/30" />
          </button>
        ) : null}
        {canAddTemplates ? (
          <button type="button" onClick={() => router.push("/templates/categories")} className="flex w-full items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 text-left transition active:scale-[0.98]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><Shapes className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Manage categories</span><span className="mt-1 block truncate text-xs text-black/55">Add, rename and order categories</span></span>
            <ChevronRight className="h-4 w-4 shrink-0 text-black/30" />
          </button>
        ) : null}
        {SEARCH_ALERTS_ENABLED ? <SearchAlerts /> : null}
        {isAdmin ? (
          <button type="button" onClick={() => router.push("/templates/search-insights")} className="flex w-full items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 text-left transition active:scale-[0.98]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><Search className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">What people search</span><span className="mt-1 block truncate text-xs text-black/55">Popular and missing searches</span></span>
            <ChevronRight className="h-4 w-4 shrink-0 text-black/30" />
          </button>
        ) : null}
        {isAdmin ? (
          <button type="button" onClick={() => router.push("/templates/instagram")} className="flex w-full items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 text-left transition active:scale-[0.98]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><InstagramGlyph className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Instagram subscribers</span><span className="mt-1 block truncate text-xs text-black/55">Approve requests and monthly renewals</span></span>
            <ChevronRight className="h-4 w-4 shrink-0 text-black/30" />
          </button>
        ) : null}
        {isAdmin ? (
          <button type="button" onClick={() => router.push("/templates/sets")} className="flex w-full items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 text-left transition active:scale-[0.98]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><LayoutGrid className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Sets</span><span className="mt-1 block truncate text-xs text-black/55">Group crafts and offer the whole set to download</span></span>
            <ChevronRight className="h-4 w-4 shrink-0 text-black/30" />
          </button>
        ) : null}
        {isAdmin ? (
          <button type="button" onClick={() => router.push("/templates/redirects")} className="flex w-full items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 text-left transition active:scale-[0.98]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><ArrowLeftRight className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Redirects</span><span className="mt-1 block truncate text-xs text-black/55">Old links that point to new ones</span></span>
            <ChevronRight className="h-4 w-4 shrink-0 text-black/30" />
          </button>
        ) : null}
        {isAdmin ? (
          <button type="button" onClick={() => router.push("/templates/affiliate-products")} className="flex w-full items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 text-left transition active:scale-[0.98]">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><Share2 className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Affiliate products</span><span className="mt-1 block truncate text-xs text-black/55">Add and manage shop picks</span></span>
            <ChevronRight className="h-4 w-4 shrink-0 text-black/30" />
          </button>
        ) : null}
      </div>

      {/* Collections and liked crafts have a page of their own. */}
      <Link prefetch={false} href="/saved" onClick={() => startNavigationProgress("/saved")} className="mt-5 flex w-full items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 text-left transition active:scale-[0.98]">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><Bookmark className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Saved and liked</span>
          <span className="mt-1 block truncate text-xs text-black/55">{collectionCount} {collectionCount === 1 ? "collection" : "collections"} · {interactions.liked.size} liked</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-black/30" />
      </Link>

      <Link prefetch={false} href="/saved?tab=downloads" onClick={() => startNavigationProgress("/saved?tab=downloads")} className="mt-2 flex w-full items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 text-left transition active:scale-[0.98]">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><Download className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Downloads</span>
          <span className="mt-1 block truncate text-xs text-black/55">Crafts you downloaded, to get or print again</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-black/30" />
      </Link>

      <div className="mt-10 space-y-2">
        <Link prefetch={false} href="/devices" className="flex h-11 w-full items-center justify-center rounded-xl bg-[#f2f2f2] text-sm font-semibold transition active:scale-[0.98]">Your devices</Link>
        <button type="button" onClick={signOut} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#f2f2f2] text-sm font-semibold text-red-600 transition active:scale-[0.98]"><LogOut className="h-4 w-4" /> Sign out</button>
      </div>
      </div>
      </div>
    </section>
  );
}

function DetailVideoPlayer({ template, active }: { template: Template; active: boolean }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const youtubeContainerRef = useRef<HTMLDivElement | null>(null);
  const speedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gestureStartRef = useRef({ x: 0, y: 0 });
  const suppressTapRef = useRef(false);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(active);
  const [youtubeCurrentTime, setYoutubeCurrentTime] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speeding, setSpeeding] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<number | null>(null);
  const videoSrc = template.videoSrc;
  const videoEmbedUrl = template.videoEmbedUrl;
  const embed = useMemo(() => (videoEmbedUrl ? parseVideoEmbedUrl(videoEmbedUrl) : null), [videoEmbedUrl]);
  const hasMedia = Boolean(embed) || Boolean(videoSrc);
  const previewImage = template.thumbnailUrl ?? template.galleryImages[0];
  const showsVisual = hasMedia || Boolean(previewImage);

  const youtube = useEmbedPlayer(youtubeContainerRef, embed, muted);
  const playing = embed ? youtube.playing : videoPlaying;
  const duration = embed ? youtube.duration : videoDuration;
  // Embeds report their real ratio once loaded; until then guess from the link type.
  const frameRatio = aspectRatio ?? (embed ? youtube.aspectRatio ?? embedFallbackRatio(embed) : null);
  const currentTime = embed ? youtubeCurrentTime : videoCurrentTime;

  // Browsers block unmuted autoplay until the user interacts with the page. When that
  // happens, fall back to muted playback and show the muted state so the viewer can tap to unmute.
  const playVideo = useCallback((video: HTMLVideoElement) => {
    video.play().catch((error: unknown) => {
      if ((error as { name?: string }).name !== "NotAllowedError" || video.muted) return;
      video.muted = true;
      setMuted(true);
      video.play().catch(() => undefined);
    });
  }, []);

  useEffect(() => {
    if (embed) return;
    const video = videoRef.current;
    if (!video) return;
    video.muted = muted;
    if (!active) {
      video.pause();
      return;
    }

    playVideo(video);
  }, [active, muted, embed, playVideo]);

  const { ready: youtubeReady, play: youtubePlay, pause: youtubePause, getCurrentTime: youtubeGetCurrentTime } = youtube;

  // Deliberately depends only on the stable play/pause functions, not the
  // whole `youtube` object: that object's identity also changes whenever
  // `playing` changes, which would re-run this on every manual pause/play
  // and immediately re-force playback to match `active` (still true).
  useEffect(() => {
    if (!embed || !youtubeReady) return;
    if (!active) {
      youtubePause();
      return;
    }
    youtubePlay();
  }, [active, embed, youtubeReady, youtubePlay, youtubePause]);

  useEffect(() => {
    if (!active) return;
    const resumePlayback = () => {
      if (document.visibilityState !== "visible") return;
      if (embed) youtubePlay();
      else videoRef.current?.play().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", resumePlayback);
    return () => document.removeEventListener("visibilitychange", resumePlayback);
  }, [active, embed, youtubePlay]);

  useEffect(() => {
    if (!embed || !playing) return;
    const interval = setInterval(() => setYoutubeCurrentTime(youtubeGetCurrentTime()), 250);
    return () => clearInterval(interval);
  }, [embed, playing, youtubeGetCurrentTime]);

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds)) return "0:00";
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;
  };

  const clearSpeedTimer = () => {
    if (speedTimerRef.current) clearTimeout(speedTimerRef.current);
    speedTimerRef.current = null;
  };

  const stopSpeeding = () => {
    clearSpeedTimer();
    if (embed) youtube.setPlaybackRate(1);
    else if (videoRef.current) videoRef.current.playbackRate = 1;
    setSpeeding(false);
  };

  const seekPercent = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const togglePlayback = () => {
    if (!hasMedia) return;
    if (embed) {
      if (playing) youtube.pause();
      else youtube.play();
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) video.play().catch(() => undefined);
    else video.pause();
  };

  return (
    <div
      className={`relative w-full bg-[#f2f2f2] min-[900px]:h-full min-[900px]:![aspect-ratio:auto] ${showsVisual && !frameRatio ? "aspect-[9/16]" : ""}`}
      style={frameRatio ? { aspectRatio: String(frameRatio) } : undefined}
    >
      {embed ? (
        <>
          {/* The feature image stays visible until the embed is actually playing, so nothing is blank while it loads. */}
          {previewImage ? (
            <Image
              src={previewImage}
              alt=""
              fill
              sizes="(min-width: 1024px) 600px, 100vw"
              className="object-contain"
              preload
            />
          ) : null}
          <div
            ref={youtubeContainerRef}
            className="absolute inset-0 h-full w-full overflow-hidden transition-opacity duration-300"
            style={{ opacity: previewImage && !youtube.playing ? 0 : 1 }}
          />
        </>
      ) : videoSrc ? (
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full object-contain"
          src={videoSrc}
          autoPlay={active}
          muted={muted}
          loop
          playsInline
          preload={active ? "auto" : "metadata"}
          disablePictureInPicture
          onPlay={() => setVideoPlaying(true)}
          onPause={() => setVideoPlaying(false)}
          onCanPlay={(event) => { if (active) playVideo(event.currentTarget); }}
          onLoadedData={(event) => { if (active) playVideo(event.currentTarget); }}
          onLoadedMetadata={(event) => {
            const video = event.currentTarget;
            setVideoDuration(video.duration || 0);
            if (video.videoWidth && video.videoHeight) setAspectRatio(video.videoWidth / video.videoHeight);
          }}
          onDurationChange={(event) => setVideoDuration(event.currentTarget.duration || 0)}
          onTimeUpdate={(event) => setVideoCurrentTime(event.currentTarget.currentTime)}
        />
      ) : previewImage ? (
        <Image
          src={previewImage}
          alt=""
          fill
          sizes="(min-width: 1024px) 600px, 100vw"
          className="object-contain"
          preload
          onLoad={(event) => {
            const image = event.currentTarget;
            if (image.naturalWidth && image.naturalHeight) setAspectRatio(image.naturalWidth / image.naturalHeight);
          }}
        />
      ) : null}
      <div
        className="absolute inset-0"
        onPointerDown={(event) => {
          gestureStartRef.current = { x: event.clientX, y: event.clientY };
          suppressTapRef.current = false;
          clearSpeedTimer();
          if (!hasMedia) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (event.clientX < rect.left + rect.width / 2) return;
          speedTimerRef.current = setTimeout(() => {
            suppressTapRef.current = true;
            if (embed) {
              youtube.setPlaybackRate(2);
            } else if (videoRef.current) {
              videoRef.current.playbackRate = 2;
              videoRef.current.play().catch(() => undefined);
            }
            setSpeeding(true);
            triggerHaptic(12);
          }, 350);
        }}
        onPointerMove={(event) => {
          const distance = Math.hypot(event.clientX - gestureStartRef.current.x, event.clientY - gestureStartRef.current.y);
          if (distance > 12 && !speeding) {
            suppressTapRef.current = true;
            clearSpeedTimer();
          }
        }}
        onPointerUp={() => {
          clearSpeedTimer();
          if (speeding) stopSpeeding();
        }}
        onPointerCancel={stopSpeeding}
        onClick={() => {
          if (suppressTapRef.current) {
            suppressTapRef.current = false;
            return;
          }
          togglePlayback();
        }}
      />
      {speeding ? (
        <div className="pointer-events-none absolute right-5 top-5 z-20 flex items-center gap-2 rounded-full bg-black/65 px-4 py-2 text-sm font-semibold text-white backdrop-blur">
          <FastForward className="h-5 w-5" fill="currentColor" /> 2×
        </div>
      ) : null}
      {!playing && active && hasMedia ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-black/55 text-white backdrop-blur"><Play className="ml-1 h-7 w-7" fill="currentColor" /></span>
        </div>
      ) : null}
      {hasMedia ? (
        <>
          <button
            type="button"
            aria-label={muted ? "Unmute video" : "Mute video"}
            onClick={() => setMuted((current) => !current)}
            className="absolute bottom-4 right-3 z-10 flex h-14 w-14 touch-manipulation items-center justify-center rounded-2xl bg-black/20 text-white backdrop-blur-xl transition active:scale-95 hover:bg-black/30 min-[900px]:right-4"
          >
            {muted ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
          </button>
          {scrubbing ? (
            <p aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-8 z-10 text-center text-lg font-semibold tabular-nums text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)]">
              {formatTime(currentTime)}<span className="text-white/65"> / {formatTime(duration)}</span>
            </p>
          ) : null}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/50 to-transparent" />
          {/* A thin line on the bottom edge that thickens while dragging. The touch area is 40px tall, so it is easy to grab. */}
          <div className="absolute inset-x-0 bottom-0 z-[9] h-10">
            <input
              type="range"
              aria-label={`Seek ${template.name}`}
              aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
              min={0}
              max={duration || 0}
              step="0.01"
              value={Math.min(currentTime, duration || 0)}
              onChange={(event) => {
                const nextTime = Number(event.target.value);
                if (embed) {
                  youtube.seekTo(nextTime);
                  setYoutubeCurrentTime(nextTime);
                } else if (videoRef.current) {
                  videoRef.current.currentTime = nextTime;
                  setVideoCurrentTime(nextTime);
                }
              }}
              // pan-y: sideways drags seek, while vertical swipes still scroll the page.
              onPointerDown={() => setScrubbing(true)}
              onPointerUp={() => setScrubbing(false)}
              onPointerCancel={() => setScrubbing(false)}
              className="peer absolute inset-0 m-0 h-full w-full cursor-pointer touch-pan-y opacity-0"
            />
            <div className={`pointer-events-none absolute inset-x-0 bottom-0 bg-white/35 transition-[height] duration-150 peer-focus-visible:h-2 ${scrubbing ? "h-2" : "h-1 peer-hover:h-1.5"}`}>
              <div className="h-full bg-white" style={{ width: `${seekPercent}%` }} />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

function subscribeToHoverCapability(onChange: () => void) {
  const query = window.matchMedia("(hover: hover)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function ReelMedia({ template, eager = false, lead = false, hovered = false }: { template: Template; eager?: boolean; lead?: boolean; hovered?: boolean }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const youtubeContainerRef = useRef<HTMLDivElement | null>(null);
  // Cards are images. A player is only loaded once one is wanted, and dropped when it no longer is.
  const [shouldLoad, setShouldLoad] = useState(false);
  // The feed fills its CSS columns top to bottom, so the cards across the top of the screen aren't simply
  // the first few in the list. Each card checks whether it's on screen when it first appears, and only
  // those load eagerly (they're often the Largest Contentful Paint); the rest stay lazy.
  const [onScreenAtStart, setOnScreenAtStart] = useState(false);
  const loadEagerly = eager || onScreenAtStart;
  // Pictures further down wait until the page has loaded (or the visitor moves), leaving the line to the first screen.
  const pageSettled = useSyncExternalStore(subscribeToPageSettled, isPageSettled, () => false);
  const showImage = loadEagerly || pageSettled;
  const attachContainer = useCallback((element: HTMLDivElement | null) => {
    containerRef.current = element;
    if (!element || eager) return;
    const rect = element.getBoundingClientRect();
    if (rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth) setOnScreenAtStart(true);
  }, [eager]);
  const videoSrc = template.videoSrc;
  const videoEmbedUrl = template.videoEmbedUrl;
  const embed = useMemo(() => (videoEmbedUrl ? parseVideoEmbedUrl(videoEmbedUrl) : null), [videoEmbedUrl]);
  const hasVideo = Boolean(embed) || Boolean(videoSrc);
  const { play: youtubePlay, pause: youtubePause, ready: youtubeReady, playing: youtubeStarted } = useEmbedPlayer(youtubeContainerRef, shouldLoad ? embed : null, true, true);
  const intersectingRef = useRef(false);
  const [inView, setInView] = useState(false);
  const embedThumbnail = useEmbedThumbnail(embed, inView && !(template.thumbnailUrl ?? template.galleryImages[0]));
  const [playingVideoSrc, setPlayingVideoSrc] = useState<string | null>(null);
  const canHover = useSyncExternalStore(subscribeToHoverCapability, () => window.matchMedia("(hover: hover)").matches, () => true);

  useEffect(() => {
    const target = containerRef.current;
    if (!target || !hasVideo) return;

    const observer = new IntersectionObserver(([entry]) => {
      intersectingRef.current = entry.isIntersecting;
      setInView(entry.isIntersecting);
    }, { threshold: 0.01 });
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasVideo]);

  // With a mouse, a video loads for the card being hovered. On touch screens it loads for cards that have settled
  // on screen, two at most (see player-slots), and not at all if the visitor asked to save data.
  // On touch screens nothing loads until the visitor has touched or scrolled the page: videos starting by
  // themselves while the page is still loading slowed the first paint and used megabytes of mobile data.
  const interacted = useSyncExternalStore(subscribeToInteraction, hasInteracted, () => false);
  const wanted = hasVideo && inView && (canHover ? hovered : interacted);
  const [slot] = useState<PlayerSlot>(() => ({ grant: () => setShouldLoad(true), revoke: () => setShouldLoad(false) }));
  useEffect(() => {
    if (!wanted) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!canHover && (saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    // Just long enough that moving the mouse across the page doesn't start every card it crosses.
    const timer = setTimeout(() => requestPlayer(slot, canHover), canHover ? 60 : 900);
    return () => clearTimeout(timer);
  }, [wanted, canHover, slot]);
  // Given up once the card leaves the screen (or the page).
  useEffect(() => {
    if (!inView) return;
    return () => releasePlayer(slot);
  }, [inView, slot]);

  const isVimeo = embed?.provider === "vimeo";
  useEffect(() => {
    if (!isVimeo || !inView || !canHover || !interacted) return;
    const timer = setTimeout(warmUpVimeo, 1200);
    return () => clearTimeout(timer);
  }, [isVimeo, inView, canHover, interacted]);

  useEffect(() => {
    if (embed) {
      if (!youtubeReady) return;
      if (wanted) youtubePlay();
      else youtubePause();
    } else if (wanted) videoRef.current?.play().catch(() => undefined);
    else videoRef.current?.pause();
  }, [embed, youtubeReady, wanted, shouldLoad, youtubePlay, youtubePause]);

  const showingVideo = wanted && (embed ? youtubeStarted : shouldLoad && playingVideoSrc === videoSrc);
  // Touch cards load quietly; with a mouse someone is waiting, so it shows that something is happening.
  // It stops after 8 seconds, so a video that can't load doesn't look as if it's about to.
  const waiting = canHover && wanted && !showingVideo;
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setGaveUp(true), 8000);
    return () => {
      clearTimeout(timer);
      setGaveUp(false);
    };
  }, [waiting]);
  const showSpinner = waiting && !gaveUp;

  const previewImage = template.thumbnailUrl ?? template.galleryImages[0];

  if (!hasVideo) {
    return (
      <div ref={attachContainer} className="relative w-full bg-black">
        {previewImage && !showImage
          ? <div className="aspect-[3/4] w-full bg-[#f2f2f2]" />
          : previewImage
          ? <Image
              src={previewImage}
              alt=""
              width={900}
              height={1200}
              sizes="(max-width: 639px) 50vw, (max-width: 767px) 33vw, (max-width: 1023px) 25vw, (max-width: 1279px) 17vw, 12vw"
              loading={loadEagerly ? "eager" : "lazy"}
              fetchPriority={lead ? "high" : "auto"}
              className="block h-auto w-full"
            />
          : <div className="aspect-[9/16] w-full bg-[#f2eee8]" />}
      </div>
    );
  }

  return (
    <div ref={attachContainer} className="absolute inset-0 overflow-hidden bg-[#f2eee8]">
      {previewImage && showImage ? <Image src={previewImage} alt="" fill sizes="(max-width: 639px) 50vw, (max-width: 767px) 33vw, (max-width: 1023px) 25vw, (max-width: 1279px) 17vw, 12vw" loading={loadEagerly ? "eager" : "lazy"} fetchPriority={lead ? "high" : "auto"} className="object-cover" /> : null}
      {embed ? (
        <>
          {embedThumbnail && !previewImage ? <img
            src={embedThumbnail}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          /> : null}
          <div
            ref={youtubeContainerRef}
            className="absolute left-1/2 top-0 h-full -translate-x-1/2 overflow-hidden"
            style={{
              // YouTube fits inside its iframe; widen landscape embeds to crop them to the portrait card.
              width: embed.provider === "youtube" ? `${Math.max(1, embedFallbackRatio(embed) / (9 / 16)) * 100}%` : "100%",
              opacity: showingVideo ? 1 : 0,
              transition: "opacity 200ms ease",
            }}
          />
        </>
      ) : videoSrc ? (
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ opacity: showingVideo ? 1 : 0 }}
          src={shouldLoad ? videoSrc : undefined}
          muted
          loop
          playsInline
          preload="metadata"
          disablePictureInPicture
          onPlaying={() => setPlayingVideoSrc(videoSrc ?? null)}
          onError={() => setPlayingVideoSrc(null)}
          onCanPlay={(event) => { if (intersectingRef.current) event.currentTarget.play().catch(() => undefined); }}
        />
      ) : null}
      {/* A plain play mark for mouse users: it says "video" (a preview starts on hover), circles while one is on its way, and steps aside once it plays.
          Touch screens have no mark: a tap opens the craft, and its video plays there. */}
      {canHover ? (
        <span aria-hidden="true" className={`pointer-events-none absolute left-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-md transition-opacity duration-200 ${showingVideo ? "opacity-0" : "opacity-100"}`}>
          {showSpinner ? <span className="absolute inset-0 animate-spin rounded-full border-2 border-white/25 border-t-white" /> : null}
          <Play className="ml-px h-2.5 w-2.5" fill="currentColor" strokeWidth={0} />
        </span>
      ) : null}
    </div>
  );
}

// Retained so the artwork fallback can be restored after video-only testing.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function Motif({ template }: { template: Template }) {
  const common = "absolute rounded-full";
  if (template.motif === "flowers") {
    return (
      <>
        <div className={`${common} left-[18%] top-[18%] h-24 w-24 bg-white/72`} />
        <div className={`${common} left-[24%] top-[24%] h-16 w-16 bg-[rgba(186,120,104,0.32)]`} />
        <div className={`${common} left-[57%] top-[28%] h-32 w-32 bg-white/60`} />
        <div className={`${common} left-[62%] top-[34%] h-20 w-20 bg-[rgba(124,93,80,0.24)]`} />
        <div className="absolute bottom-[12%] left-[20%] h-44 w-44 rounded-[48px] bg-white/38 rotate-[-14deg]" />
      </>
    );
  }
  if (template.motif === "lantern") {
    return (
      <>
        <div className="absolute left-[50%] top-[16%] h-[62%] w-[26%] -translate-x-1/2 rounded-[44px] bg-white/62" />
        <div className="absolute left-[50%] top-[24%] h-[44%] w-[14%] -translate-x-1/2 rounded-full bg-[rgba(122,95,73,0.18)]" />
        <div className="absolute bottom-[16%] left-[50%] h-20 w-20 -translate-x-1/2 rounded-full border border-white/50" />
      </>
    );
  }
  if (template.motif === "origami") {
    return (
      <>
        <div className="absolute left-[25%] top-[26%] h-36 w-36 rotate-45 rounded-[30px] bg-white/64" />
        <div className="absolute left-[45%] top-[40%] h-28 w-28 rotate-12 rounded-[24px] bg-[rgba(122,141,159,0.24)]" />
        <div className="absolute right-[20%] top-[22%] h-32 w-32 -rotate-12 rounded-[34px] bg-white/45" />
      </>
    );
  }
  if (template.motif === "card") {
    return (
      <>
        <div className="absolute left-[18%] top-[18%] h-[60%] w-[64%] rounded-[32px] bg-white/60 shadow-[0_20px_50px_rgba(0,0,0,0.06)]" />
        <div className="absolute left-[24%] top-[28%] h-24 w-24 rounded-[28px] bg-[rgba(201,162,157,0.25)]" />
        <div className="absolute right-[24%] top-[38%] h-24 w-24 rounded-full bg-[rgba(117,104,101,0.16)]" />
      </>
    );
  }
  if (template.motif === "wreath") {
    return (
      <>
        <div className="absolute left-1/2 top-[18%] h-[58%] w-[58%] -translate-x-1/2 rounded-full border-[28px] border-white/62" />
        <div className="absolute left-1/2 top-[28%] h-[38%] w-[38%] -translate-x-1/2 rounded-full bg-[rgba(169,188,147,0.2)]" />
      </>
    );
  }
  if (template.motif === "clay") {
    return (
      <>
        <div className="absolute left-[23%] top-[26%] h-[42%] w-[54%] rounded-[44px] bg-white/56 shadow-[0_22px_50px_rgba(0,0,0,0.06)]" />
        <div className="absolute left-[32%] top-[38%] h-[18%] w-[36%] rounded-[28px] bg-[rgba(132,110,96,0.16)]" />
      </>
    );
  }
  if (template.motif === "vase") {
    return (
      <>
        <div className="absolute left-1/2 top-[16%] h-[60%] w-[26%] -translate-x-1/2 rounded-[40px] bg-white/64" />
        <div className="absolute left-1/2 top-[34%] h-[18%] w-[18%] -translate-x-1/2 rounded-[24px] bg-[rgba(165,129,103,0.2)]" />
      </>
    );
  }
  return (
    <>
      <div className="absolute left-[18%] top-[32%] h-40 w-40 rounded-[34px] bg-white/62" />
      <div className="absolute right-[18%] top-[24%] h-48 w-24 rounded-[28px] bg-[rgba(127,139,119,0.2)]" />
      <div className="absolute bottom-[16%] left-[46%] h-28 w-28 -translate-x-1/2 rounded-full bg-white/44" />
    </>
  );
}

function CategoryIcon({ name, icon, className = "h-5 w-5 shrink-0" }: { name?: string; icon?: string | null; className?: string }) {
  return <CategoryOutlineIcon name={name} icon={icon} className={className} />;
}

/** "2h 15m" until the next day's free downloads arrive. */
function timeUntil(iso: string) {
  const minutes = Math.max(1, Math.ceil((Date.parse(iso) - Date.now()) / 60_000));
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

/**
 * Navbar meter for free accounts. It says it in words: the number in the tile, then "free downloads left today",
 * with one small dot per download underneath (lit while still left). Tapping it explains the limit.
 */
/** The plan button of the top bar, for everyone without a plan. Today's free downloads are shown on the profile page, not here. */
function PlanButton({ dark = false, className = "flex" }: { dark?: boolean; /** Its display, so a page can leave it out on some screens. */ className?: string }) {
  return (
    <Link prefetch={false} href="/subscription" onClick={() => startNavigationProgress("/subscription")} className={`${className} h-14 shrink-0 items-center justify-center gap-1.5 rounded-[18px] px-5 text-xs font-medium shadow-[0_3px_10px_rgba(0,0,0,0.12)] transition active:scale-95 ${dark ? "bg-white text-black" : "bg-brand text-white"}`}>
      <SubscribeIcon />
      <span className="flex flex-col items-start leading-tight">
        <span>Subscribe</span>
        <span className={`text-[11px] ${dark ? "text-black/60" : "text-white/90"}`}>{PLAN_DETAILS.monthly.price}/mo</span>
      </span>
    </Link>
  );
}

/** On the profile, for signed-in people without a plan: how many of today's free downloads are left, and when more come. */
function FreeDownloadsLeft() {
  const signedIn = useSignedInHint();
  const quota = useDownloadQuota(signedIn);
  if (!signedIn || !quota) return null;
  const { left, limit } = quota;
  const empty = left === 0;
  return (
    <div className={`flex items-center gap-3 rounded-2xl p-4 ${empty ? "bg-[#fff1e0] text-[#7c3d06]" : "bg-[#f2f2f2] text-black"}`}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-xl font-bold ${empty ? "text-[#b45309]" : "text-brand"}`}>{left}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-tight">{empty ? "No free downloads left today" : `Free download${left === 1 ? "" : "s"} left today`}</span>
        <span className="mt-1 block text-xs opacity-70">{empty ? `${limit} more in ${timeUntil(quota.resetsAt)}` : `${limit} every day · resets in ${timeUntil(quota.resetsAt)}`}</span>
      </span>
      <span aria-hidden="true" className="flex shrink-0 gap-1">
        {Array.from({ length: limit }, (_, index) => <span key={index} className={`h-2 w-2 rounded-full ${index < left ? "bg-brand" : empty ? "bg-[#b45309]/25" : "bg-black/12"}`} />)}
      </span>
    </div>
  );
}

function SubscribeIcon() {
  return <CrownIcon className="h-5 w-5 shrink-0" />;
}

export default AppShell;
