"use client";

import { track } from "@/lib/analytics/client";
import { StackButton, useUnlockLabel } from "@/components/sheet-preview";
import { InstagramGlyph } from "@/components/instagram-glyph";
import type { InstagramStatus } from "@/lib/instagram/config";
import { InstallTile } from "@/components/install-prompt";
import { PLAN_DETAILS, RAZORPAY_PLAN_DETAILS } from "@/lib/payments/plans";
import { PANEL_BENEFITS } from "@/lib/payments/offer";
import { BenefitGlyph } from "@/components/benefit-icons";
import { createContext, forwardRef, Fragment, startTransition, useCallback, useContext, useEffect, useEffectEvent, useImperativeHandle, useMemo, useOptimistic, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { BackButton } from "@/components/back-button";
import { ButtonTools } from "@/components/coloring/button-tools";
import { ToolRow } from "@/components/coloring/color-online";
import { ColorPageCard } from "@/components/coloring/color-page-card";
import { KidAvatar } from "@/components/kid-avatar";
import Avatar from "boring-avatars";
import { AVATAR_COLORS, UserAvatar } from "@/components/user-avatar";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { translator } from "@/i18n/outside-react";
import { browserHref, browserLocale, browserPathname, localizeHref } from "@/i18n/config";
import { LanguageButton, LanguageChip, LanguageSwitcher } from "@/components/language-switcher";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { ArrowLeft, ArrowLeftRight, BookOpen, Bookmark, Check, ChevronDown, ChevronRight, CirclePlay, Clock3, Compass, Download, FastForward,  Folder, FolderPlus, GripVertical, Heart, Image as ImageIcon, LoaderCircle, Lock, LogOut, MoonStar, Palette, Pause, Play, Printer, Puzzle, Quote,   Search, Share2, Shapes, Volume1, Volume2, VolumeX, X } from "lucide-react";
import { AgeRangeSelector } from "@/components/age-range-selector";
import { SearchAlerts } from "@/components/search-alerts";
import { SEARCH_ALERTS_ENABLED } from "@/lib/search/config";
import { rememberSearch } from "@/lib/search/recent";
import { trackSearch } from "@/lib/search/client";
import { RecentSearches } from "@/components/recent-searches";
import { BoyFaceIcon, CakeIcon, CategoriesIcon, CategoryOutlineIcon, CraftShapesIcon, CrownIcon, DifficultyIcon, FlameIcon, FlameSolidIcon, GiftIcon, GiftSolidIcon, MoreSolidIcon, PlaySolidIcon, StarSolidIcon, GirlFaceIcon, HomeIcon, MoonIcon, NewStickerIcon, ProfileIcon, SavedIcon, SearchIcon } from "@/components/app-icons";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { toast } from "@/components/ui/toast";
import { choosePages } from "@/lib/printing/page-choice";
import { useNativeShare } from "@/lib/sharing/native-share";
import { askToPrint, cannotPrintHere, canShareFile, printFile, printNeedsTap, printWay } from "@/lib/printing/client";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { bumpCountById, useTemplateCounts } from "@/lib/templates/counts-client";
import type { SheetPreviews } from "@/lib/templates/previews-shared";
import { shortCount } from "@/lib/templates/counts-shared";
import { fetchTemplatePage, searchTemplates } from "@/lib/templates/client";
import { templateQueryString } from "@/lib/templates/page-query";
import { usePagedTemplates } from "@/lib/templates/use-paged-templates";
import { releasePlayer, requestPlayer, type PlayerSlot } from "@/lib/video/player-slots";
import { DEFAULT_TEMPLATE_CATEGORIES, type AffiliateProductLink, type PublishedTemplate, type TemplateCategory, type TemplatePage } from "@/lib/templates/types";
import { embedFallbackRatio, parseVideoEmbedUrl } from "@/lib/templates/video-embed";
import { useEmbedPlayer } from "@/lib/video/use-embed-player";
import { useEmbedThumbnail } from "@/lib/video/use-embed-thumbnail";
import { hasSession, loadSupabase } from "@/lib/supabase/lazy";
import { adoptAccountPaperSize, confirmPaperSize, getPaperSize } from "@/lib/paper-size-client";
import { PaperSizeSelect } from "@/components/paper-size-select";
import { NotificationsSetting } from "@/components/notifications-setting";
import { offerNotificationsOnce } from "@/lib/push/customer-client";
import { forgetAfterSignIn, rememberAfterSignIn, takeAfterSignIn, type AfterSignIn } from "@/lib/auth/after-sign-in";
import { ProfileCard } from "@/components/profile-card";
import type { GallerySet } from "@/components/template-gallery";
import { LoginSheetBody } from "@/app/[lang]/login/login-form";
import { warmUpVimeo } from "@/lib/vimeo/player-api";
import { hasInteracted, subscribeToInteraction } from "@/lib/navigation/interaction";
import { AddChildChip } from "@/components/add-child-chip";
import { AddChildTile, ChildTile, ColorOnlineTile, CommunityTile, FavouritesTile, HolidayTile, MonthTile, NewThisWeekTile, RequestTile, SavedTile, SurpriseTile } from "@/components/home-tiles";
import { setCover } from "@/lib/sets/types";
import type { HolidayCountdown } from "@/lib/holidays";
import { colorPath } from "@/lib/coloring/pictures";
import type { ColorOnline, CraftColoring } from "@/lib/templates/coloring-shared";
import type { CraftMonth, HomeHighlights, SavedPeek } from "@/lib/templates/highlights-shared";
// INVITE FEATURE HIDDEN (see docs/invite-discount-plan.md): uncomment to bring it back.
// import { InviteCard, InviteFriendRow } from "@/components/invite-friend";
import { useCurrencyHint, usePhoneHint, useSignedInHint, useUnderReviewHint } from "@/components/phone-hint";
import { isPageSettled, subscribeToPageSettled } from "@/lib/navigation/page-settled";
import { useStoryPlayer } from "@/components/story-player";
import { SHOW_MADE_IT, SHOW_SPECIAL_SECTIONS } from "@/lib/features";
import { categoryPath } from "@/lib/templates/category-path";
import { categoryCopy } from "@/lib/templates/category-copy";
import { startNavigationProgress } from "@/lib/navigation/progress";
import { setDownloaded, useHasDownloaded, getDownloadQuota, noteDownloadAnswer, openDownloadLimit, useDownloadQuota } from "@/lib/downloads/quota-client";
import { SetCard, SetStrip, useTemplateSet } from "@/components/template-sets";
import { usePrintCard } from "@/lib/print-drag/sensor";
import { requestPrint, usePrintBusy } from "@/lib/print-drag/store";
import { DownloadingIcon, PrintingIcon } from "@/components/making-icons";
import { afterMaking, isMaking, readWithProgress, startMaking } from "@/lib/making/store";
import type { TemplateSetSummary } from "@/lib/sets/types";
import type { AuthChangeEvent, Session, User } from "@supabase/supabase-js";

// Parts people open rather than see straight away load on first use, so they don't slow down every page's start.
const ShareOptionsGrid = dynamic(() => import("@/components/share-options").then((module) => module.ShareOptionsGrid), { ssr: false, loading: () => <div className="h-40" /> });
const TemplateGallery = dynamic(() => import("@/components/template-gallery").then((module) => module.TemplateGallery), { ssr: false });
const SearchDialog = dynamic(() => import("@/components/search-dialog").then((module) => module.SearchDialog), { ssr: false });
const CategoriesMenu = dynamic(() => import("@/components/categories-menu").then((module) => module.CategoriesMenu), { ssr: false });
const CategoriesDialog = dynamic(() => import("@/components/categories-dialog").then((module) => module.CategoriesDialog), { ssr: false });
const MadeItInline = dynamic(() => import("@/components/made/made-it-card").then((module) => module.MadeItInline), { ssr: false });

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
  /** Takes a craft out of one collection, or out of all of them. */
  removeSaved: (templateId: string, collectionId?: string) => Promise<boolean>;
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
export type InstagramSummary = { status: InstagramStatus; username: string };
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
 * and offers the plans: the moment right after getting a craft is when more downloads mean the most.
 */
export function announceDownload(template: Template, subscribed: boolean) {
  track("download_craft", { craft_id: template.id, craft_name: template.name, craft_category: template.category, subscribed });
  const image = template.thumbnailUrl ?? template.galleryImages[0];
  // Right after getting a craft, once ever: offer notifications (after the "Download started" toast).
  offerNotificationsOnce(hasSession());
  const quota = subscribed ? null : getDownloadQuota();
  const t = translator("craftShell");
  if (!quota) {
    // The show over the page says so itself.
    if (!isMaking()) toast.add({ title: t("downloadStarted"), data: { image } });
    return;
  }
  afterMaking(() => toast.add({ title: t("downloadStarted"), timeout: 7000, data: { image, note: quota.left > 0 ? t("freeDownloadsLeft", { count: quota.left }) : t("lastFreeDownload"), action: { label: t("seePlans"), href: browserHref("/subscription") } } }));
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
export async function downloadTemplate(template: Pick<Template, "slug" | "name" | "hasPrintable" | "thumbnailUrl" | "galleryImages">, { quiet = false }: { quiet?: boolean } = {}): Promise<boolean | "limit"> {
  const t = translator("craftShell");
  if (!template.hasPrintable) {
    tell(t("printableNotAvailable"), quiet);
    return false;
  }

  // Someone who never chose a paper size is asked first, once; the file below is then fetched in it.
  await confirmPaperSize();
  // A file that is one of many (a whole set) is shown in its own list instead.
  const show = quiet ? null : startMaking("download", template);
  let started = false;
  try {
    const [linkResponse] = await Promise.all([fetch(`/api/templates/${template.slug}/download?size=${getPaperSize()}`), fileNamerReady()]);
    const linkData = await linkResponse.json();
    if (linkResponse.status === 401) {
      window.location.href = browserHref("/login");
      return false;
    }
    noteDownloadAnswer(linkData);
    if (linkData.limitReached) return "limit";
    if (!linkResponse.ok || !linkData.url) {
      show?.stop();
      tell(linkData.error || t("downloadFailed"), quiet);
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
    started = true;
    show?.done();
    return true;
  } catch {
    show?.stop();
    tell(t("downloadFailed"), quiet);
    return false;
  } finally {
    if (!started) show?.stop();
  }
}

async function loadPrintableTemplate(template: Pick<Template, "slug" | "hasPrintable">, { print = false, onProgress }: { print?: boolean; onProgress?: (value: number) => void } = {}) {
  const t = translator("craftShell");
  if (!template.hasPrintable) {
    throw new Error(t("printableNotAvailable"));
  }

  const linkResponse = await fetch(`/api/templates/${template.slug}/download?size=${getPaperSize()}${print ? "&for=print" : ""}`);
  const linkData = await linkResponse.json();
  if (linkResponse.status === 401) {
    window.location.href = browserHref("/login");
    return null;
  }
  noteDownloadAnswer(linkData, print ? "prints" : "downloads");
  if (linkData.limitReached) throw new DownloadLimitError();
  if (!linkResponse.ok || !linkData.url) {
    throw new Error(linkData.error || t("openFailed"));
  }

  const response = await fetch(linkData.url);
  if (!response.ok) throw new Error(`Printable request failed with status ${response.status}`);
  return { blob: await readWithProgress(response, onProgress), pagePicker: linkData.pagePicker === true };
}

/** A loaded printable as a named file, as the system's share sheet wants it. */
const printableFile = (blob: Blob, slug: string) => new File([blob], `${slug}.${blob.type === "application/pdf" ? "pdf" : blob.type.split("/")[1] || "pdf"}`, { type: blob.type || "application/pdf" });

/** A craft's printable, loaded and named, to be printed. "limit" when today's free downloads are used up; null when it could not be loaded. */
export async function loadPrintableFile(template: Pick<Template, "slug" | "hasPrintable">): Promise<File | "limit" | null> {
  try {
    const loaded = await loadPrintableTemplate(template, { print: true });
    return loaded ? printableFile(loaded.blob, template.slug) : null;
  } catch (error) {
    return error instanceof DownloadLimitError ? "limit" : null;
  }
}

/**
 * Prints one craft, in the way this device can (see lib/printing/client.ts): the browser's print dialog where it
 * works, the system's own sheet on phones, a new tab where only the browser's file viewer can print.
 * Resolves "limit" when today's free downloads are used up, so the caller can offer a plan.
 */
export async function printTemplate(template: Pick<Template, "slug" | "name" | "hasPrintable" | "thumbnailUrl" | "galleryImages">): Promise<boolean | "limit"> {
  const t = translator("craftShell");
  await confirmPaperSize();
  const show = startMaking("print", template);
  let printed = false;
  try {
    const loaded = await loadPrintableTemplate(template, { print: true, onProgress: show.progress });
    if (!loaded) return false;
    let file = printableFile(loaded.blob, template.slug);
    if (loaded.pagePicker && file.type === "application/pdf") {
      await show.ready();
      const pages = await choosePages(file, template.name);
      if (!pages) return false;
      file = pages;
    }
    const way = printWay(file);
    // Where printing has to follow the tap closely, it goes first and the show catches up.
    const tapCounts = printNeedsTap(way) && navigator.userActivation?.isActive;
    if (!loaded.pagePicker && way !== "none" && !tapCounts) await show.ready();
    if (way === "none") {
      show.stop();
      window.alert(cannotPrintHere());
      return false;
    }
    if (!printNeedsTap(way)) {
      if (await printFile(file, template.name, way)) return (printed = true);
      // A file that could not be drawn into the page (Android) can still be handed to another app.
      if (way === "page" && canShareFile(file)) return (printed = await askToPrint(file, template.name, "sheet"));
      throw new Error(t("printOpenFailed"));
    }
    // The sheet and the new tab only open straight after a tap. If the file loaded quickly enough the tap that asked
    // for it still counts; otherwise a small prompt asks for one more.
    if (navigator.userActivation?.isActive && await printFile(file, template.name, way)) return (printed = true);
    return (printed = await askToPrint(file, template.name, way));
  } catch (error) {
    if (error instanceof DownloadLimitError) return "limit";
    show.stop();
    window.alert(error instanceof Error && !/fetch/i.test(error.message) ? error.message : t("printOpenFailed"));
    return false;
  } finally {
    if (printed) show.done(); else show.stop();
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
  /** Among this week's ten most downloaded crafts. */
  topTen?: boolean;
  galleryImages: string[];
  galleryAltText: string[];
  supplyItems: Array<{ name: string; icon: string | null }>;
  specs: Array<{ label: string; value: string }>;
  affiliateProducts: AffiliateProductLink[];
  tags: string[];
  /** What to show for a tag in the visitor's language, by its English name. */
  tagLabels?: Record<string, string>;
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
    // The week's ten most downloaded crafts get a flame on their card instead of words.
    topTen: template.badge === "Top 10 this week",
    badge: template.badge && template.badge !== "Top 10 this week" ? template.badge : null,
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
    tagLabels: template.tagLabels,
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
    const [likesResult, collectionsResult, kidsResult, downloadsResult, profileResult] = await Promise.all([
      supabase.from("template_likes").select("template_id").eq("user_id", nextUser.id),
      supabase.from("template_collections").select("id, name, template_collection_items(template_id)").eq("user_id", nextUser.id).order("created_at"),
      supabase.from("kids").select("collection_id, avatar").eq("user_id", nextUser.id),
      supabase.from("template_downloads").select("template_id").eq("user_id", nextUser.id),
      supabase.from("user_profiles").select("paper_size").eq("user_id", nextUser.id).maybeSingle(),
    ]);
    // The paper size saved with the account. Unreadable (a database without the column yet): this browser's own stays.
    if (!profileResult.error) adoptAccountPaperSize((profileResult.data as { paper_size?: string | null } | null)?.paper_size);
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
    bumpCountById(templateId, "likes", wasLiked ? -1 : 1);

    const supabase = await loadSupabase();
    const { error } = wasLiked
      ? await supabase.from("template_likes").delete().eq("user_id", activeUser.id).eq("template_id", templateId)
      : await supabase.from("template_likes").insert({ user_id: activeUser.id, template_id: templateId });
    if (error) {
      bumpCountById(templateId, "likes", wasLiked ? 1 : -1);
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
    if (!saved.has(templateId)) bumpCountById(templateId, "saves", 1);
    setSaved((current) => new Set(current).add(templateId));
    setCollections((current) => current.map((collection) => collection.id === collectionId && !collection.templateIds.includes(templateId)
      ? { ...collection, templateIds: [...collection.templateIds, templateId] }
      : collection));
    return true;
  };

  const removeSaved = async (templateId: string, collectionId?: string) => {
    const activeUser = await requireUser();
    if (!activeUser) return false;
    const supabase = await loadSupabase();
    const removal = supabase.from("template_collection_items").delete().eq("template_id", templateId);
    const { error } = await (collectionId ? removal.eq("collection_id", collectionId) : removal);
    if (error) return false;
    const next = collections.map((collection) => (!collectionId || collection.id === collectionId ? { ...collection, templateIds: collection.templateIds.filter((id) => id !== templateId) } : collection));
    setCollections(next);
    // Still saved while another collection holds it.
    if (!next.some((collection) => collection.templateIds.includes(templateId))) {
      if (saved.has(templateId)) bumpCountById(templateId, "saves", -1);
      setSaved((current) => {
        const left = new Set(current);
        left.delete(templateId);
        return left;
      });
    }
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
const EMPTY_SAVED: SavedPeek[] = [];
const NO_COLORING: ColorOnline = { count: 0, covers: [] };

type AppShellContextValue = {
  initialPage: TemplatePage | null;
  sets: TemplateSetSummary[];
  /** The holiday to count down to, when one with a set is near. */
  holiday: HolidayCountdown | null;
  highlights: HomeHighlights | null;
  /** The crafts that can be colored online. */
  colorOnline: ColorOnline;
  /** The crafts this person downloaded last, newest first. */
  /** Crafts they saved but never downloaded. */
  savedNotPrinted: SavedPeek[];
  /** How many crafts they got this month, once there are a few. */
  craftMonth: CraftMonth | null;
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
  /** Their Instagram request, unless a paid plan covers them. */
  instagram: InstagramSummary | null;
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

/** Whether their Instagram subscription is being checked: until then nothing asks them to subscribe. */
export function useUnderReview() {
  const shell = useContext(AppShellContext);
  const hint = useUnderReviewHint();
  // The tabs load this themselves, so theirs is the newer answer.
  return shell ? shell.instagram?.status === "pending" : hint;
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

function AppShell({ children, initialPage = null, initialSets = EMPTY_SETS, holiday = null, highlights = null, colorOnline = NO_COLORING, savedNotPrinted = EMPTY_SAVED, craftMonth = null, initialCategories = DEFAULT_TEMPLATE_CATEGORIES, canAddTemplates = false, isAdmin = false, trialOffer = false, currency = "INR", subscribed = false, parentName = "", subscription = null, instagram = null, profileKids = [] }: { children: ReactNode; initialPage?: TemplatePage | null; holiday?: HolidayCountdown | null; highlights?: HomeHighlights | null; colorOnline?: ColorOnline; savedNotPrinted?: SavedPeek[]; craftMonth?: CraftMonth | null; /** The sets shown between the crafts of the home feed. */ initialSets?: TemplateSetSummary[]; initialCategories?: TemplateCategory[]; canAddTemplates?: boolean; isAdmin?: boolean; trialOffer?: boolean; currency?: "INR" | "USD"; subscribed?: boolean; parentName?: string; subscription?: SubscriptionSummary | null; instagram?: InstagramSummary | null; profileKids?: ProfileKidSummary[] }) {
  const t = useTranslations("craftShell");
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
    initialPage, sets: initialSets, holiday, highlights, colorOnline, savedNotPrinted, craftMonth, categories, subcategories, interactions, subscribed, canAddTemplates, isAdmin, trialOffer, currency,
    parentName, subscription, instagram, profileKids, activeTab, goToTab, openTemplate,
  };

  return (
    <AppShellContext.Provider value={contextValue}>
      <main className="h-dvh w-full overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
        <div className="relative isolate flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--background)]">
          {/* While we check their Instagram subscription: a thin line of text above every tab. The tap area reaches a little below it. */}
          {!subscribed && instagram?.status === "pending" ? (
            <Link prefetch={false} href="/subscription/instagram" onClick={() => startNavigationProgress("/subscription/instagram")} className="group relative z-10 block shrink-0 whitespace-nowrap bg-[#fff1e0] px-3 py-1 text-center text-xs font-medium leading-4 text-[#5c2d04] transition-colors after:absolute after:inset-x-0 after:top-full after:h-2.5 hover:bg-[#ffe4c4] active:bg-[#ffd9ad]">
              {t.rich("underReviewBanner", { link: (chunks) => <span className="font-semibold underline underline-offset-2 group-hover:no-underline">{chunks}</span> })}
            </Link>
          ) : null}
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
  colorOnline: boolean;
  difficulty: Template["difficulty"] | null;
  sort: "popular" | "new" | null;
};

const EMPTY_HOME_FILTERS: HomeFilters = { ageMin: null, ageMax: null, category: null, gender: null, freeOnly: false, colorOnline: false, difficulty: null, sort: null };

function homeQuery(filters: HomeFilters, category: string | undefined) {
  return templateQueryString({
    category,
    ageMin: filters.ageMin ?? undefined,
    ageMax: filters.ageMax ?? undefined,
    difficulty: filters.difficulty ? (filters.difficulty.toLowerCase() as PublishedTemplate["difficulty"]) : undefined,
    free: filters.freeOnly || undefined,
    color: filters.colorOnline || undefined,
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

/** The tile about coloring shows three crafts. With fewer, there is only the filter. */
const showsColorTile = (colorOnline: ColorOnline | undefined) => colorOnline?.covers.length === 3;

/** Which craft a home tile comes before: the first after two crafts, the rest four crafts apart. */
const homeTilePlace = (index: number) => (index ? 1 + index * 4 : 2);

export function TemplatesTabContent() {
  const router = useRouter();
  const { initialPage, sets, holiday, highlights, colorOnline, savedNotPrinted, craftMonth, categories, subcategories, subscribed, trialOffer, currency, interactions, activeTab, goToTab, openTemplate, profileKids, instagram } = useAppShell();
  // Someone waiting for us to check their Instagram has a banner saying so (AppShell), so no plan cards between the crafts.
  const underReview = !subscribed && instagram?.status === "pending";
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
  // Promo tiles would crowd a filtered result list, so they only appear in the unfiltered feed.
  const signedIn = useSignedInHint();
  const feedCrafts = useMemo(() => (initialPage?.data ?? []).map(mapPublishedTemplate), [initialPage]);
  // A few crafts from further down the feed, so the pile does not repeat the pictures right beside it.
  const surpriseCovers = (initialPage?.data ?? []).slice(-3).flatMap((template) => setCover(template) ?? []);
  const setTiles = sets.map((set, index) => <SetCard key={set.id} set={set} subscribed={subscribed} eager={index === 0 && !holiday} />);
  const seasonTile = holiday ? <HolidayTile holiday={holiday} subscribed={subscribed} /> : setTiles.shift();
  const planTile = subscribed || underReview ? null : <PlanCard currency={currency} templates={feedCrafts} />;
  // The tiles between the crafts, most useful first. One with nothing to show is left out and the next takes its place.
  const tiles: ReactNode[] = [
    // TODAY'S PICK HIDDEN for now: uncomment (and import TodayPickTile from home-tiles) to bring it back, first in the list.
    // profileKids.length ? <TodayPickTile kids={profileKids} /> : null,
    // Coloring takes the first place, not the one of the plans.
    ...(showsColorTile(colorOnline) ? [<ColorOnlineTile key="color" covers={colorOnline.covers} />, planTile, seasonTile] : [seasonTile, planTile]),
    profileKids.length ? <ChildTile kids={profileKids} onSeeAll={(kid) => setFilters({ ...EMPTY_HOME_FILTERS, ...kidFilters(kid) })} /> : <AddChildTile signedIn={signedIn} />,
    savedNotPrinted.length ? <SavedTile crafts={savedNotPrinted} saved={interactions.collections.length ? interactions.saved : null} /> : null,
    craftMonth ? <MonthTile month={craftMonth} kids={profileKids} /> : null,
    initialPage && initialPage.total > 1 ? <SurpriseTile total={initialPage.total} covers={surpriseCovers} onOpen={(slug) => { startNavigationProgress(`/t/${slug}`); router.push(`/t/${slug}`); }} /> : null,
    signedIn ? null : <CommunityTile />,
    highlights?.fresh ? <NewThisWeekTile fresh={highlights.fresh} onSeeAll={() => setFilters({ ...EMPTY_HOME_FILTERS, sort: "new" })} /> : null,
    setTiles.shift(),
    highlights?.favourites.length ? <FavouritesTile crafts={highlights.favourites} /> : null,
    // INVITE FEATURE HIDDEN (see docs/invite-discount-plan.md): uncomment to bring it back.
    // signedIn ? <InviteCard subscribed={subscribed} /> : null,
    <RequestTile key="request" />,
    // Only known to be possible once the page is live, so it stays well below the first screen: it pushes the cards after it down.
    <InstallTile key="install" />,
    subscribed || underReview ? null : <PlanCard currency={currency} templates={feedCrafts} />,
    setTiles.shift(),
  ].filter(Boolean);
  const inserts = filtersActive ? [] : tiles.map((node, index) => ({ at: homeTilePlace(index), node }));
  return (
    <section className="m-0 flex min-h-0 flex-1 flex-col bg-white p-0">
      <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} activeTab={activeTab} onTabChange={goToTab} />
      <HomeFilterBar filters={filters} onChange={setFilters} categoryGroups={categoryGroups} active={filtersActive} colorOnline={colorOnline.count ? "page" : undefined} kids={profileKids} addChild={!profileKids.length} tight={signedIn} />
      {/* Below the last crafts: the height of the bottom menu (58px and its own margin) and a 56px gap above it. No menu on wide screens. */}
      <TemplateFeed topPadding="pt-2 min-[1033px]:pt-6" bottomPadding="pb-[calc(114px+max(0.625rem,env(safe-area-inset-bottom)))] min-[1033px]:pb-24" templates={templates} paging={paging} scrollResetKey={JSON.stringify(filters)} empty={filtersActive ? <EmptyFilterResults onClear={() => setFilters(EMPTY_HOME_FILTERS)} /> : undefined} leading={trialOffer && !filtersActive ? <TrialOfferCard /> : null} inserts={inserts} onOpenDetail={openTemplate} subscribed={subscribed} interactions={interactions} />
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

function HomeFilterBar({ filters, onChange, categoryGroups, active, colorOnline, categoryLabel, kids = [], addChild = false, tight = false }: { /** Home: offers to add a child, for visitors who have none yet. */ addChild?: boolean; /** Home, for signed-in visitors: the row sits closer to the crafts below. */ tight?: boolean; /** Given when there are crafts to color online: a category shows only those of it, home opens the page with all of them. */ colorOnline?: "filter" | "page"; /** The signed-in person's children: each gets a chip that shows crafts for their age. */ kids?: ProfileKidSummary[]; /** Name of the category menu; the category page uses it to list types. */ categoryLabel?: string; filters: HomeFilters; onChange: (filters: HomeFilters) => void; categoryGroups: CategoryFilterGroup[]; active: boolean }) {
  const t = useTranslations("craftHome");
  // Home names the menu "Category"; the category page passes its own name for it.
  const categoryMenuLabel = categoryLabel ?? t("category");
  const difficultyLabels = { Easy: t("difficultyEasy"), Medium: t("difficultyMedium"), Advanced: t("difficultyAdvanced") } as const;
  const update = (patch: Partial<HomeFilters>) => onChange({ ...filters, ...patch });
  const ageLabel = filters.ageMin === null || filters.ageMax === null
    ? t("age")
    : filters.ageMin === filters.ageMax ? t("ageExact", { age: filters.ageMin }) : t("ageRange", { min: filters.ageMin, max: filters.ageMax });
  const toggle = <K extends keyof HomeFilters>(key: K, value: HomeFilters[K]) => update({ [key]: filters[key] === value ? EMPTY_HOME_FILTERS[key] : value } as Partial<HomeFilters>);
  const colorChip = `${filterChipClass(filters.colorOnline, true)} relative overflow-hidden pr-[6rem] min-[1033px]:pr-[7rem]`;
  const colorChipInside = <>{t("colorOnline")}<ToolRow className="inset-y-0 right-1.5 w-[4.875rem] min-[1033px]:w-[5.6875rem]" /></>;

  return (
    <div role="toolbar" aria-label={t("filterToolbar")} className={`flex shrink-0 items-center gap-2 overflow-x-auto px-3 pt-0 min-[1033px]:pt-0.5 [scrollbar-width:none] md:px-4 lg:px-5 [&::-webkit-scrollbar]:hidden ${tight ? "pb-1.5" : "pb-3"}`}>
      {/* The brightest of the row, with the crayons of the button it leads to. */}
      {colorOnline === "page" ? (
        <Link prefetch={false} href="/color-online" onNavigate={() => { triggerHaptic(); startNavigationProgress("/color-online"); }} className={colorChip}>{colorChipInside}</Link>
      ) : colorOnline || filters.colorOnline ? (
        <button type="button" aria-pressed={filters.colorOnline} onClick={() => { triggerHaptic(); update({ colorOnline: !filters.colorOnline }); }} className={colorChip}>{colorChipInside}</button>
      ) : null}

      {kids.map((kid) => {
        const wanted = kidFilters(kid);
        const selected = filters.ageMin === wanted.ageMin && filters.ageMax === wanted.ageMax && filters.gender === wanted.gender;
        return (
          <button key={kid.id} type="button" aria-pressed={selected} aria-label={t("craftsForKid", { name: kid.name })} onClick={() => { triggerHaptic(); update(selected ? { ageMin: null, ageMax: null, gender: null } : wanted); }} className={`${filterChipClass(selected)} pl-1.5 min-[1033px]:pl-2`}>
            <KidAvatar avatar={kid.avatar} size={32} className="bg-white min-[1033px]:!h-10 min-[1033px]:!w-10" />
            <span className="max-w-24 truncate">{kid.name}</span>
          </button>
        );
      })}

      <FilterChip icon={<FlameIcon />} selected={filters.sort === "popular"} onClick={() => toggle("sort", "popular")}>{t("popular")}</FilterChip>
      <FilterChip icon={<NewStickerIcon />} selected={filters.sort === "new"} onClick={() => toggle("sort", "new")}>{t("new")}</FilterChip>

      {/* The menu stays open so a range can be picked with two taps. */}
      <FilterMenu icon={<CakeIcon />} label={ageLabel} selected={filters.ageMin !== null} title={t("ageRangeTitle")} className="w-80">
        <AgeRangeSelector minimumAge={filters.ageMin} maximumAge={filters.ageMax} onChange={(ageMin, ageMax) => update({ ageMin, ageMax })} allowClear startAge={2} />
      </FilterMenu>
      {categoryGroups.length > (categoryLabel === undefined ? 1 : 0) || categoryGroups.some((group) => group.children.length) ? (
        <FilterMenu icon={<CategoriesIcon />} label={categoryFilterLabel(categoryGroups, filters.category) ?? categoryMenuLabel} selected={filters.category !== null} title={categoryMenuLabel} className="w-64">
          <CategoryFilterOptions groups={categoryGroups} value={filters.category} onSelect={(category) => update({ category })} />
        </FilterMenu>
      ) : null}
      <FilterChip icon={<GiftIcon />} selected={filters.freeOnly} onClick={() => update({ freeOnly: !filters.freeOnly })}>{t("free")}</FilterChip>
      <FilterChip icon={<BoyFaceIcon />} selected={filters.gender === "boy"} onClick={() => toggle("gender", "boy")}>{t("boys")}</FilterChip>
      <FilterChip icon={<GirlFaceIcon />} selected={filters.gender === "girl"} onClick={() => toggle("gender", "girl")}>{t("girls")}</FilterChip>
      <FilterMenu icon={<DifficultyIcon level={filters.difficulty} />} label={filters.difficulty ? difficultyLabels[filters.difficulty] : t("difficulty")} selected={filters.difficulty !== null} title={t("difficulty")}>
        <FilterOptions options={(["Easy", "Medium", "Advanced"] as const).map((level) => ({ value: level, label: difficultyLabels[level], icon: <DifficultyIcon level={level} /> }))} value={filters.difficulty} onSelect={(difficulty) => update({ difficulty })} />
      </FilterMenu>
      {addChild ? <AddChildChip signedIn={tight} /> : null}
      {/* Phones have no top bar for the language button, so the language is chosen here, at the end of the row. */}
      <LanguageChip className="flex min-[1033px]:hidden" />
      {/* Last, so that no chip moves when the first filter is chosen. */}
      {active ? (
        <button type="button" aria-label={t("clearAllFilters")} onClick={() => onChange(EMPTY_HOME_FILTERS)} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#f2f2f2] text-black transition active:scale-95 hover:bg-[#e9e9e9] min-[1033px]:h-14 min-[1033px]:w-14 min-[1033px]:rounded-[18px]">
          <X className="h-5 w-5" strokeWidth={2.25} />
        </button>
      ) : null}
    </div>
  );
}

// A dark gray, quieter than the black words beside them. White on a selected chip.
const CHIP_ICON_GRAY = "[&>svg:first-child]:text-neutral-600";

function FilterChip({ icon, selected, onClick, children }: { icon: ReactNode; selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={selected} onClick={() => { triggerHaptic(); onClick(); }} className={`${filterChipClass(selected)} ${selected ? "" : CHIP_ICON_GRAY}`}>
      {icon}
      {children}
    </button>
  );
}

function EmptyFilterResults({ onClear }: { onClear: () => void }) {
  const t = useTranslations("craftHome");
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-3 px-8 text-center">
      <p className="text-sm text-black/60">{t("noMatches")}</p>
      <button type="button" onClick={onClear} className="h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition active:scale-95">{t("clearFilters")}</button>
    </div>
  );
}

/** `bright` is for the one that should be seen first. */
export function filterChipClass(selected: boolean, bright = false) {
  // Same size, shape and colors as the navbar buttons above.
  return `flex h-12 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl px-4 text-[15px] ${bright ? "font-semibold" : "font-medium"} transition active:scale-95 min-[1033px]:h-14 min-[1033px]:rounded-[18px] min-[1033px]:px-5 min-[1033px]:text-sm ${selected ? "bg-brand text-white" : bright ? "bg-[#ffd23f] text-black hover:bg-[#ffc91f]" : "bg-[#f2f2f2] text-black hover:bg-[#e9e9e9]"}`;
}

function FilterMenu({ icon, label, selected, title, className = "w-56", children }: { icon: ReactNode; label: string; selected: boolean; title: string; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={`${filterChipClass(selected)} ${selected ? "" : CHIP_ICON_GRAY}`}>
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
  const t = useTranslations("craftHome");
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
          <span className="truncate">{t("allInGroup", { name: openGroup.name })}</span>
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
  const t = useTranslations("craftHome");
  return (
    <section className="flex min-h-0 flex-1 flex-col bg-white">
      <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} activeTab={activeTab} onTabChange={goToTab} />
      <div className="mx-auto min-h-0 w-full max-w-none flex-1 overflow-y-auto px-4 pb-28 pt-1 min-[1033px]:max-w-3xl">
        <h1 className="sr-only">{t("categoriesHeading")}</h1>
        {/* Each category is a neat deck: its first craft as a square picture, with the plain edges of two more cards showing
            above it, and the name and size written underneath where they are easy to read. */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:gap-x-5">
          {categories.map((category, position) => (
            <DeckCard key={category.id} href={categoryPath(category.slug)} picture={covers[category.id]?.[0]} name={category.name} caption={category.templateCount ? t("craftCount", { count: category.templateCount }) : undefined} eager={position < 6} />
          ))}
        </div>
        {SHOW_SPECIAL_SECTIONS ? <>
        <p className="mb-2.5 mt-8 text-xs font-medium text-black/55">{t("special")}</p>
        <div className="grid grid-cols-1 gap-3">
          <button
            type="button"
            onClick={() => router.push("/craft-classes")}
            className="flex h-14 items-center justify-between rounded-2xl bg-brand px-4 text-white transition hover:bg-brand/90 active:scale-[0.98]"
          >
            <span className="flex items-center gap-2">
              <CirclePlay aria-hidden="true" className="h-5 w-5 text-white" strokeWidth={2.5} />
              <span className="text-[15px] font-semibold">{t("craftClasses")}</span>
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
              <span className="text-[15px] font-semibold">{t("stories")}</span>
            </span>
            <ChevronRight aria-hidden="true" className="h-4 w-4 text-white/45" strokeWidth={2} />
          </button>
          <Link prefetch={false}
            href="/games"
            className="flex h-14 items-center justify-between rounded-2xl bg-brand px-4 text-white transition hover:bg-brand/90 active:scale-[0.98]"
          >
            <span className="flex items-center gap-2">
              <Puzzle aria-hidden="true" className="h-5 w-5 text-white" strokeWidth={2.25} />
              <span className="text-[15px] font-semibold">{t("games")}</span>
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
  const { interactions, subscribed, canAddTemplates, isAdmin, activeTab, goToTab, parentName, subscription, instagram, profileKids } = useAppShell();
  return <ProfileScreen interactions={interactions} subscribed={subscribed} canAddTemplates={canAddTemplates} isAdmin={isAdmin} activeTab={activeTab} onTabChange={goToTab} parentName={parentName} subscription={subscription} instagram={instagram} profileKids={profileKids} />;
}

export function StoriesScreen({ onOpenStory }: { onOpenStory: (story: Story) => void }) {
  const player = useStoryPlayer();
  const t = useTranslations("craftHome");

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
                    aria-label={player.playing ? t("pause") : t("play")}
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
                  <span className="mt-1 flex items-center gap-1 text-xs text-white/75"><Clock3 className="h-3 w-3" />{t("minutes", { count: Math.ceil(story.duration / 60) })}</span>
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
  const t = useTranslations("craftHome");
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
          <button type="button" aria-label={t("minimize")} onClick={handleMinimize} className={actionButtonClass}><ChevronDown className="h-5 w-5" /></button>
          <button
            type="button"
            aria-label={view === "lyrics" ? t("switchToGallery") : t("switchToLyrics")}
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
                  aria-label={index === activeLine ? (playing ? t("pause") : t("play")) : t("jumpToLine")}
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
  const t = useTranslations("craftHome");
  return (
    <Link prefetch={false} href={tabRoute("search")} role="search" aria-label={t("searchCrafts")} onNavigate={(event) => { event.preventDefault(); onOpen(); }} className={`${className} items-center gap-3 rounded-[18px] px-4 text-sm transition active:scale-[0.99] ${dark ? "bg-white/15 text-white hover:bg-white/20" : "bg-[#f2f2f2] text-black/60 hover:bg-[#e9e9e9]"}`}>
      <SearchIcon className={`h-5 w-5 shrink-0 ${dark ? "" : "text-black"}`} />
      <span className="min-w-0 flex-1 truncate">{t("searchPlaceholder")}</span>
    </Link>
  );
}

export function TemplateTopBar({ activeCategory, onCategoryChange, dark = false, subscribed = false, categoriesOverride, categoryOptions, activeTab, onTabChange, alwaysShowNav = false, hideDesktopActions = false, hideSearch = false, leading, onBack }: { activeCategory: string; onCategoryChange: (category: string) => void; dark?: boolean; subscribed?: boolean; categoriesOverride?: string[]; categoryOptions?: TemplateCategory[]; activeTab?: Tab; onTabChange?: (tab: Tab) => void; alwaysShowNav?: boolean; /** Wide screens: leaves out search, Categories and Subscribe, keeping the logo and profile. */ hideDesktopActions?: boolean; /** Leaves out only the search field. */ hideSearch?: boolean; /** Replaces the logo on the left, e.g. with a back button and page title. */ leading?: ReactNode; /** Shows a back button on the left, below 900px only: wider pages have it on the video. */ onBack?: () => void }) {
  // Pages with the bottom navigation (no back button, no nav in the bar): on phones and tablets the logo and Subscribe
  // live down there, so the bar has nothing to show and shrinks to a little room above the page.
  const t = useTranslations("craftBrowse");
  const bareOnPhones = !leading && !alwaysShowNav;
  const filterCategories = categoriesOverride ?? (categoryOptions ?? []).map((category) => category.name);
  const categoryIcons = new Map((categoryOptions ?? []).map((category) => [category.name, category.icon]));
  const router = useRouter();
  const pathname = usePathname();
  const signedIn = useSignedInHint();
  const underReview = useUnderReview();
  const joinHref = `/login?next=${encodeURIComponent(pathname)}`;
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
    { tab: "search", label: t("search"), icon: SearchIcon },
    { tab: "browse", label: t("categories"), icon: CategoriesIcon },
    { tab: "profile", label: t("profile"), icon: ProfileIcon },
  ];
  const [searchOpen, setSearchOpen] = useState(false);
  // Wide screens: resting the mouse on Categories opens them all in a menu under the bar, as wide as the screen. A press (touch,
  // keyboard) opens it too. A short wait each way: passing over does not open it, and the mouse can cross the gap to it.
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const categoriesTimer = useRef<number | undefined>(undefined);
  const hoverCategories = (next: boolean, wait = next ? 120 : 220) => {
    window.clearTimeout(categoriesTimer.current);
    if (next && !usesPopups()) return;
    if (wait) categoriesTimer.current = window.setTimeout(() => setCategoriesOpen(next), wait);
    else setCategoriesOpen(next);
  };
  useEffect(() => () => window.clearTimeout(categoriesTimer.current), []);
  useEffect(() => {
    if (!categoriesOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setCategoriesOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [categoriesOpen]);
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
    <header className={`relative shrink-0 px-3 pb-3 pt-3 md:px-4 lg:px-5 ${bareOnPhones ? "max-[1032px]:pb-0" : ""} ${dark ? "bg-brand text-white" : "bg-white text-black"}`}>
      <div className="flex items-center gap-1 sm:gap-3">
        {/* The logo is for wide screens: on phones and tablets it is the home button of the bottom navigation. */}
        {leading ? <div className="flex min-w-0 items-center gap-3">{leading}</div> : <div className="hidden shrink-0 items-center gap-2 min-[1033px]:mr-4 min-[1033px]:flex">
          <Link prefetch={false}
            href="/"
            aria-label={t("goHome")}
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
        {onBack ? <BackButton onClick={onBack} className="shrink-0 min-[900px]:hidden" /> : null}
        {/* Wide screens: search is always open in the bar, as wide as the bar allows. */}
        {currentTab === "search" || hideDesktopActions || hideSearch ? null : <SearchField dark={dark} onOpen={openSearch} className="hidden h-14 min-w-0 flex-1 min-[1033px]:flex" />}
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <nav aria-label={t("mainNav")} className={`shrink-0 items-center gap-1 sm:gap-2 ${alwaysShowNav ? "flex" : "hidden"} ${hideDesktopActions ? "min-[1033px]:hidden" : "min-[1033px]:flex"}`}>
              {desktopNavItems.filter(({ tab }) => tab !== "profile").map(({ tab, label, icon: Icon }) => (
                <div
                  key={tab}
                  className="contents"
                  onPointerEnter={tab === "browse" ? (event) => { if (event.pointerType === "mouse") hoverCategories(true); } : undefined}
                  onPointerLeave={tab === "browse" ? (event) => { if (event.pointerType === "mouse") hoverCategories(false); } : undefined}
                  onBlur={tab === "browse" ? (event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) hoverCategories(false, 0); } : undefined}
                >
                <Link prefetch={false}
                  href={tabRoute(tab)}
                  aria-label={label}
                  aria-expanded={tab === "browse" ? categoriesOpen : undefined}
                  aria-current={currentTab === tab ? "page" : undefined}
                  // A real link (open in new tab, long-press, prefetch). Normal clicks go through the app's tab switch,
                  // except Search and Categories on desktop, which open over the page instead of leaving it.
                  onNavigate={(event) => { event.preventDefault(); if (tab === "search") setSearchOpen(true); else if (tab === "browse" && usesPopups()) hoverCategories(true, 0); else changeTab(tab); }}
                  className={`${tab === "search" && currentTab !== "search" ? "hidden" : "flex"} h-14 w-14 items-center justify-center rounded-[18px] transition active:scale-95 ${currentTab === tab ? "bg-brand text-white" : tab === "browse" && categoriesOpen ? "bg-black text-white" : "bg-[#f2f2f2] text-black hover:bg-[#e9e9e9]"}`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                </Link>
                {tab === "browse" && categoriesOpen ? <CategoriesMenu onClose={() => hoverCategories(false, 0)} /> : null}
                </div>
              ))}
          </nav>
          {/* Subscribe is in the bottom navigation on phones and tablets. Inner pages have no bottom navigation, so there it stays in the bar. */}
          {subscribed || underReview ? null : <PlanButton dark={dark} className={`${bareOnPhones ? "hidden" : "flex"} ${hideDesktopActions ? "min-[1033px]:hidden" : "min-[1033px]:flex"}`} />}
          {/* Wide screens only, just before the profile: on phones and tablets the language is chosen in the profile. */}
          <LanguageButton className={hideDesktopActions ? "hidden" : "hidden min-[1033px]:flex"} />
          <div className={`shrink-0 items-center gap-2 ${alwaysShowNav ? "flex" : "hidden min-[1033px]:flex"}`}>
              {/* Nobody is signed in: a way to join, which comes back to this page. The same screen signs in people who have an account. */}
              {!signedIn ? (
                <Link prefetch={false} href={joinHref} onClick={() => startNavigationProgress(joinHref)} className={`flex h-14 items-center justify-center whitespace-nowrap rounded-[18px] px-3.5 text-sm font-semibold transition active:scale-95 sm:px-5 sm:text-[15px] ${dark ? "bg-white text-black" : "bg-black text-white hover:bg-black/80"}`}>{t("joinFree")}</Link>
              ) : desktopNavItems.filter(({ tab }) => tab === "profile").map(({ tab, label }) => (
                <ProfilePeek key={tab}>
                <Link prefetch={false}
                  href={tabRoute(tab)}
                  aria-label={subscribed ? t("profilePro", { label }) : label}
                  aria-current={currentTab === tab ? "page" : undefined}
                  // A real link (open in new tab, long-press, prefetch); normal clicks go through the app's tab switch.
                  onNavigate={(event) => { event.preventDefault(); changeTab(tab); }}
                  // The avatar stands on its own with no tile behind it; a ring marks it on the profile pages.
                  className={`relative flex items-center justify-center transition active:scale-95 h-12 w-12 rounded-full ${currentTab === tab ? "ring-2 ring-brand ring-offset-2" : "hover:opacity-90"}`}
                >
                  <UserAvatar className="h-12 w-12" />
                  {/* Subscribers carry a small Pro tag on their profile button. */}
                  {subscribed ? <ProBadge small className="absolute -right-1 -top-1" /> : null}
                </Link>
                </ProfilePeek>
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
              {category === "All" ? t("all") : category}
            </button>
          ))}
        </div>
      ) : null}
      <LazySearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}

export function CategoryDetailScreen({ category, types: typeOptions, initialCategory, initialPage, colorOnline = {}, subscribed = false, kids = [] }: { /** The crafts that can be colored online, of the category and of each type that has any (by id). */ colorOnline?: Record<string, ColorOnline>; /** The signed-in person's children, for the "crafts for this child" filter chips. */ kids?: ProfileKidSummary[]; category: TemplateCategory; /** Subcategories that have templates. */ types: TemplateCategory[]; /** Slug the server-rendered first page belongs to. */ initialCategory: string; initialPage: TemplatePage | null; subscribed?: boolean }) {
  const t = useTranslations("craftBrowse");
  const underReview = useUnderReview();
  const router = useRouter();
  // Only the hidden invite tile used this.
  // const signedIn = useSignedInHint();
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
  const toColor = colorOnline[shownCategory.id];
  const tCopy = useTranslations("categoriesCopy");
  const { heading, subtext } = categoryCopy(shownCategory, tCopy);

  // The chosen type lives in the address (/categories/diy/paper), so refresh, back/forward and shared links keep it.
  // replaceState updates the address without reloading the page from the server. It must get null: Next.js
  // ignores calls that pass its own history.state, and usePathname would then keep the old value.
  const chooseType = (slug: string | undefined) => {
    window.history.replaceState(null, "", browserHref(categoryPath(category.slug, slug)));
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
      <nav aria-label={t("breadcrumb")} className="mb-2 hidden text-xs min-[1033px]:block text-black/55">
        <ol className="flex items-center gap-1.5">
          <li><Link prefetch={false} href="/" onClick={() => startNavigationProgress("/")} className="transition hover:text-black">{t("home")}</Link></li>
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
        {heading} <span className="whitespace-nowrap text-base font-normal tabular-nums tracking-normal text-black/55 md:text-lg">{total ?? ""}<span className="sr-only"> {t("itemCount", { count: total ?? 0 })}</span></span>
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
            stickyHeader={hasTemplates ? <HomeFilterBar filters={filters} onChange={changeFilters} categoryGroups={typeGroups} categoryLabel={t("type")} active={filtersActive} colorOnline={toColor ? "filter" : undefined} kids={kids} /> : undefined}
            templates={templates}
            paging={paging}
            // INVITE FEATURE HIDDEN (see docs/invite-discount-plan.md): uncomment to bring it back.
            // Was: ...(signedIn && templates.length >= 4 ? [{ at: Math.min(INVITE_TILE_INDEX, templates.length - 1), node: <InviteCard subscribed={subscribed} /> }] : [])
            inserts={filtersActive ? undefined : [
              ...(toColor && showsColorTile(toColor) ? [{ at: homeTilePlace(0), node: <ColorOnlineTile covers={toColor.covers} onOpen={() => changeFilters({ ...EMPTY_HOME_FILTERS, colorOnline: true })} /> }] : []),
              ...(subscribed || underReview ? [] : planInsert(templates)),
            ]}
            scrollResetKey={JSON.stringify(filters)}
            onOpenDetail={(template) => navigate(`/t/${template.slug}`)}
            subscribed={subscribed}
            interactions={interactions}
            empty={hasTemplates ? <EmptyFilterResults onClear={() => changeFilters(EMPTY_HOME_FILTERS)} /> : (
              <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
                <p className="text-sm font-semibold">{t("emptyTitle")}</p>
                <p className="mt-1 text-sm text-black/55">{t("emptyBody")}</p>
                <button type="button" onClick={() => (usesPopups() ? setCategoriesOpen(true) : navigate("/browse"))} className="mt-5 h-11 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition active:scale-95">{t("browseCategories")}</button>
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
  const t = useTranslations("craftBrowse");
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
        placeholder={t("searchTemplates")}
        aria-label={t("searchTemplates")}
        className="ml-1 h-full min-w-0 flex-1 bg-transparent text-base text-black outline-none placeholder:text-black/55 [&::-webkit-search-cancel-button]:hidden"
      />
      <button type="button" aria-label={text ? t("clearSearch") : t("cancelSearch")} onClick={() => (text ? change("", 0) : onCancel())} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-black/55 transition active:scale-90">
        <X className="h-5 w-5" />
      </button>
    </div>
    {/* Before typing: the same recent searches as the desktop popup. */}
    {text.trim() ? null : <div className="empty:hidden mt-3"><RecentSearches onPick={(term) => { rememberSearch(term); change(term, 0); }} /></div>}
    </>
  );
}

function SearchScreen({ initialPage, onOpenDetail, subscribed, activeTab, onTabChange, interactions }: { initialPage: TemplatePage | null; onOpenDetail: (template: Template) => void; subscribed: boolean; isAdmin?: boolean; activeTab?: Tab; onTabChange?: (tab: Tab) => void; interactions: TemplateInteractions }) {
  const t = useTranslations("craftBrowse");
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
          <button type="button" aria-label={t("clearSearch")} onClick={() => router.push("/search")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f2f2f2] text-black transition active:scale-95 hover:bg-[#e9e9e9] min-[1033px]:h-14 min-[1033px]:w-14 min-[1033px]:rounded-2xl">
            <X className="h-5 w-5" strokeWidth={2.25} />
          </button>
        ) : null}
        <button type="button" aria-label={query ? t("changeSearch", { query }) : t("searchTemplates")} onClick={() => setSearchOpen(true)} className="min-w-0 truncate text-left text-lg font-semibold tracking-tight">
          {query ? t("resultsFor", { query }) : t("searchTemplates")}
        </button>
      </div>
      <LazySearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      {SEARCH_ALERTS_ENABLED && query.trim().length >= 3 && serverSearch?.query === query.trim().toLowerCase() ? <div className="shrink-0 px-3 pb-3 md:px-4 lg:px-5"><SearchAlerts term={query.trim()} /></div> : null}
      <TemplateFeed templates={query.trim() ? results?.templates ?? [] : recentTemplates} paging={query.trim() ? { loading: !results, hasMore: false, failed: false } : undefined} scrollResetKey={query} onOpenDetail={(template) => { rememberSearch(query); onOpenDetail(template); }} inserts={subscribed ? undefined : planInsert(query.trim() ? results?.templates ?? [] : recentTemplates)} subscribed={subscribed} interactions={interactions} topPadding="pt-0" horizontalPadding="px-3 md:px-4 lg:px-5" />
    </section>
  );
}

function TrialOfferCard() {
  const t = useTranslations("craftBrowse");
  const router = useRouter();
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState("");

  const claim = async () => {
    setClaiming(true);
    setError("");
    try {
      const response = await fetch("/api/trial/claim", { method: "POST" });
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(result.error || t("trialFailed"));
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t("trialFailed"));
    } finally {
      setClaiming(false);
    }
  };

  return (
    <div className="rounded-[22px] bg-[#f2eee8] p-5">
      <p className="text-base font-semibold leading-tight">{t("trialTitle")}</p>
      <p className="mt-2 text-sm leading-5 text-black/65">{t("trialBody")}</p>
      <ul className="mt-3 space-y-1.5 text-xs text-black/70">
        <li>{t("trialPerkPremium")}</li>
        <li>{t("trialPerkPrintReady")}</li>
        <li>{t("trialPerkMonthly")}</li>
      </ul>
      <button type="button" disabled={claiming} onClick={claim} className="mt-4 h-11 w-full rounded-xl bg-brand text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60">{claiming ? t("trialStarting") : t("trialStart")}</button>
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

// The subscription tile for feeds outside the home page, a little way down so crafts come first.
const PLAN_TILE_INDEX = 6;
const planInsert = (templates: Template[]) => [{ at: PLAN_TILE_INDEX, node: <PlanCard templates={templates} /> }];

// Where the invite tile sits in a category, below the plan tile. A short category shows it just before its last craft.
// INVITE FEATURE HIDDEN (see docs/invite-discount-plan.md): uncomment to bring it back.
// const INVITE_TILE_INDEX = 12;

/** For screens that build their own grid (tags, liked, a collection): the same tile, slipped in after the first few crafts. */
export function withPlanTile(items: Array<{ key: string; node: ReactNode }>, subscribed: boolean, templates: Template[]) {
  if (subscribed || items.length < 4) return items;
  const at = Math.min(PLAN_TILE_INDEX, items.length);
  return [...items.slice(0, at), { key: "plan-tile", node: <PlanCard templates={templates} /> }, ...items.slice(at)];
}

function subscribeToFeedColumns(onChange: () => void) {
  const lists = FEED_COLUMN_BREAKPOINTS.map(([query]) => window.matchMedia(query));
  lists.forEach((list) => list.addEventListener("change", onChange));
  return () => lists.forEach((list) => list.removeEventListener("change", onChange));
}

// Cards are dealt into fixed columns in order (1st → column 1, 2nd → column 2, …), so grids read left to
// right and a card that changes height (an image finishing loading) never pushes others into another
// column, unlike CSS columns, which rebalance on every height change. Used by every template card grid.
export function MasonryColumns({ items, className = "", narrow = false }: { items: Array<{ key: string; node: ReactNode }>; className?: string; /** Inside a page column instead of the whole screen: three columns at most. */ narrow?: boolean }) {
  // A phone always has two columns, so the server deals them out too and the first paint is the final layout.
  const phone = usePhoneHint();
  const screenColumns = useSyncExternalStore(subscribeToFeedColumns, feedColumnCount, () => (phone ? 2 : 0));
  const columnCount = narrow ? Math.min(screenColumns, 3) : screenColumns;
  if (!columnCount) {
    // Server render and first paint on tablets and computers, before the column count is known: the same items in CSS columns.
    return (
      <div className={`columns-2 gap-5 sm:columns-3 md:gap-6 ${narrow ? "" : "lg:columns-4 min-[1033px]:columns-5 xl:columns-6 2xl:columns-8"} ${className}`}>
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
  bottomPadding?: string;
  horizontalPadding?: string;
  // Changing this scrolls the feed back to the top, e.g. when filters change.
  scrollResetKey?: string;
  empty?: ReactNode;
  /** For lists loaded a page at a time. */
  paging?: FeedPaging;
}) {
  const t = useTranslations("craftBrowse");
  const { templates, leading = null, dark = false, topPadding = "pt-3", bottomPadding = "pb-24", horizontalPadding = "px-3 md:px-4 lg:px-5", scrollResetKey } = props;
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
    <div ref={scrollRef} className={`relative m-0 h-full overscroll-y-contain ${horizontalPadding} ${bottomPadding} ${topPadding} overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${dark ? "bg-black" : "bg-white"}`}>
      {props.header ? <div className="mb-5 pt-2">{props.header}</div> : null}
      {props.stickyHeader ? <div className="sticky top-0 z-30 -mx-3 mb-4 bg-white md:-mx-4 md:mb-5 lg:-mx-5">{props.stickyHeader}</div> : null}
      <MasonryColumns items={loading && !failed ? FEED_PLACEHOLDERS : items} />
      {failed ? (
        <div className="flex min-h-32 flex-col items-center justify-center gap-3 px-8 text-center text-sm text-black/60">
          <p>{t("loadFailed")}</p>
          <button type="button" onClick={onRetry} className="h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition active:scale-95">{t("tryAgain")}</button>
        </div>
      ) : !loading && templates.length === 0 ? (props.empty ?? <div className="flex min-h-48 items-center justify-center px-8 text-center text-sm text-black/55">{t("noMatch")}</div>) : null}
      <div ref={endRef} aria-hidden="true" className={hasMore && !failed ? "flex h-16 items-center justify-center text-black/30" : ""}>{hasMore && !failed ? <LoaderCircle className="h-5 w-5 animate-spin" /> : null}</div>
    </div>
  );
}

/** Up to three photos stacked like cards, with how many more there are. Fills a relative parent 4px larger than `size`.
 * `total` is for when there are more than the photos given. */
function PhotoStack({ photos, size, total = photos.length }: { photos: string[]; size: number; total?: number }) {
  const shown = photos.slice(0, 3);
  return (
    <>
      {shown.map((src, depth) => ({ src, depth })).reverse().map(({ src, depth }) => (
        <span key={`${src}-${depth}`} className="absolute bottom-0 right-0 overflow-hidden rounded-xl" style={{ width: size, height: size, transform: `translate(${-depth * 2}px, ${-depth * 2}px)` }}>
          <Image src={src} alt="" fill sizes={`${size}px`} className="object-cover" />
        </span>
      ))}
      {total > 1 ? <span className="absolute bottom-0 right-0 flex items-center justify-center rounded-xl bg-black/35 text-sm font-semibold text-white" style={{ width: size, height: size }}>+{total - 1}</span> : null}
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
  const t = useTranslations("craftCard");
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
  const nativeShare = useNativeShare(template);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState<"save" | "share" | null>(null);
  const [cardFeedback, setCardFeedback] = useState<{ action: "like" | "save"; active: boolean; nonce: number } | null>(null);
  const [downloading, setDownloading] = useState(false);
  // Printing goes through one queue for every card (lib/print-drag/store.ts), whether the card was dragged to the
  // print dock or its Print button was pressed.
  const printing = usePrintBusy(template.id);
  const printCard = usePrintCard<HTMLElement>(template, subscribed);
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

  // The queue itself says when a plan or a sign-in is needed.
  const handlePrint = () => requestPrint({ template, subscribed });

  const quickActions = (
    <>
          <button type="button" aria-label={t("download")} onClick={() => { handleDownload(); setMenuOpen(false); }} className="flex h-11 w-11 items-center justify-center rounded-xl text-white transition active:scale-90 hover:bg-white/15">{downloading ? <DownloadingIcon className="h-5.5 w-5.5" /> : <Download className="h-5.5 w-5.5" />}</button>
          {template.canPrint ? <button type="button" aria-label={t("print")} title={t("printTitle")} onClick={() => { handlePrint(); setMenuOpen(false); }} className="flex h-11 w-11 items-center justify-center rounded-xl text-white transition active:scale-90 hover:bg-white/15">{printing ? <PrintingIcon className="h-5.5 w-5.5" /> : <Printer className="h-5.5 w-5.5" />}</button> : null}
          <button type="button" aria-label={liked ? t("unlike") : t("like")} onClick={() => { handleLike(); setMenuOpen(false); }} className={`flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-90 hover:bg-white/15 ${liked ? "text-red-500" : "text-white"}`}><Heart className="h-5.5 w-5.5" fill={liked ? "currentColor" : "none"} /></button>
          <button type="button" aria-label={t("share")} onClick={(event) => { panelAnchorRef.current = event.currentTarget.closest(".template-card-desktop-actions") ? event.currentTarget : triggerRef.current; setMenuOpen(false); if (!(sheetMode && nativeShare())) setPanel("share"); }} className="flex h-11 w-11 items-center justify-center rounded-xl text-white transition active:scale-90 hover:bg-white/15"><Share2 className="h-5.5 w-5.5" /></button>
          <button type="button" aria-label={t("save")} onClick={(event) => { panelAnchorRef.current = event.currentTarget.closest(".template-card-desktop-actions") ? event.currentTarget : triggerRef.current; setMenuOpen(false); setPanel("save"); }} className="flex h-11 w-11 items-center justify-center rounded-xl text-white transition active:scale-90 hover:bg-white/15"><Bookmark className="h-5.5 w-5.5" fill={saved ? "currentColor" : "none"} /></button>
    </>
  );

  // One photo adds nothing to the card, so the gallery needs at least two.
  const galleryButton = template.galleryImages.length > 1 ? (
    <button type="button" aria-label={t("viewGallery", { name: template.name, count: template.galleryImages.length })} title={t("viewGalleryTitle")} onClick={() => setGalleryOpen(true)} className="relative block h-11 w-11 touch-manipulation rounded-xl transition active:scale-95">
      <PhotoStack photos={template.galleryImages} size={40} />
    </button>
  ) : null;

  return (
    <article
      ref={printCard}
      // Held (touch) or dragged (mouse), the card can be carried to the print dock: see lib/print-drag/sensor.ts.
      data-print-card=""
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
      {/* Along the top: the flame, then the play icon (in ReelMedia, only where there is a mouse), then words. */}
      {template.topTen ? <span role="img" aria-label={t("topTen")} className={`pointer-events-none absolute left-2 top-2 z-10 ${cardMark}`}><FlameSolidIcon /></span> : null}
      {template.badge || (template.isFree && !subscribed) ? (
        <span className={`pointer-events-none absolute z-10 flex min-h-7 flex-wrap items-center gap-1 pr-2 top-2 ${template.topTen ? "left-10" : "left-2"} ${hasVideo ? (template.topTen ? "[@media(hover:hover)]:left-[72px]" : "[@media(hover:hover)]:left-10") : ""}`}>
          {/* Icons only, like the flame: a gift for a free craft, a star for one that is popular this month. */}
          {template.isFree && !subscribed ? <span role="img" aria-label={t("free")} title={t("free")} className={cardMark}><GiftSolidIcon /></span> : null}
          {template.badge ? <span role="img" aria-label={t("popularMonth")} title={t("popularMonth")} className={cardMark}><StarSolidIcon /></span> : null}
        </span>
      ) : null}
      {onOpenDetail ? (
        <Link
          href={detailHref}
          // Fully preload the template page once the pointer lands on the card (or a finger touches it),
          // so it's usually ready by the time the click/tap completes. Not for every card in view: that
          // would render dozens of pages on the server.
          prefetch={wantsDetail}
          // The page carries the card to the print dock; the browser's own link drag would take the gesture away.
          draggable={false}
          aria-label={t("view", { name: template.name })}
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
        <span key={cardFeedback.nonce} aria-live="polite" aria-label={cardFeedback.active ? (cardFeedback.action === "like" ? t("liked") : t("saved")) : (cardFeedback.action === "like" ? t("likeRemoved") : t("removedFromSaved"))} className="card-action-feedback pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <span className="flex items-center justify-center text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.7)]">
            {cardFeedback.action === "like" ? <Heart className="h-8 w-8" fill={cardFeedback.active ? "currentColor" : "none"} strokeWidth={2.2} /> : <Bookmark className="h-8 w-8" fill={cardFeedback.active ? "currentColor" : "none"} strokeWidth={2.2} />}
          </span>
        </span>
      ) : null}
      {downloading ? (
        <span aria-live="polite" aria-label={t("downloadingTemplate")} className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/45 backdrop-blur-[2px]">
          <DownloadingIcon className="h-10 w-10 text-white" />
          <span className="text-[11px] font-semibold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]">{t("downloading")}</span>
        </span>
      ) : null}

      {/* Stops here so using the gallery never opens the template underneath (portal events bubble too). */}
      {galleryOpen ? <span className="contents" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()}>{createPortal(<TemplateGallery template={template} onClose={() => setGalleryOpen(false)} />, document.body)}</span> : null}

      <div
        className="template-card-desktop-actions absolute top-2 right-2 z-20 max-h-[calc(100%-1rem)] flex-col items-center gap-2 [&>button]:min-h-6 [&>button]:bg-black/20 [&>button]:backdrop-blur-sm [&>button:hover]:bg-black/30"
        onClick={(event) => event.stopPropagation()}
      >
        {quickActions}
        {galleryButton ? <div onPointerDown={(event) => event.stopPropagation()}>{galleryButton}</div> : null}
      </div>

      {/* For a mouse: resting on a card shows that it can be picked up (the pointer turns into a hand too, see globals.css). */}
      {template.canPrint ? (
        <span aria-hidden="true" className="template-card-drag-hint pointer-events-none absolute bottom-2 left-2 z-10 items-center gap-1 rounded-full bg-black/55 py-1 pl-1.5 pr-2.5 text-xs font-medium text-white backdrop-blur-md">
          <GripVertical className="h-3.5 w-3.5" />{t("dragToPrint")}
        </span>
      ) : null}

      {/* Printing from a phone's card is by holding it, which a keyboard, a switch or a screen reader cannot do: they get this button. */}
      {sheetMode && template.canPrint ? (
        <button type="button" aria-label={t("printNamed", { name: template.name })} onClick={(event) => { event.stopPropagation(); handlePrint(); }} className="sr-only z-20 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md focus-visible:not-sr-only focus-visible:absolute focus-visible:bottom-2 focus-visible:right-2 focus-visible:flex focus-visible:h-11 focus-visible:w-11">
          {printing ? <PrintingIcon className="h-5 w-5" /> : <Printer className="h-5 w-5" />}
        </button>
      ) : null}

      {/* Phones have no actions on the card: a tap opens the craft, and the craft's page has every action. */}
      {sheetMode ? null : (
        <button
          ref={triggerRef}
          type="button"
          aria-label={menuOpen ? t("closeQuickActions", { name: template.name }) : t("quickActions", { name: template.name })}
          aria-expanded={menuOpen}
          onClick={(event) => {
            event.stopPropagation();
            setMenuOpen((open) => !open);
          }}
          // The small dot, with an invisible ring around it that makes it an easy 48px target.
          className="template-card-actions-trigger absolute bottom-2 right-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition after:absolute after:-inset-2 after:content-[''] active:scale-90"
        >
          {menuOpen ? <X className="h-4 w-4" strokeWidth={2.2} /> : <MoreSolidIcon />}
        </button>
      )}

      <Popover open={menuOpen} onOpenChange={setMenuOpen}>
        <PopoverContent
          anchor={triggerRef}
          side="top"
          align="end"
          sideOffset={8}
          className="flex w-auto min-w-0 flex-col gap-1.5 rounded-2xl bg-black/35 p-1.5 shadow-none backdrop-blur-sm"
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
          <PopoverTitle>{t("shareTemplate")}</PopoverTitle>
          <PopoverDescription className="sr-only">{t("shareChoose", { name: template.name })}</PopoverDescription>
          <ShareOptionsGrid template={template} onClose={() => setPanel(null)} />
        </PopoverContent>
      </Popover>

      {sheetMode && panel === "share" ? <ShareSheet template={template} onClose={() => setPanel(null)} /> : null}
      {sheetMode && panel === "save" ? <SaveSheet template={template} interactions={interactions} onClose={() => setPanel(null)} onChange={(active) => showFeedback("save", active)} /> : null}

    </article>
  );
}

/** What the visitor asked for on a craft's page before signing in: the page carries on with it when they are back. */
type Resume = { slug: string; action: AfterSignIn };

const signInNextPath = () => `${window.location.pathname}${window.location.search}`;
/** From this width the sign-in form is drawn large, for its own page: there the page is opened instead of a sheet. */
const WIDE_SIGN_IN = "(min-width: 1033px)";

/**
 * Asks for an account without leaving the page: the sign-in page's own form (Google, or an email and password) in a
 * sheet, so signing in looks and works the same everywhere. On wide screens the sign-in page itself opens.
 */
export function SignInSheet({ onClose, title, resume }: { onClose: () => void; title?: string; /** Carried on with after signing in. */ resume?: Resume }) {
  const t = useTranslations("auth");
  const router = useRouter();
  const [next] = useState(signInNextPath);
  const [emailForm, setEmailForm] = useState(false);
  // The sheet only ever opens after a tap, in the browser.
  const [wide] = useState(() => window.matchMedia(WIDE_SIGN_IN).matches);
  const remember = () => { if (resume) rememberAfterSignIn(resume.slug, resume.action); };
  const close = useEffectEvent(onClose);
  const start = useEffectEvent(remember);
  useEffect(() => {
    if (!wide) return;
    start();
    close();
    router.push(`/login?next=${encodeURIComponent(next)}`);
  }, [wide, next, router]);
  if (wide) return null;

  return (
    <Drawer open onOpenChange={(open) => { if (!open) { forgetAfterSignIn(); onClose(); } }}>
      {/* The email form has text boxes: from the top of the screen, so the keyboard never covers them. */}
      <DrawerContent placement={emailForm ? "top" : "bottom"}>
        <DrawerTitle className="sr-only">{title ?? t("loginTitle")}</DrawerTitle>
        <DrawerDescription className="sr-only">{t("loginSub")}</DrawerDescription>
        <div className="pt-2"><LoginSheetBody title={title} next={next} onStart={remember} onEntered={onClose} onEmailForm={setEmailForm} /></div>
      </DrawerContent>
    </Drawer>
  );
}

/** Three pictures for the plan tile: premium crafts first, from further down the list so they are not the ones right beside it. */
function planCovers(templates: Template[]) {
  const pictures = [...templates].sort((one, other) => Number(one.isFree) - Number(other.isFree)).flatMap((template) => template.thumbnailUrl ?? template.galleryImages[0] ?? []);
  return pictures.length > 12 ? pictures.slice(8, 11) : pictures.slice(-3);
}

/** The subscription tile that sits between crafts in a feed: a pile of premium crafts under a crown. Screens that don't know the visitor's currency leave it out, and the tile shows no price. */
export function PlanCard({ currency, templates }: { currency?: "INR" | "USD"; /** The crafts of the list it sits in. */ templates: Template[] }) {
  const t = useTranslations("craftCard");
  const { monthly } = currency === "USD" ? PLAN_DETAILS : RAZORPAY_PLAN_DETAILS;
  const covers = planCovers(templates);
  return (
    <Link prefetch={false} href="/subscription" onClick={() => startNavigationProgress("/subscription")} className="group block rounded-[22px] bg-black p-4 text-white transition active:scale-[0.98]">
      <span className="block text-xl font-bold leading-[1.15] tracking-tight">{t("unlockEvery")}</span>
      <span aria-hidden="true" className="relative mx-auto mb-5 mt-5 block aspect-[4/5] w-[62%]">
        {[covers[2], covers[1], covers[0]].map((cover, index) => (
          <span key={index} className={`absolute inset-0 overflow-hidden rounded-xl bg-neutral-700 ring-2 ring-white transition-transform duration-300 ${index === 0 ? "-translate-x-[17%] -rotate-[10deg] group-hover:-translate-x-[24%] group-hover:-rotate-[14deg]" : index === 1 ? "translate-x-[17%] rotate-[10deg] group-hover:translate-x-[24%] group-hover:rotate-[14deg]" : ""}`}>
            {cover ? <Image src={cover} alt="" fill sizes="(max-width: 639px) 33vw, 140px" className="object-cover" /> : null}
          </span>
        ))}
        <span className="absolute -bottom-5 left-1/2 flex h-12 w-12 -translate-x-1/2 items-center justify-center rounded-full bg-[#ffd95a] text-black ring-4 ring-black"><CrownIcon className="h-6 w-6" /></span>
      </span>
      {currency ? (
        <span className="mt-9 block text-center text-2xl font-bold leading-none tracking-tight">{monthly.price}<span className="text-[13px] font-medium tracking-normal"> {t("perMonth")}</span></span>
      ) : null}
      <span className={`${currency ? "mt-4" : "mt-9"} flex h-11 w-full items-center justify-center rounded-xl bg-white text-sm font-semibold text-black`}>{t("seePlans")}</span>
    </Link>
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

// The round marks along the top of a craft's card.
export const cardMark = "flex h-7 w-7 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md";

function ShareSheet({ template, onClose }: { template: Template; onClose: () => void }) {
  const t = useTranslations("craftCard");
  return (
    <ActionSheet onClose={onClose}>
      <DrawerTitle className="text-xl font-semibold tracking-tight">{t("shareCraft")}</DrawerTitle>
      <DrawerDescription className="mb-4 mt-1 truncate text-sm text-black/60">{template.name}</DrawerDescription>
      <ShareOptionsGrid template={template} onClose={onClose} variant="sheet" />
    </ActionSheet>
  );
}

function SaveSheet({ template, interactions, onClose, onChange }: { template: Template; interactions: TemplateInteractions; onClose: () => void; onChange?: (active: boolean) => void }) {
  const t = useTranslations("craftCard");
  return (
    <ActionSheet onClose={onClose}>
      <DrawerDescription className="sr-only">{t("chooseCollection", { name: template.name })}</DrawerDescription>
      <SaveToCollectionOptions template={template} interactions={interactions} onClose={onClose} onChange={onChange} renderTitle={(title) => <DrawerTitle className="text-xl font-semibold tracking-tight">{title}</DrawerTitle>} />
    </ActionSheet>
  );
}

function SaveToCollectionOptions({ template, interactions, onClose, onChange, renderTitle, compact = false }: { template: Template; interactions: TemplateInteractions; onClose: () => void; onChange?: (active: boolean) => void; renderTitle?: (title: string) => ReactNode; compact?: boolean }) {
  const t = useTranslations("craftCard");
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
    const saved = await interactions.saveToCollection(template.id, options).catch(() => false);
    setSaving(false);
    if (!saved && hasSession()) toast.add({ title: t("couldntSave") });
    if (saved) {
      toast.add({ title: collectionName ? t("savedTo", { name: collectionName }) : t("savedToCollection"), data: { image: template.thumbnailUrl ?? template.galleryImages[0] } });
      onChange?.(true);
      onClose();
    }
  };

  // From one collection (tapping its tick), or from all of them.
  const removeSaved = async (collectionId?: string) => {
    setSaving(true);
    const holding = interactions.collections.filter((collection) => collection.templateIds.includes(template.id));
    const names = holding.filter((collection) => !collectionId || collection.id === collectionId).map((collection) => collection.name).join(", ");
    const removed = await interactions.removeSaved(template.id, collectionId).catch(() => false);
    setSaving(false);
    if (!removed) { toast.add({ title: t("couldntRemove") }); return; }
    toast.add({ title: names ? t("removedFrom", { names }) : t("removedFromSaved"), data: { image: template.thumbnailUrl ?? template.galleryImages[0] } });
    if (collectionId && holding.length > 1) return;
    onChange?.(false);
    onClose();
  };

  const title = creating ? t("newCollection") : t("saveToCollection");

  return (
    <div>
      <div className="flex items-center gap-2">
        {creating ? <button type="button" aria-label={t("back")} onClick={() => setCreating(false)} className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.05]"><ArrowLeft className="h-4 w-4" /></button> : null}
        {renderTitle ? renderTitle(title) : <span className="text-lg font-semibold tracking-tight">{title}</span>}
      </div>
      {creating ? (
        <div className={`space-y-3 ${compact ? "mt-2" : "mt-4"}`}>
          <input id="quick-collection-name" aria-label={t("collectionName")} autoFocus value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && name.trim()) void saveToCollection({ newName: name }); }} placeholder={t("collectionName")} className="h-12 w-full rounded-xl bg-[#f2f2f2] px-4 text-sm outline-none ring-black/10 transition focus:ring-2" />
          <button type="button" disabled={!name.trim() || saving} onClick={() => void saveToCollection({ newName: name })} className="h-12 w-full rounded-xl bg-black text-sm font-semibold text-white transition active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-black/15">{saving ? t("saving") : t("createAndSave")}</button>
        </div>
      ) : (
        <div className={compact ? "mt-2 space-y-1.5" : "mt-4 space-y-2"}>
          <button type="button" onClick={() => setCreating(true)} className={`flex w-full items-center gap-3 rounded-xl bg-black text-left text-sm font-semibold text-white transition active:scale-[0.99] ${compact ? "px-3 py-2.5" : "px-4 py-3.5"}`}><FolderPlus className="h-5 w-5" /> {t("newCollection")}</button>
          <div className={compact ? "max-h-64 space-y-1.5 overflow-y-auto" : "max-h-[42dvh] space-y-2 overflow-y-auto overscroll-contain"}>
            {interactions.collections.map((collection) => {
              const here = collection.templateIds.includes(template.id);
              return (
                <button key={collection.id} type="button" aria-pressed={here} disabled={saving} onClick={() => void (here ? removeSaved(collection.id) : saveToCollection({ collectionId: collection.id }))} className={`flex w-full items-center gap-3 rounded-xl text-left text-sm font-medium transition active:scale-[0.99] disabled:opacity-50 ${here ? "bg-brand/10 text-black" : "bg-[#f2f2f2] text-black/75"} ${compact ? "px-2.5 py-2" : "px-3 py-2.5"}`}>
                  {collection.childAvatar
                    ? <KidAvatar avatar={collection.childAvatar} size={avatarSize} />
                    : <span className={`flex shrink-0 items-center justify-center rounded-full bg-white ${compact ? "h-7 w-7" : "h-9 w-9"}`}><Folder className="h-4 w-4 text-black/55" /></span>}
                  <span className="min-w-0 flex-1 truncate">{collection.name}</span>
                  {here ? <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-white"><Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /><span className="sr-only">{t("savedHere")}</span></span> : null}
                </button>
              );
            })}
          </div>
          {/* Outside the list that scrolls, so it is never hidden below it. */}
          {interactions.saved.has(template.id) ? <button type="button" disabled={saving} onClick={() => void removeSaved()} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-50 px-4 text-sm font-semibold text-red-700 transition active:scale-[0.99] hover:bg-red-100 disabled:opacity-50"><X className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />{t("unsave")}</button> : null}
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

// The same columns, gaps and side margins as the homepage (FEED_COLUMN_BREAKPOINTS and MasonryColumns).
const MASONRY_BREAKPOINTS: Array<{ min: number; columns: number }> = [
  { min: 0, columns: 2 },
  { min: 640, columns: 3 },
  { min: 1024, columns: 4 },
  { min: 1033, columns: 5 },
  { min: 1280, columns: 6 },
  { min: 1536, columns: 8 },
];
/** The grid is this wide from a 768px window on. */
const MASONRY_ROOMY = 728;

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
  // `moving`: the tiles that had a place before this packing. Only they slide to their new place; a tile placed for
  // the first time (the first packing, or a card that replaced a placeholder) would otherwise slide in from the
  // grid's top-left corner, across the craft at the top of the page.
  const [layout, setLayout] = useState<{ positions: Map<string, { x: number; y: number; width: number }>; moving: Set<string> }>({ positions: new Map(), moving: new Set() });
  const { positions, moving } = layout;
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

  const gap = containerWidth >= MASONRY_ROOMY ? 24 : 20;
  const columnWidth = columns > 0 && containerWidth > 0 ? (containerWidth - gap * (columns - 1)) / columns : 0;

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

      next.set(tile.key, { x: bestStart * (columnWidth + gap), y: bestMax, width: span * columnWidth + (span - 1) * gap });
      const newHeight = bestMax + measuredHeight + gap;
      for (let i = bestStart; i < bestStart + span; i++) columnHeights[i] = newHeight;
    }

    setLayout((previous) => ({ positions: next, moving: new Set([...next.keys()].filter((key) => previous.positions.has(key))) }));
    setHeight(Math.max(0, ...columnHeights) - gap);
  }, [tiles, columns, columnWidth, gap]);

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
      className={packed ? "relative w-full" : "grid w-full grid-cols-2 items-start gap-5 sm:grid-cols-3 md:gap-6 lg:grid-cols-4 min-[1033px]:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8"}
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
              width: pos?.width ?? tileSpan(tile, columns) * columnWidth + (tileSpan(tile, columns) - 1) * gap,
              transform: `translate(${pos?.x ?? 0}px, ${pos?.y ?? 0}px)`,
              opacity: pos ? 1 : 0,
              transition: moving.has(tile.key) ? "transform 200ms ease, opacity 200ms ease" : "opacity 200ms ease",
            } : undefined}
          >
            {tile.render}
          </div>
        );
      })}
    </div>
  );
}

export function TemplateDetail({ template, related, onBack, subscribed = false, signedIn = false, askProfile = false, interactions, categoryTrail = null, previews = null, coloring = null }: { /** It can also be colored on the site. */ coloring?: CraftColoring | null; categoryTrail?: { category: TemplateCategory; parent: TemplateCategory | null } | null; previews?: SheetPreviews | null; template: Template; related: Template[] | null; onBack: () => void; subscribed?: boolean; canAddTemplates?: boolean; signedIn?: boolean; /** Signed in, with no profile yet: offered after a download, never before. */ askProfile?: boolean; interactions: TemplateInteractions }) {
  const router = useRouter();
  const t = useTranslations("craftDetail");
  const galleryT = useTranslations("gallery");
  const unlockLabel = useUnlockLabel();
  const [heartBurst, setHeartBurst] = useState(false);
  const [detailsOpenFor, setDetailsOpenFor] = useState<string | null>(null);
  const [sharePopoverOpen, setSharePopoverOpen] = useState(false);
  const sheetMode = useSheetMode();
  const nativeShare = useNativeShare(template);
  const [savePopoverOpen, setSavePopoverOpen] = useState(false);
  // The one gallery of the page: the photos and the pages to print, each on a tab. Holds the tab it opens on.
  const [galleryOpen, setGalleryOpen] = useState<"photos" | "pages" | null>(null);
  // Replays a one-shot icon animation: the nonce changes on every trigger so the icon remounts.
  const [iconAnimation, setIconAnimation] = useState<{ action: "like" | "share" | "save"; nonce: number } | null>(null);
  const animateIcon = (action: "like" | "share" | "save") => setIconAnimation((current) => ({ action, nonce: (current?.nonce ?? 0) + 1 }));
  const iconAnimationKey = (action: "like" | "share" | "save") => (iconAnimation?.action === action ? iconAnimation.nonce : 0);
  const [downloading, setDownloading] = useState(false);
  const [downloadDone, setDownloadDone] = useState(false);
  const [printing, setPrinting] = useState(false);
  // Which of the two asked for the sign-in, so that one carries on afterwards.
  const [signInOpen, setSignInOpen] = useState<AfterSignIn | null>(null);
  const [madeSignInOpen, setMadeSignInOpen] = useState(false);

  const runDetailPrint = () => { void printTemplate(template).finally(() => setPrinting(false)); };

  const liked = interactions.liked.has(template.id);
  const saved = interactions.saved.has(template.id);
  // Real numbers only, and none while a number is still zero. Someone who likes a craft is always in its count.
  const counts = useTemplateCounts(template.slug);
  const likes = Math.max(counts?.likes ?? 0, liked ? 1 : 0);
  const shares = counts?.shares ?? 0;
  const saves = Math.max(counts?.saves ?? 0, saved ? 1 : 0);
  const likeLabel = t("likeLabel", { count: likes });
  const shareLabel = t("shareLabel", { count: shares });
  const saveLabel = saved ? t("saveLabelSaved", { count: saves }) : t("saveLabel", { count: saves });
  // The page's own number is downloads and prints together, so it only stands in when the fresh ones cannot be read.
  const made = counts ? counts.downloads ?? (template.downloadCount || null) : null;
  // Free accounts download only the crafts marked free, a few a day. Paid crafts, and free ones once the day's
  // are used, lead to the plans instead.
  const quota = useDownloadQuota(!subscribed);
  const alreadyDownloaded = useHasDownloaded(template.id);
  // A free craft they already have can always be got again.
  const canDownload = subscribed || (template.isFree && (quota?.left !== 0 || alreadyDownloaded));

  // Someone signed out is asked for an account first, on every craft. Back from signing in, the same request carries
  // on (see carryOn): a craft that needs a plan then shows the plans, unless their account already has one.
  const requestDownload = () => {
    if (!signedIn) {
      setSignInOpen("download");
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
      setSignInOpen("print");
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

  // Back from signing in: what they tapped before (Download or Print) carries on by itself, once.
  const carryOn = useEffectEvent((action: AfterSignIn) => (action === "print" ? requestPrint() : requestDownload()));
  useEffect(() => {
    if (!signedIn) return;
    const action = takeAfterSignIn(template.slug);
    if (action) queueMicrotask(() => carryOn(action));
  }, [signedIn, template.slug]);

  const handleDoubleTap = () => {
    void interactions.toggleLike(template.id);
    setHeartBurst(true);
    triggerHaptic([10, 25, 14]);
    window.setTimeout(() => setHeartBurst(false), 850);
  };

  // Opened from a set's page, the craft shows that set as a strip to move through. Opened any other way, it shows no set.
  const templateSet = useTemplateSet(template.slug, useSearchParams().get("set"));
  const setStrip = templateSet ? <SetStrip set={templateSet} currentSlug={template.slug} subscribed={subscribed} /> : null;
  const canBeColored = Boolean(coloring), mayColor = coloring?.access === "open";
  // A link straight to the tool, for a craft that needs a plan, leads here and asks for one.
  const askedToColor = useSearchParams().get("color") === "1";
  const answerColor = useEffectEvent(() => { if (mayColor) router.replace(`/color-online/${template.slug}`); else openDownloadLimit("paid"); });
  useEffect(() => { if (canBeColored && askedToColor) queueMicrotask(answerColor); }, [canBeColored, askedToColor]);
  // Placeholders only while the related cards are on their way.
  const discoverySlots: Array<Template | null> = related ?? Array.from({ length: DISCOVERY_PLACEHOLDERS }, () => null);

  const photos = template.galleryImages;
  const photo = template.thumbnailUrl ?? photos[0];
  const heroMedia = (
    <section
      onDoubleClick={(event) => {
        if ((event.target as HTMLElement).closest("button, input")) return;
        handleDoubleTap();
      }}
      className="relative w-full touch-manipulation select-none overflow-hidden"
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

  // Shown whole, also when it has a "|" in it: "Shape Sorting Printable | Kids Learning Activity" is one heading.
  const title = template.name;
  const ageGroup = template.minimumAge != null && template.maximumAge != null
    ? `${template.minimumAge}–${template.maximumAge}`
    : template.minimumAge != null
      ? `${template.minimumAge}+`
      : null;
  // How many sheets: counted in the file itself when its pages are known, else as its author wrote it.
  const isSheetsRow = (label: string) => /^\s*(number|no\.?) of (sheets|pages)\s*$/i.test(label);
  const writtenSheets = Number(template.specs.find((spec) => isSheetsRow(spec.label))?.value.match(/^\s*(\d+)\s*(?:sheets?|pages?)?\s*$/i)?.[1]);
  const sheets = previews?.pageCount || writtenSheets || 0;
  // The main facts in one table, the same rows in the same order on every craft. "DPI 300" and "Resolution 300 DPI" are the same thing, written in one way.
  const isResolutionRow = (label: string) => /^\s*(dpi|resolution)\s*$/i.test(label);
  const isSizeRow = (label: string) => /^\s*((paper|page|sheet) )?size\s*$/i.test(label);
  const isAgeRow = (label: string) => /^\s*ages?( (group|range))?\s*$/i.test(label);
  const isLevelRow = (label: string) => /^\s*(level|difficulty)\s*$/i.test(label);
  const sizeRow = template.specs.find((spec) => isSizeRow(spec.label));
  const resolution = template.specs.find((spec) => isResolutionRow(spec.label))?.value.trim();
  const allRows: Array<{ label: string; value: string }> = [
    ...(sheets ? [{ label: t("specs.sheets"), value: String(sheets) }] : []),
    ...(sizeRow ? [{ label: t("specs.size"), value: sizeRow.value }] : []),
    ...(resolution ? [{ label: t("specs.resolution"), value: /^\d+$/.test(resolution) ? t("specs.dpi", { value: resolution }) : resolution }] : []),
    { label: t("specs.ageGroup"), value: ageGroup === null ? t("specs.allAges") : t("specs.years", { range: ageGroup }) },
    { label: t("specs.level"), value: t(`difficulty.${template.difficulty}`) },
  ];
  // Anything else its author wrote (a list of what is in the file, say), at the end of the table.
  const otherRows = template.specs.filter(({ label }) => !(sheets && isSheetsRow(label)) && !isSizeRow(label) && !isResolutionRow(label) && !isAgeRow(label) && !isLevelRow(label));
  const supplies = [...new Set(template.supplyItems.map((supply) => supply.name.trim()).filter(Boolean).map((name) => name[0].toUpperCase() + name.slice(1)))];
  // What to have ready, apart from the facts about the file.
  const youWillNeed = supplies.length ? (
    <section>
      <h2 className="mb-0.5 text-sm font-semibold">{t("suppliesRequired")}</h2>
      <p className="text-sm leading-5 text-black/70">{supplies.join(", ")}</p>
    </section>
  ) : null;
  const specsTable = (
    <section>
      <h2 className="mb-1.5 text-sm font-semibold">{t("printableDetails")}</h2>
      <dl className="overflow-hidden rounded-2xl border bg-white border-black/10 text-[13px] leading-[18px] min-[900px]:rounded-lg min-[900px]:text-[12px] min-[900px]:leading-4">
        {[...allRows, ...otherRows].map(({ label, value }, index) => <SpecRow key={`${label}-${index}`} label={label} value={value} first={index === 0} />)}
      </dl>
    </section>
  );

  // One small pile, just above the sound button, opens the gallery: the photos and the sheets to print, each on a tab
  // inside it. One photo adds nothing to the page, so the photos need at least two, as on the cards.
  const stacks = photos.length > 1 || previews?.images.length ? (
    <>
      {photos.length > 1
        ? <StackButton label={t("seePhotos", { count: photos.length })} onOpen={() => setGalleryOpen("photos")} stack={<PhotoStack photos={photos} size={44} />} />
        : previews?.images.length ? <StackButton label={t("seeWhatYouGet")} onOpen={() => setGalleryOpen("pages")} stack={<PhotoStack photos={previews.images} total={previews.pageCount} size={44} />} /> : null}
    </>
  ) : null;

  // Phones: Download and Print are in a row of their own right under the video (actionBar). On the video: the others in a column at the bottom right, each with its count under it. Wide screens have the
  // row over the title and the two tall tiles instead. Without a plan (or once
  // today’s free ones are used) tapping them says what is needed.
  const railButton = "flex h-14 w-14 cursor-pointer touch-manipulation select-none flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-semibold leading-none tabular-nums transition active:scale-90";
  // Print, Like, Share and Save: the icon straight on the video, with its count under it except on Print, which has a tile behind it (.video-icon).
  const railIcon = `${railButton} video-icon text-white`;
  // A video has its sound button in the bottom right corner, and the column stands on it. Without one the column goes down to the corner.
  const hasVideo = Boolean(template.videoSrc || template.videoEmbedUrl);
  // A free craft says so on its button, to people without a plan: for them it is the difference from the other crafts.
  // A free craft says so in a small yellow tag on the corner of the Download button, so the name stays one word.
  const showFreeTag = template.isFree && !subscribed;
  const downloadLabel = t("download");
  const freeTag = (corner: string) => showFreeTag && !downloading && !downloadDone ? (
    <span className={`pointer-events-none absolute z-10 rotate-3 rounded-full bg-[#ffd23f] px-2 py-0.5 text-[10px] font-bold uppercase leading-4 tracking-wide text-black shadow-[0_1px_3px_rgba(0,0,0,0.25)] animate-icon-pop ${corner}`}>{t("freeTag")}</span>
  ) : null;
  // The Download button is highlighted when the page opens (.attention-download), unless they already have this craft.
  const highlightDownload = !alreadyDownloaded && !downloading && !downloadDone;
  const videoActions = (
    <>
    {/* A soft shade along the top, so the white back arrow shows on a bright craft too. The icons down the side have a shadow of their own (.video-icon) and nothing behind them. */}
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-[8] h-36 bg-gradient-to-b from-black/35 to-transparent min-[900px]:hidden" />
    <div role="group" aria-label={t("craftActions")} className={`absolute right-3 z-20 flex flex-col gap-2 min-[900px]:hidden ${hasVideo ? "bottom-20" : "bottom-4"}`}>
      <button type="button" aria-label={likeLabel} aria-pressed={liked} onClick={() => { animateIcon("like"); triggerHaptic(12); void interactions.toggleLike(template.id); }} className={railIcon}>
        <Heart key={iconAnimationKey("like")} className={`h-6 w-6 shrink-0 ${liked ? "text-red-500" : ""} ${iconAnimation?.action === "like" && liked ? "animate-icon-pop" : ""}`} fill={liked ? "currentColor" : "none"} aria-hidden="true" />
        {likes ? shortCount(likes) : null}
      </button>
      <button type="button" aria-label={shareLabel} aria-haspopup="dialog" onClick={() => { animateIcon("share"); triggerHaptic(12); if (!(sheetMode && nativeShare())) setSharePopoverOpen(true); }} className={railIcon}>
        <Share2 key={iconAnimationKey("share")} className={`h-6 w-6 shrink-0 ${iconAnimation?.action === "share" ? "animate-icon-wiggle" : ""}`} aria-hidden="true" />
        {shares ? shortCount(shares) : null}
      </button>
      <button type="button" aria-label={saveLabel} aria-haspopup="dialog" onClick={() => { triggerHaptic(12); setSavePopoverOpen(true); }} className={railIcon}>
        <Bookmark key={iconAnimationKey("save")} className={`h-6 w-6 shrink-0 ${iconAnimation?.action === "save" && saved ? "animate-icon-pop" : ""}`} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
        {saves ? shortCount(saves) : null}
      </button>
      {stacks}
    </div>
    </>
  );
  // Like, Share and Save on wide screens: three separate grey buttons in a row above the title, made just like Download and
  // Print below: as tall, the same corners, and from the left the icon, a thin line, then the name with its number under it.
  // Where the buttons are narrower the line goes and the words are smaller, and where the card's side is narrowest only the
  // icon and the number are left, in the middle.
  const reactionTile = "group flex h-[76px] min-w-0 cursor-pointer touch-manipulation select-none items-center justify-start gap-2.5 rounded-2xl bg-[#f2f2f2] pl-3.5 pr-2 text-left text-black transition hover:bg-[#e9e9e9] active:scale-[0.98] @max-[27rem]:gap-1.5 @max-[27rem]:pl-2 @max-[27rem]:pr-1 @max-[21rem]:justify-center @max-[21rem]:gap-1.5 @max-[21rem]:px-1.5";
  const reactionIcon = "h-7 w-7 shrink-0 @max-[27rem]:h-[22px] @max-[27rem]:w-[22px]";
  const reactionDivider = <span aria-hidden="true" className="h-9 w-px shrink-0 bg-black/[0.08] @max-[27rem]:hidden" />;
  const reactionWords = (name: string, count: number) => (
    <>
      <span className="min-w-0 @max-[21rem]:hidden">
        <span className="block truncate text-[15px] font-semibold leading-[1.15] @max-[27rem]:text-[13px]">{name}</span>
        <span className="mt-1 block text-xs font-medium leading-[1.15] tabular-nums text-black/55">{shortCount(count)}</span>
      </span>
      {count ? <span className="hidden text-sm font-semibold tabular-nums @max-[21rem]:inline">{shortCount(count)}</span> : null}
    </>
  );
  const reactionTiles = (
    <div className="@container"><div data-reactions="" className="grid grid-cols-3 gap-2">
      <button type="button" aria-label={likeLabel} aria-pressed={liked} onClick={() => { animateIcon("like"); triggerHaptic(12); void interactions.toggleLike(template.id); }} className={reactionTile}>
        <Heart key={iconAnimationKey("like")} className={`${reactionIcon} transition-transform group-hover:scale-110 motion-reduce:transition-none ${liked ? "text-red-500" : ""} ${iconAnimation?.action === "like" && liked ? "animate-icon-pop" : ""}`} fill={liked ? "currentColor" : "none"} strokeWidth={2.25} aria-hidden="true" />
        {reactionDivider}
        {reactionWords(t("likes", { count: 0, short: "0" }), likes)}
      </button>
      <Popover open={!sheetMode && sharePopoverOpen} onOpenChange={setSharePopoverOpen}>
        <PopoverTrigger aria-label={shareLabel} onClick={() => { animateIcon("share"); triggerHaptic(12); }} className={reactionTile}>
          <Share2 key={iconAnimationKey("share")} className={`${reactionIcon} transition-transform group-hover:scale-110 motion-reduce:transition-none ${iconAnimation?.action === "share" ? "animate-icon-wiggle" : ""}`} strokeWidth={2.25} aria-hidden="true" />
          {reactionDivider}
        {reactionWords(t("shares", { count: 0, short: "0" }), shares)}
        </PopoverTrigger>
        <PopoverContent>
          <PopoverTitle>{t("shareTemplate")}</PopoverTitle>
          <PopoverDescription className="sr-only">{t("chooseWhereToShare", { name: template.name })}</PopoverDescription>
          <ShareOptionsGrid template={template} onClose={() => setSharePopoverOpen(false)} />
        </PopoverContent>
      </Popover>
      <Popover open={!sheetMode && savePopoverOpen} onOpenChange={setSavePopoverOpen}>
        <PopoverTrigger aria-label={saveLabel} onClick={() => triggerHaptic(12)} className={reactionTile}>
          <Bookmark key={iconAnimationKey("save")} className={`${reactionIcon} transition-transform group-hover:scale-110 motion-reduce:transition-none ${iconAnimation?.action === "save" && saved ? "animate-icon-pop" : ""}`} fill={saved ? "currentColor" : "none"} strokeWidth={2.25} aria-hidden="true" />
          {reactionDivider}
        {reactionWords(t("saves", { count: 0, short: "0" }), saves)}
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
    </div></div>
  );
  // Download and Print give the file in the paper size chosen in Profile, the one place it is set.
  // Phones: the same two in a row right under the video, before the title. They look like the rest of the page (the
  // rounded grey boxes), equally wide, with Download the dark one. Under each name, one short reason to tap: how many pages the
  // file has, and that printing starts at once. A long name (other languages) takes two lines instead of being cut, and on a small phone, where the row is narrow, the icons give their room to the words.
  const actionButton = "flex min-h-[60px] min-[900px]:min-h-[76px] min-[900px]:gap-3 min-[900px]:pl-4 cursor-pointer touch-manipulation select-none items-center justify-start gap-2.5 rounded-2xl py-1.5 pl-3.5 pr-2 text-left transition active:scale-[0.98] disabled:opacity-90";
  // The icon stands at the left edge with nothing behind it, and the words start beside it, in line in both buttons.
  // Short names (English, Spanish) leave room for a smaller icon in a narrow row too, as on a laptop, where the card's side
  // is slim. Long names (German, French) and wide letters (Japanese) need that room for themselves. (Signs that stand on a
  // letter, as in Hindi, take no room.)
  const nameWidth = (name: string) => [...name.replace(/\p{M}/gu, "")].reduce((sum, letter) => sum + (letter.charCodeAt(0) > 0x2e80 ? 1 : 0.56), 0);
  const longestName = Math.max(nameWidth(t("download")), nameWidth(t("print")));
  const roomForIcons = longestName <= 5.2;
  // The longer a name, the wider the row in which the icon and its line already make way for it, or its last letters would be cut off.
  const gone = longestName > 7 ? "@max-[21.5rem]:hidden min-[900px]:@max-[24.5rem]:hidden" : "@max-[19.5rem]:hidden min-[900px]:@max-[22.5rem]:hidden";
  const actionIcon = `flex shrink-0 items-center justify-center [&>svg]:h-6 [&>svg]:w-6 min-[900px]:[&>svg]:h-7 min-[900px]:[&>svg]:w-7 ${roomForIcons ? "@max-[16.5rem]:hidden @max-[19.5rem]:[&>svg]:h-[22px]! @max-[19.5rem]:[&>svg]:w-[22px]!" : gone}`;
  const actionTight = roomForIcons ? "@min-[16.5rem]:@max-[19.5rem]:gap-2! @min-[16.5rem]:@max-[19.5rem]:pl-2.5!" : "";
  // Only Download and Print: the crayons on Color online reach over its padding, up to its edge.
  const actionEndTight = roomForIcons ? "@min-[16.5rem]:@max-[19.5rem]:pr-1!" : "";
  const actionNameTight = roomForIcons ? "@min-[16.5rem]:@max-[19.5rem]:text-[15px]!" : "";
  // A thin line stands between the icon and the words.
  const actionDivider = `h-7 min-[900px]:h-9 w-px shrink-0 ${roomForIcons ? "@max-[19.5rem]:hidden" : gone}`;
  const actionName = "block text-[15px] font-semibold leading-[1.15] min-[900px]:text-[17px]";
  const actionHint = "mt-0.5 block text-[10px] font-medium leading-[1.15] min-[900px]:mt-1 min-[900px]:text-xs";
  // The same row is used twice: under the video on phones (actionBar), and at the foot of the card on wide screens.
  const actionRow = (
    <div role="group" aria-label={t("getThisCraft")} data-keep-clear="" className="@container">
      {/* Coloring sheets only, and the brightest of the three: a paid one asks for a plan instead of opening. */}
      {coloring ? (
        <Link prefetch={false} href={`/color-online/${template.slug}`} aria-haspopup={mayColor ? undefined : "dialog"} onNavigate={(event) => { if (mayColor) startNavigationProgress(`/color-online/${template.slug}`); else { event.preventDefault(); openDownloadLimit("paid"); } }} className={`${actionButton} ${actionTight} mb-2 w-full bg-[#ffd23f] text-black hover:bg-[#ffc91f]`}>
          <span aria-hidden="true" className={actionIcon}><Palette strokeWidth={2.25} /></span>
          <span aria-hidden="true" className={`${actionDivider} bg-black/15`} />
          <span className="min-w-0">
            <span className={actionName}>{t("colorOnline")}</span>
            <span className={`${actionHint} text-black/65`}>{t("colorOnlineHint")}</span>
          </span>
          <ButtonTools />
        </Link>
      ) : null}
      <div className="flex gap-2">
      <button type="button" onClick={requestDownload} disabled={downloading} aria-busy={downloading} className={`${actionButton} ${actionTight} ${actionEndTight} relative min-w-0 flex-1 basis-0 bg-brand text-white hover:bg-[#8721d9] ${highlightDownload ? "attention-download" : ""}`}>
        {freeTag("-top-2 right-2")}
        <span aria-hidden="true" className={actionIcon}>
          {downloading ? <DownloadingIcon /> : downloadDone ? <Check className="animate-icon-pop" strokeWidth={2.5} /> : <Download strokeWidth={2.25} />}
        </span>
        <span aria-hidden="true" className={`${actionDivider} bg-white/15`} />
        <span className="min-w-0">
          <span className={`${actionName} ${actionNameTight} text-balance`}>{downloading ? t("gettingReady") : downloadDone ? t("done") : downloadLabel}</span>
          {sheets ? <span className={`${actionHint} text-white/65`}>{t("pagesCount", { count: sheets })}</span> : null}
        </span>
      </button>
      {template.canPrint ? (
        <button type="button" onClick={requestPrint} disabled={printing} aria-busy={printing} className={`${actionButton} ${actionTight} ${actionEndTight} min-w-0 flex-1 basis-0 bg-[#f2f2f2] text-black hover:bg-[#e9e9e9]`}>
          <span aria-hidden="true" className={actionIcon}>
            {printing ? <PrintingIcon /> : <Printer strokeWidth={2.25} />}
          </span>
          <span aria-hidden="true" className={`${actionDivider} bg-black/[0.08]`} />
          <span className="min-w-0">
            <span className={`${actionName} ${actionNameTight}`}>{printing ? t("gettingReady") : t("print")}</span>
            <span className={`${actionHint} text-black/55`}>{t("printHint")}</span>
          </span>
        </button>
      ) : null}
      </div>
    </div>
  );
  const actionBar = <div className="-mb-2 min-[900px]:hidden">{actionRow}</div>;
  const shopSupplies = (template.affiliateProducts ?? []).length ? (
      <section>
        <h2 className="mb-1 text-sm font-semibold">{t("shopSupplies")}</h2>
        <div className="-mx-1 -mb-5 flex snap-x gap-2 overflow-x-auto px-1 pb-5 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {template.affiliateProducts.map((product) => (
            <a key={product.name} href={product.href} target="_blank" rel="sponsored noopener noreferrer" aria-label={product.name} className="group block w-[21%] shrink-0 snap-start transition-transform duration-300 ease-out hover:-rotate-2">
              <span className="relative block rounded-xl bg-white p-1.5 pb-2.5 shadow-lg">
                {product.imageUrl ? <Image src={product.imageUrl} alt="" width={160} height={160} className="aspect-square w-full rounded-lg object-contain" /> : null}
                <span className="absolute bottom-0 left-1/2 max-w-[90%] -translate-x-1/2 translate-y-1/2 truncate rounded-md bg-white px-2 py-0.5 text-[10px] font-medium leading-3.5 text-black min-[900px]:text-[11px]">{product.shortName}</span>
              </span>
            </a>
          ))}
        </div>
      </section>
    ) : null;
  // On phones everything about the craft is folded under its title, closed at first, so the crafts below come into view.
  // Wide screens show it all: there it has its own side.
  const detailsOpen = detailsOpenFor === template.id;
  const folded = !detailsOpen ? "max-[899px]:hidden" : "";
  const needsPlan = !subscribed && !template.isFree;
  const gallerySets: GallerySet[] = [
    ...(photos.length > 1 ? [{ id: "photos", label: galleryT("photos"), images: photos, alts: template.galleryAltText }] : []),
    // The pages as they print, watermarked. A craft that needs a plan has the way to it under them.
    ...(previews?.images.length ? [{ id: "pages", label: galleryT("pages"), images: previews.images, alts: previews.images.map((_, index) => t("pageOf", { page: index + 1, name: template.name })), plain: true, footer: needsPlan ? <button type="button" onClick={() => { setGalleryOpen(null); requestDownload(); }} className="mx-auto flex h-14 w-full max-w-md items-center justify-center gap-2.5 rounded-2xl bg-brand px-4 text-base font-semibold text-white transition active:scale-[0.98] hover:bg-brand/90"><Lock className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />{unlockLabel(previews.pageCount)}</button> : null }] : []),
  ];
  // What opens over the page.
  const overlays = (
    <>
      {sheetMode && sharePopoverOpen ? <ShareSheet template={template} onClose={() => setSharePopoverOpen(false)} /> : null}
      {sheetMode && savePopoverOpen ? <SaveSheet template={template} interactions={interactions} onClose={() => setSavePopoverOpen(false)} onChange={(active) => { if (active) animateIcon("save"); }} /> : null}
      {signInOpen ? <SignInSheet resume={{ slug: template.slug, action: signInOpen }} onClose={() => setSignInOpen(null)} /> : null}
      {madeSignInOpen ? <SignInSheet title={t("signInForStickers")} onClose={() => setMadeSignInOpen(false)} /> : null}
      {galleryOpen ? <TemplateGallery template={template} startSet={galleryOpen} sets={gallerySets} onClose={() => setGalleryOpen(null)} /> : null}
    </>
  );

  const tiles: MasonryTile[] = [
    {
      key: template.id,
      // Full width up to 1279px (5 columns). On laptops 4 of the 6 columns, so the side with the words is not squeezed beside
      // the video. On large screens half of the row, 4 of 8, where the card is split evenly and the video stops short of the
      // bottom of the screen.
      span: (columns) => (columns >= 8 ? columns / 2 : columns >= 6 ? 4 : columns),
      render: (
        // Like a pin opened on a board: the video on one side, everything about the craft on the other, and more crafts
        // around it. On phones and portrait tablets it is one column, no wider than a portrait video that fits the screen.
        <article className={`mx-auto w-full ${coloring ? "max-[899px]:max-w-[max(16rem,calc((100svh-17rem)*0.5625))]" : "max-[899px]:max-w-[max(16rem,calc((100svh-12.75rem)*0.5625))]"} min-[900px]:grid min-[900px]:grid-cols-[minmax(0,min(55%,calc((100svh-6.5rem)*0.5625)))_minmax(0,1fr)] min-[1536px]:grid-cols-[minmax(0,min(50%,calc((100svh-11rem)*0.5625)))_minmax(0,1fr)] min-[900px]:overflow-clip min-[900px]:rounded-3xl min-[900px]:bg-white min-[900px]:shadow-[0_0_0_1px_rgba(0,0,0,0.1)]`}>
          {/* Edge to edge: the full width of a phone's screen, and the whole side of the card on wide screens. It takes the
              video's own shape, so there are no bands around it, and stays in view while a longer card scrolls. */}
          <div className="relative min-[900px]:overflow-clip">
            {/* Where the other side is longer, a soft blur of the same picture carries on under the video. */}
            {photo ? <Image src={photo} alt="" aria-hidden="true" fill sizes="64px" className="hidden scale-125 object-cover blur-2xl min-[900px]:block" /> : null}
            <div className="relative overflow-hidden bg-[#f2f2f2] max-md:-mx-3 max-md:-mt-2 md:max-[899px]:rounded-3xl min-[900px]:sticky min-[900px]:top-0">
              {heroMedia}
              <BackButton onClick={onBack} tone="overlay" className="video-icon absolute left-3 top-3 z-20 md:max-[900px]:hidden" />
              {videoActions}
              {stacks ? <div className="absolute bottom-20 right-4 z-10 hidden flex-col gap-2 min-[900px]:flex">{stacks}</div> : null}
            </div>
          </div>

          {/* On wide screens this side is exactly as tall as the video: what doesn't fit scrolls in here, above the Download
              and Print buttons. */}
          <div className="min-w-0 min-[900px]:relative min-[900px]:min-h-120">
          <div className="flex flex-col gap-5 pt-3 min-[900px]:absolute min-[900px]:inset-0 min-[900px]:gap-0 min-[900px]:p-0">
            <div data-detail-scroll="" className="flex flex-col gap-5 min-[900px]:min-h-0 min-[900px]:flex-1 min-[900px]:overflow-y-auto min-[900px]:px-4 min-[900px]:pb-5 min-[900px]:pt-4 [&>*]:shrink-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="max-[899px]:hidden">{reactionTiles}</div>
            {actionBar}
            {askProfile && alreadyDownloaded ? <ProfileCard next={`/t/${template.slug}`} /> : null}
            {/* On phones a grey box: the title, and everything else folded under it. On wide screens there is no box and nothing is folded. */}
            <div className="rounded-2xl bg-[#f2f2f2] min-[900px]:contents [&>*]:shrink-0">
            <div>
              {/* The category and the tags are for wide screens only. */}
              {template.categorySlug ? (
                <nav aria-label={t("category")} className="mb-1 hidden w-fit text-[13px] leading-5 min-[900px]:block">
                  <Link prefetch={false} href={categoryTrail?.parent ? categoryPath(categoryTrail.parent.slug, categoryTrail.category.slug) : categoryPath(template.categorySlug)} aria-label={t("browseCategory", { name: template.category })} className="text-black/55 transition hover:text-black">{template.category}</Link>
                </nav>
              ) : null}
              {/* One heading for all screens. The text is always in the page, also while it is folded: search engines read it there. */}
              <div className="relative max-[899px]:flex max-[899px]:min-h-12 max-[899px]:items-center max-[899px]:gap-3 max-[899px]:px-4 max-[899px]:py-2.5">
                <div className="min-w-0 flex-1">
                  <h1 className="text-base font-semibold leading-snug tracking-tight min-[900px]:text-balance min-[900px]:text-[22px] min-[900px]:leading-tight min-[1536px]:text-[27px]">
                    <span className={`block ${detailsOpen ? "" : "max-[899px]:truncate"}`}>{title}</span>
                  </h1>
                  {/* Downloads, then how many families made it and the "We made it" pill: one quiet line under the title. With nothing to say it takes no room, so the title sits right above the description. */}
                  <div className="mt-1 flex empty:hidden items-center divide-x divide-black/15 whitespace-nowrap text-xs font-medium leading-4 text-black/60 min-[900px]:mb-3 min-[900px]:mt-2 min-[900px]:text-[13px] [&>*]:px-2.5 [&>*:first-child]:pl-0">
                    {(counts ? made : template.downloadCount) ? <DownloadedBy count={counts ? made : null} faces={counts ? made ?? 0 : template.downloadCount} /> : null}
                    {SHOW_MADE_IT ? <MadeItInline key={template.id} templateId={template.id} slug={template.slug} templateName={template.name} signedIn={signedIn} onNeedSignIn={() => setMadeSignInOpen(true)} /> : null}
                  </div>
                </div>
                <ChevronDown className={`h-5 w-5 shrink-0 transition-transform motion-reduce:transition-none min-[900px]:hidden ${detailsOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                <button type="button" aria-label={t("detailsOf", { title })} aria-expanded={detailsOpen} aria-controls="craft-details" onClick={() => setDetailsOpenFor(detailsOpen ? null : template.id)} className="absolute inset-0 touch-manipulation rounded-2xl min-[900px]:hidden" />
              </div>
              <div id="craft-details" className={`${folded} max-[899px]:px-4 max-[899px]:pb-4`}>
                {template.badge ? <span className="mt-2 inline-flex w-fit rounded-full bg-[#f2eee8] px-2.5 py-0.5 text-xs font-medium text-black/70">{template.badge}</span> : null}
                {template.description?.trim() ? <DetailDescription key={template.id} description={template.description} /> : null}
                {template.tags.length ? <div className="mt-2.5 hidden min-[900px]:block"><TagRow key={template.id} tags={template.tags} labels={template.tagLabels} /></div> : null}
                <div className="mt-4">{specsTable}</div>
                {youWillNeed ? <div className="mt-4">{youWillNeed}</div> : null}
              </div>
            </div>

            {shopSupplies || setStrip ? <div className={`flex flex-col gap-5 ${folded} max-[899px]:px-4 max-[899px]:pb-4`}>{shopSupplies}{setStrip}</div> : null}
            </div>
            </div>

            {/* Always in view under the part that scrolls, which fades out where it goes on. */}
            <div className="relative hidden shrink-0 flex-col gap-2.5 bg-white px-4 pb-4 pt-2 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-6 before:bg-linear-to-t before:from-white before:to-transparent min-[900px]:flex">{actionRow}</div>

          </div>
          </div>
        </article>
      ),
    },
    // A coloring craft's own pages come first, in the colors its admin saw, and then the related crafts.
    ...(coloring?.pages ?? []).map((page, index): MasonryTile => ({
      key: `color-page-${page.page}`,
      span: 1,
      render: <ColorPageCard page={page} name={template.name} href={colorPath({ slug: template.slug, page: page.page, only: coloring?.pages.length === 1 })} eager={index < 4} onLocked={mayColor ? undefined : () => openDownloadLimit("paid")} />,
    })),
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
      {overlays}
      {/* Phones have the bottom bar here. Tablets (768–1032px) have this full top navigation instead. */}
      {/* On portrait tablets (768–899px) the bar has the back button; everywhere else it is on the video. */}
      <div className="hidden shrink-0 md:block">
        <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} onTabChange={(tab) => { startNavigationProgress(tabRoute(tab)); router.push(tabRoute(tab)); }} alwaysShowNav onBack={onBack} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="w-full px-3 pb-28 pt-2 md:px-5 md:pb-16">
          <MasonryGrid tiles={tiles} />
        </div>
      </div>
      <div className="md:hidden"><BottomNav subscribed={subscribed} active="templates" onChange={(tab) => { startNavigationProgress(tabRoute(tab)); router.push(tabRoute(tab)); }} /></div>
    </main>
  );
}

// A description of up to this many lines is shown whole. A longer one is cut to fewer, with "Read more" in the same line.
const WHOLE_DESCRIPTION_LINES = 4;
const CUT_DESCRIPTION_LINES = 2;

const tagHref = (tag: string) => `/tags/${tag.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

const DOWNLOAD_FACES = ["Maple", "Juniper", "Willow"];

/** "17 downloads" with a few drawn faces, never more faces than downloads. The line keeps its place until the number is known. */
function DownloadedBy({ count, faces }: { count: number | null; faces: number }) {
  const t = useTranslations("craftDetail");
  return (
    <span className={`flex items-center gap-1.5 text-xs min-[900px]:text-[13px] font-medium tracking-normal text-black/60 ${count ? "" : "invisible"}`}>
      <span aria-hidden="true" className="flex -space-x-1.5">
        {DOWNLOAD_FACES.slice(0, faces).map((name) => <Avatar key={name} variant="beam" name={name} colors={AVATAR_COLORS} className="h-5 w-5 shrink-0 rounded-full ring-2 ring-[#f2f2f2] min-[900px]:ring-white" />)}
      </span>
      <span className="tabular-nums">{t("downloads", { count: count ?? 0, short: count ? shortCount(count) : "" })}</span>
    </span>
  );
}

/** What a craft is about. "Read more" is only there when a good part of the text is hidden, never for a short text. */
function DetailDescription({ description }: { description: string }) {
  const t = useTranslations("craftDetail");
  const readMore = t("readMore");
  const textRef = useRef<HTMLParagraphElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  // How many words fit before "… Read more". Null: all of them are shown. Undefined: not measured yet.
  const [fits, setFits] = useState<number | null | undefined>(undefined);
  const text = description.trim().replace(/\s*\n\s*/g, "\n");
  const words = useMemo(() => text.split(/\s+/), [text]);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    let width = 0;
    const observer = new ResizeObserver(() => {
      if (!el.clientWidth || el.clientWidth === width) return;
      width = el.clientWidth;
      // Measured in an unseen copy, so the text on the page does not flicker.
      const copy = el.cloneNode(false) as HTMLParagraphElement;
      copy.style.cssText = `position:absolute;visibility:hidden;display:block;overflow:visible;width:${width}px`;
      el.after(copy);
      const lineHeight = Number.parseFloat(window.getComputedStyle(el).lineHeight);
      const lines = () => Math.round(copy.clientHeight / lineHeight);
      copy.textContent = text;
      let count: number | null = null;
      if (lines() > WHOLE_DESCRIPTION_LINES) {
        const more = document.createElement("b");
        more.style.fontWeight = "600";
        more.textContent = readMore;
        let low = 1;
        let high = words.length;
        while (low < high) {
          const middle = Math.ceil((low + high) / 2);
          copy.replaceChildren(`${words.slice(0, middle).join(" ")}… `, more);
          if (lines() > CUT_DESCRIPTION_LINES) high = middle - 1;
          else low = middle;
        }
        count = low;
      }
      copy.remove();
      setFits(count);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [text, words, readMore]);

  const cut = typeof fits === "number";
  return (
    <p ref={textRef} className={`mt-1.5 whitespace-pre-line break-words text-sm leading-5 text-black/70 ${fits === undefined && text.length > 200 ? "line-clamp-2" : ""}`}>
      {cut && !expanded ? `${words.slice(0, fits).join(" ").replace(/[.,;:!?…]+$/, "")}… ` : `${text} `}
      {cut ? <button type="button" aria-expanded={expanded} onClick={() => setExpanded((current) => !current)} className="-my-2 py-2 font-semibold text-black underline-offset-2 hover:underline">{expanded ? t("showLess") : readMore}</button> : null}
    </p>
  );
}

/** The tags that fit in one row, and "+3" for the others: a tap shows them all. */
function TagRow({ tags, labels }: { tags: string[]; labels?: Record<string, string> }) {
  const t = useTranslations("craftDetail");
  const listRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [fits, setFits] = useState(tags.length);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const gap = 6;
    const moreWidth = 36;
    const observer = new ResizeObserver(() => {
      // Tags that are not shown keep their width, so they can be measured all the time.
      const widths = [...list.querySelectorAll<HTMLElement>("[data-tag]")].map((tag) => tag.offsetWidth + gap);
      const room = list.clientWidth + gap;
      if (widths.reduce((sum, width) => sum + width, 0) <= room) return setFits(widths.length);
      let used = moreWidth + gap;
      let count = 0;
      while (count < widths.length && used + widths[count] <= room) used += widths[count++];
      setFits(Math.max(1, count));
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, []);

  const chip = "h-6 items-center rounded-md bg-[#f2f2f2] px-2 text-[11px] transition hover:bg-[#e9e9e9]";
  return (
    <div ref={listRef} className={`relative flex gap-1.5 ${open ? "flex-wrap" : "h-6 overflow-hidden"}`}>
      {tags.map((tag, index) => <Link prefetch={false} key={tag} data-tag="" href={tagHref(tag)} className={`${chip} inline-flex max-w-[calc(100%-2.75rem)] shrink-0 text-black/65 hover:text-black ${!open && index >= fits ? "invisible absolute" : ""}`}><span className="truncate">{labels?.[tag] ?? tag}</span></Link>)}
      {fits < tags.length ? <button type="button" aria-expanded={open} aria-label={open ? t("showFewerTags") : t("showMoreTags", { count: tags.length - fits })} onClick={() => setOpen((current) => !current)} className={`${chip} flex shrink-0 font-semibold tabular-nums`}>{open ? t("showLess") : `+${tags.length - fits}`}</button> : null}
    </div>
  );
}

/** One row of the table. A label or value too long for its line ends in "…", and a tap on the row shows all of it. */
function SpecRow({ label, value, first }: { label: string; value: string; first: boolean }) {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const observer = new ResizeObserver(() => {
      // Only a closed row can tell: an open one shows everything.
      if (row.dataset.open === undefined) setLong([...row.querySelectorAll("[data-cut], [data-cut] button")].some((cell) => cell.scrollWidth > cell.clientWidth));
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  const cell = open ? "break-words" : "truncate";
  return (
    <div ref={rowRef} data-open={open ? "" : undefined} onClick={long ? () => setOpen((current) => !current) : undefined} className={`flex justify-between gap-4 px-3 py-1.5 min-[900px]:gap-3 min-[900px]:px-2.5 min-[900px]:py-1 ${first ? "" : "border-t border-black/[0.06]"} ${long ? "cursor-pointer transition-colors hover:bg-black/[0.03]" : ""}`}>
      <dt data-cut="" className={`max-w-[45%] shrink-0 text-black/60 ${cell}`}>{label}</dt>
      <dd data-cut="" className={`min-w-0 text-right font-medium ${cell}`}>
        {/* The row takes the tap; the button is for keyboards and screen readers. */}
        {long ? <button type="button" aria-expanded={open} title={open ? undefined : value} className={`max-w-full text-right ${cell}`}>{value}</button> : value}
      </dd>
    </div>
  );
}

// One white capsule of the bottom navigation: solid, with a soft shadow that lifts it off the page.
const NAV_CAPSULE = "pointer-events-auto rounded-[22px] bg-white shadow-[0_6px_24px_rgba(0,0,0,0.14),0_0_0_1px_rgba(0,0,0,0.05)]";

export function BottomNav({ active, onChange, nowPlaying, subscribed }: { /** Whether the visitor has a plan. Pages that know pass it: those without one get a Subscribe item. */ subscribed?: boolean; active: Tab; onChange: (tab: Tab) => void; nowPlaying?: { story: Story; progress: number; playing: boolean; onOpen: () => void; onTogglePlaying: () => void } }) {
  const t = useTranslations("craftProfile");
  const dark = active === "stories";
  const pathname = usePathname();
  const signedIn = useSignedInHint();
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
  const underReview = useUnderReview();
  const items: { tab: Tab; label: string; icon: NavIconName; /** A page outside the tabs: the item is a plain link to it. */ href?: string; }[] = [
    // Home is the logo beside the capsule.
    { tab: "browse", label: t("navCategories"), icon: "browse" },
    { tab: "search", label: t("navSearch"), icon: "search" },
    // The way to the plans, for everyone without one. Left out where the page does not know (so a subscriber is never asked).
    ...(subscribed === false && !underReview ? [{ tab: "profile" as Tab, label: t("navSubscribe"), icon: "subscribe" as NavIconName, href: "/subscription" }] : []),
    // Subscribers have that place for their library: the page of their collections, liked crafts and downloads.
    ...(subscribed ? [{ tab: "profile" as Tab, label: t("navLibrary"), icon: "saved" as NavIconName, href: "/saved" }] : []),
    // { tab: "products", label: "Products", icon: "products" },
    // Signed out, there is no profile yet: the same place leads to joining, and back to this page after.
    signedIn ? { tab: "profile", label: t("navProfile"), icon: "profile" } : { tab: "profile", label: t("navJoinFree"), icon: "profile", href: `/login?next=${encodeURIComponent(pathname)}` },
  ];

  return (
    <>
    <nav className="mobile-nav" aria-label={t("navMain")} data-hidden={hidden && !searchOpen && active !== "search" ? "true" : undefined} data-raised={searchOpen ? "true" : undefined}>
      {/* The logo is the home button, on its own; the other tabs sit in one capsule beside it. A dark ring marks it while home is showing. */}
      <Link prefetch={false} href="/" aria-label={t("navHome")} aria-current={active === "templates" && !searchOpen ? "page" : undefined} onNavigate={(event) => { event.preventDefault(); triggerHaptic(10); setSearchOpen(false); onChange("templates"); }} className={`${NAV_CAPSULE} relative block h-[58px] w-[58px] shrink-0 overflow-hidden transition active:scale-95 ${active === "templates" && !searchOpen ? "ring-2 ring-black" : ""}`}>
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
                aria-label={t("openStory", { title: nowPlaying.story.title })}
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
                if (item.href) { setSearchOpen(false); startNavigationProgress(browserHref(item.href)); return; }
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
              <span className="truncate">{item.label}{subscribed && item.icon === "profile" ? <span className="sr-only">{t("proMemberSuffix")}</span> : null}</span>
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

  if (name === "profile") return <UserAvatar className="h-6 w-6" />;
  // The colour comes from the nav item: black for the page being looked at, a little faded for the others.
  return <Icon className="h-6 w-6" />;
}

function StoryThumbnailIcon({ story, progress, playing, dark, onTogglePlaying }: { story: Story; progress: number; playing: boolean; dark: boolean; onTogglePlaying: () => void }) {
  const t = useTranslations("craftProfile");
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
          aria-label={playing ? t("pause") : t("play")}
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
    <Link prefetch={false} href={href} onClick={() => startNavigationProgress(browserHref(href))} className="group block min-w-0 text-left transition active:scale-[0.98]">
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
  const t = useTranslations("craftProfile");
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
        <p className="text-sm font-medium text-black/60">{t("noSavedCrafts")}</p>
        <p className="mt-1 text-xs text-black/55">{t("savedAppearHere")}</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:gap-x-5">
      {collections.map((collection, position) => (
        <DeckCard key={collection.id} href={`/collections/${collection.id}`} picture={previewImages[collection.templateIds[0]]} name={collection.name} caption={t("craftCount", { count: collection.templateIds.length })} eager={position < 6} empty={<Bookmark className="h-7 w-7" />} />
      ))}
    </div>
  );
}

function ProfileScreen({ interactions, subscribed = false, canAddTemplates = false, isAdmin = false, onTabChange, parentName = "", subscription = null, instagram = null, profileKids = [] }: { interactions: TemplateInteractions; subscribed?: boolean; canAddTemplates?: boolean; isAdmin?: boolean; activeTab?: Tab; onTabChange?: (tab: Tab) => void; parentName?: string; subscription?: SubscriptionSummary | null; instagram?: InstagramSummary | null; profileKids?: ProfileKidSummary[] }) {
  const router = useRouter();
  const t = useTranslations("craftProfile");
  const locale = useLocale();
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

  const reviewing = instagram?.status === "pending";
  // They often come back from the "You're in!" email with this page still open: show the answer without a reload.
  useEffect(() => {
    if (!reviewing) return;
    const check = () => { if (document.visibilityState === "visible") router.refresh(); };
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [reviewing, router]);

  if (!user) return <section className="h-full bg-white" aria-label={t("loadingProfile")} />;

  const displayName = parentName || (typeof user.user_metadata.full_name === "string"
    ? user.user_metadata.full_name
    : typeof user.user_metadata.name === "string"
      ? user.user_metadata.name
      : user.email?.split("@")[0] || t("yourAccount"));
  const subscriptionDate = subscription?.currentPeriodEnd
    ? new Intl.DateTimeFormat(locale === "en" ? "en-IN" : locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(subscription.currentPeriodEnd))
    : null;
  const subscriptionAmount = subscription
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: subscription.currency, maximumFractionDigits: 2 }).format(subscription.amount / 100)
    : null;
  const subscriptionStatus = subscription?.cancelAtPeriodEnd
    ? subscriptionDate ? t("statusEndingOn", { date: subscriptionDate }) : t("statusEnding")
    : subscription?.status === "completed" && subscription.billingType === "one_time"
      ? t("statusLifetime")
      : subscription ? subscriptionDate ? t("statusActiveRenews", { date: subscriptionDate }) : t("statusActive") : subscribed ? t("statusActive") : reviewing ? t("statusUnderReview") : t("statusInactive");
  const subscriptionStatusTone = !subscription
    ? subscribed ? "bg-emerald-100 text-emerald-700" : reviewing ? "bg-amber-100 text-amber-800" : "bg-black/[0.06] text-black/55"
    : subscription.cancelAtPeriodEnd
      ? "bg-red-100 text-red-700"
      : subscription.billingType === "one_time"
        ? "bg-blue-100 text-blue-700"
        : "bg-emerald-100 text-emerald-700";

  // Without a paid plan: what the Instagram request is waiting for, if there is one.
  const subscriptionNote = reviewing
    ? subscribed ? t("noteCheckingRenewal", { username: instagram.username }) : t("noteChecking", { username: instagram.username })
    : subscribed
      ? instagram?.status === "approved" ? `Instagram · @${instagram.username}` : t("noteEveryCraftUnlocked")
      : instagram?.status === "rejected" ? t("noteInstagramRejected") : t("noteChoosePlan");
  const subscriptionHref = !subscribed && (reviewing || instagram?.status === "rejected") ? "/subscription/instagram" : subscribed ? "/subscription/manage" : "/subscription";

  const signOut = async () => {
    const supabase = await loadSupabase();
    // This device only: the account's other device stays signed in.
    await supabase.auth.signOut({ scope: "local" });
    router.replace("/login");
    router.refresh();
  };

  // Settings that belong together sit in one grey block, a line between them, under a small title.
  const sectionTitle = "text-sm font-semibold";
  const rows = "mt-3 divide-y divide-black/[0.07] rounded-2xl bg-[#f2f2f2] px-4";
  const rowClass = "flex min-h-[52px] items-center justify-between gap-6 py-3";
  const rowLabel = "shrink-0 text-sm text-black/55";
  const rowValue = "min-w-0 truncate text-right text-sm font-medium";
  const settingText = (title: string, body: string) => <span className="min-w-0 whitespace-normal"><span className="block text-sm font-semibold">{title}</span><span className="mt-0.5 block text-xs text-black/55">{body}</span></span>;
  // A row that leads to a page of its own.
  const linkRow = `${rowClass} transition active:opacity-60`;
  const chevron = <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-black/30" />;
  const go = (href: string) => () => startNavigationProgress(browserHref(href));
  const adminHref = isAdmin ? "/admin" : "/admin/templates";
  // The Instagram row already says whose account it is.
  const showNote = !subscription && !(subscribed && instagram?.status === "approved");

  return (
    <section className="flex h-full w-full flex-col bg-white text-black">
      {/* No top bar here. Desktop has no bottom bar either, so it gets a way back home. */}
      <div className="hidden shrink-0 px-5 pt-3 min-[1033px]:block">
        <BackButton label={t("backToHome")} onClick={() => (onTabChange ? onTabChange("templates") : router.push("/"))} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-24 pt-[calc(8px+env(safe-area-inset-top))]">
      <div className="mx-auto mt-4 w-full max-w-none whitespace-nowrap min-[1033px]:max-w-3xl">
      <div className="flex items-center gap-4">
        <div className="relative shrink-0">
          <UserAvatar className="h-[72px] w-[72px]" />
          {subscribed ? (
            <button type="button" aria-label={t("manageSubscription")} onClick={() => router.push("/subscription/manage")} className="absolute -right-1 -top-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[#f2f2f2] text-black transition active:scale-90">
              <CrownIcon className="h-4 w-4" />
            </button>
          ) : null}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{displayName}</h1>
            {subscribed ? <ProBadge /> : null}
          </div>
          <p className="mt-1 truncate text-sm text-black/55">{user.email}</p>
        </div>
        {/* Only for the people who run the site. */}
        {canAddTemplates ? <Link prefetch={false} href={adminHref} onClick={go(adminHref)} className="flex h-10 shrink-0 items-center rounded-xl bg-black px-4 text-sm font-semibold text-white transition hover:bg-neutral-800 active:scale-[0.97]">Admin</Link> : null}
      </div>

      {subscribed ? null : (
        <div className="mt-6 space-y-2">
          <FreeDownloadsLeft />
        {reviewing ? null : <Link prefetch={false} href="/subscription" onClick={() => startNavigationProgress(browserHref("/subscription"))} className="flex items-center gap-3 whitespace-normal rounded-2xl bg-brand p-4 text-white transition active:scale-[0.98]">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/20"><CrownIcon className="h-5 w-5" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold leading-tight">{t("unlockEveryCraft")}</span>
            <span className="mt-0.5 block text-xs text-white/90">{t("unlockEveryCraftBody")}</span>
          </span>
          <span className="shrink-0 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-brand">{t("seePlans")}</span>
        </Link>}
        </div>
      )}

      <section className="mt-8">
        <div className="flex items-center justify-between gap-4">
          <h2 className={sectionTitle}>{t("sectionAccount")}</h2>
          <Link prefetch={false} href={subscriptionHref} onClick={() => startNavigationProgress(browserHref(subscriptionHref))} className="text-sm font-semibold text-black/55 transition hover:text-black">{subscribed ? t("manageSubscription") : t("seePlans")}</Link>
        </div>
        <dl className={rows}>
          <div className={rowClass}>
            <dt className={rowLabel}>{t("subscriptionStatus")}</dt>
            <dd className={`truncate rounded-md px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${subscriptionStatusTone}`}>{subscriptionStatus}</dd>
          </div>
          {subscription ? (
            <div className={rowClass}>
              <dt className={rowLabel}>{t("plan")}</dt>
              <dd className={rowValue}>{t(`planNames.${subscription.planId}`)} · {subscriptionAmount} {t(`planPeriods.${subscription.planId}`)}</dd>
            </div>
          ) : null}
          {instagram ? (
            <div className={rowClass}>
              <dt className={rowLabel}>Instagram</dt>
              <dd className={rowValue}>@{instagram.username}</dd>
            </div>
          ) : null}
        </dl>
        {showNote ? <p className="mt-2 whitespace-normal px-1 text-xs text-black/55">{subscriptionNote}</p> : null}
      </section>

      {/* INVITE FEATURE HIDDEN (see docs/invite-discount-plan.md): uncomment to bring it back. */}
      {/* <InviteFriendRow subscribed={subscribed} /> */}
      <section className="mt-8">
        <h2 className={sectionTitle}>{t("sectionKids")}</h2>
        <div className={rows}>
          <Link prefetch={false} href="/kids" onClick={go("/kids")} className={linkRow}>
            {settingText(t("manageKids"), profileKids.length ? profileKids.map((kid) => kid.name).join(", ") : t("noKidsAdded"))}
            <span className="flex shrink-0 items-center gap-2">
              {profileKids.length ? <span className="flex -space-x-2">{profileKids.slice(0, 3).map((kid) => <span key={kid.id} className="rounded-full border-2 border-[#f2f2f2] bg-white"><KidAvatar avatar={kid.avatar} size={28} /></span>)}{profileKids.length > 3 ? <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#f2f2f2] bg-black text-[10px] font-semibold text-white">+{profileKids.length - 3}</span> : null}</span> : null}
              {chevron}
            </span>
          </Link>
          {SHOW_MADE_IT && profileKids.length ? <Link prefetch={false} href="/made" onClick={go("/made")} className={linkRow}>{settingText(t("stickerBook"), t("stickerBookBody"))}{chevron}</Link> : null}
        </div>
      </section>

      {/* Collections, liked crafts and downloads have a page of their own. */}
      {/* Phones and tablets: subscribers have Library in the bottom navigation, so it is not repeated here. */}
      <section className={`mt-8 ${subscribed ? "hidden min-[1033px]:block" : ""}`}>
        <h2 className={sectionTitle}>{t("navLibrary")}</h2>
        <div className={rows}>
          <Link prefetch={false} href="/saved" onClick={go("/saved")} className={linkRow}>{settingText(t("savedAndLiked"), t("savedSummary", { collections: collectionCount, liked: interactions.liked.size }))}{chevron}</Link>
          <Link prefetch={false} href="/saved?tab=downloads" onClick={go("/saved?tab=downloads")} className={linkRow}>{settingText(t("downloads"), t("downloadsBody"))}{chevron}</Link>
        </div>
        {SEARCH_ALERTS_ENABLED ? <div className="mt-2"><SearchAlerts /></div> : null}
      </section>

      <section className="mt-8">
        <h2 className={sectionTitle}>{t("sectionPreferences")}</h2>
        <div className={rows}>
          <div className={rowClass}>{settingText(t("paperSize"), t("paperSizeBody"))}<PaperSizeSelect className="bg-white" /></div>
          <div className={rowClass}>{settingText(t("language"), t("languageBody"))}<LanguageSwitcher className="bg-white" /></div>
          <NotificationsSetting />
        </div>
      </section>

      <div className="mt-10 space-y-2">
        <Link prefetch={false} href="/invoices" className="flex h-11 w-full items-center justify-center rounded-xl bg-[#f2f2f2] text-sm font-semibold transition active:scale-[0.98]">{t("invoices")}</Link>
        <Link prefetch={false} href="/devices" className="flex h-11 w-full items-center justify-center rounded-xl bg-[#f2f2f2] text-sm font-semibold transition active:scale-[0.98]">{t("yourDevices")}</Link>
        <button type="button" onClick={signOut} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#f2f2f2] text-sm font-semibold text-red-600 transition active:scale-[0.98]"><LogOut className="h-4 w-4" /> {t("signOut")}</button>
      </div>
      </div>
      </div>
    </section>
  );
}

/**
 * The video's sound, in one pill: the speaker button, with a volume slider to its right that shows only while a
 * mouse is over the pill. It stays pinned to the video's right edge and grows to the left. A click or tap mutes or
 * unmutes; touch screens, with no hover, get just that. Dragging the slider to the left end mutes; muting keeps the
 * level for next time.
 */
function VolumeControl({ muted, volume, onMutedChange, onVolumeChange }: { muted: boolean; volume: number; onMutedChange: (muted: boolean) => void; onVolumeChange: (volume: number) => void }) {
  const t = useTranslations("craftProfile");
  const level = muted ? 0 : volume;
  const Icon = level === 0 ? VolumeX : level < 0.5 ? Volume1 : Volume2;

  const toggle = () => {
    // Unmuting at a level of 0 would stay silent, so it comes back at 50%.
    if (muted && volume === 0) onVolumeChange(0.5);
    onMutedChange(!muted);
  };

  const slide = (value: number) => {
    if (value === 0) onMutedChange(true);
    else {
      onVolumeChange(value);
      if (muted) onMutedChange(false);
    }
  };

  return (
    <div className="video-icon group absolute bottom-4 right-3 z-10 flex h-14 items-center rounded-2xl bg-black/20 text-white backdrop-blur-xl transition-colors hover:bg-black/30 min-[900px]:right-4">
      <button
        type="button"
        aria-label={muted ? t("unmuteVideo") : t("muteVideo")}
        onClick={toggle}
        className="flex h-14 w-14 shrink-0 touch-manipulation items-center justify-center transition active:scale-95"
      >
        <Icon className="h-6 w-6 max-[899px]:drop-shadow-[0_1px_2px_rgb(0_0_0/0.6)]" />
      </button>
      {/* Takes no room until a mouse is over the pill (screens without hover never show it), and hides again as soon as it leaves. Keyboard focus opens it too. */}
      <div className="flex h-full w-0 items-center overflow-hidden transition-[width] duration-200 ease-out has-[:focus-visible]:w-28 motion-reduce:transition-none [@media(hover:hover)]:group-hover:w-28">
        <input
          type="range"
          aria-label={t("volume")}
          aria-valuetext={`${Math.round(level * 100)}%`}
          min={0}
          max={1}
          step={0.01}
          value={level}
          onChange={(event) => slide(Number(event.currentTarget.value))}
          className="mr-4 h-6 w-24 shrink-0 cursor-pointer accent-white"
        />
      </div>
    </div>
  );
}

function DetailVideoPlayer({ template, active }: { template: Template; active: boolean }) {
  const t = useTranslations("craftMedia");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const youtubeContainerRef = useRef<HTMLDivElement | null>(null);
  const speedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gestureStartRef = useRef({ x: 0, y: 0 });
  const suppressTapRef = useRef(false);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(active);
  const [youtubeCurrentTime, setYoutubeCurrentTime] = useState(0);
  // Starts muted; unmuting plays at the level on the slider, 50% to begin with.
  const [muted, setMuted] = useState(true);
  const [volume, setVolume] = useState(0.5);
  const [speeding, setSpeeding] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<number | null>(null);
  const videoSrc = template.videoSrc;
  const videoEmbedUrl = template.videoEmbedUrl;
  const embed = useMemo(() => (videoEmbedUrl ? parseVideoEmbedUrl(videoEmbedUrl) : null), [videoEmbedUrl]);
  const hasMedia = Boolean(embed) || Boolean(videoSrc);
  const previewImage = template.thumbnailUrl ?? template.galleryImages[0];
  const showsVisual = hasMedia || Boolean(previewImage);

  const youtube = useEmbedPlayer(youtubeContainerRef, embed, muted, false, true, volume);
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

  useEffect(() => {
    if (videoRef.current) videoRef.current.volume = volume;
  }, [volume, videoSrc]);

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
      className={`relative w-full bg-[#f2f2f2] ${showsVisual && !frameRatio ? "aspect-[9/16]" : ""}`}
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
              className="object-cover"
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
          className="absolute inset-0 h-full w-full object-cover"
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
          className="object-cover"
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
          <VolumeControl muted={muted} volume={volume} onMutedChange={setMuted} onVolumeChange={setVolume} />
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
              aria-label={t("seekLabel", { name: template.name })}
              aria-valuetext={t("seekValue", { current: formatTime(currentTime), total: formatTime(duration) })}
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
        <span aria-hidden="true" className={`pointer-events-none absolute top-2 z-10 ${cardMark} transition-opacity duration-200 ${template.topTen ? "left-10" : "left-2"} ${showingVideo ? "opacity-0" : "opacity-100"}`}>
          {showSpinner ? <span className="absolute inset-0 animate-spin rounded-full border-2 border-white/25 border-t-white" /> : null}
          <PlaySolidIcon />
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
function timeUntil(iso: string, t: ReturnType<typeof useTranslations<"craftMedia">>) {
  const minutes = Math.max(1, Math.ceil((Date.parse(iso) - Date.now()) / 60_000));
  const hours = Math.floor(minutes / 60);
  return hours ? t("timeHoursMinutes", { hours, minutes: minutes % 60 }) : t("timeMinutes", { minutes });
}

/**
 * Navbar meter for free accounts. It says it in words: the number in the tile, then "free downloads left today",
 * with one small dot per download underneath (lit while still left). Tapping it explains the limit.
 */

/**
 * A look at your account when a mouse rests on the profile picture in the top bar (wide screens only, like the
 * Subscribe panel): your name and plan, your children, and the usual places to go. The picture is still a link to
 * the profile, so keyboards and screen readers skip the panel, which only repeats it.
 */
function ProfilePeek({ children }: { children: ReactNode }) {
  const t = useTranslations("craftMedia");
  const locale = useLocale();
  const shell = useContext(AppShellContext);
  const subscribed = shell?.subscribed ?? false;
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  // A short wait each way: passing over the picture does not open it, and the mouse can cross the gap to the panel.
  const hover = (next: boolean) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(next), next ? 120 : 180);
  };
  const go = (href: string) => { window.clearTimeout(timer.current); setOpen(false); startNavigationProgress(browserHref(href)); };

  // Outside the app shell (a few inner pages) there is nothing to show beyond the link itself.
  if (!shell) return <>{children}</>;
  const { parentName, profileKids: kids, subscription, instagram } = shell;
  const underReview = !subscribed && instagram?.status === "pending";
  const plan = subscription ? PLAN_DETAILS[subscription.planId] : null;
  const renews = subscription?.currentPeriodEnd ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(subscription.currentPeriodEnd)) : null;
  const planName = plan && subscription ? t(`planNames.${subscription.planId}`) : "";
  const planLine = !subscribed ? t("freeAccount")
    : !plan ? t("proMember")
    : subscription?.billingType === "one_time" || !renews ? t("planLine", { plan: planName })
    : subscription?.cancelAtPeriodEnd ? t("planEnds", { plan: planName, date: renews })
    : t("planRenews", { plan: planName, date: renews });
  const links = [
    { label: t("linkProfile"), href: "/profile" },
    { label: t("linkSaved"), href: "/saved" },
    { label: t("linkDownloads"), href: "/saved?tab=downloads" },
  ];

  return (
    <div className="relative" onPointerEnter={(event) => { if (event.pointerType === "mouse") hover(true); }} onPointerLeave={() => hover(false)}>
      {children}
      {open ? (
        <div aria-hidden="true" className="absolute right-0 top-full z-[60] hidden w-[320px] pt-2 min-[1033px]:block">
          <div className="rounded-3xl bg-white p-4 text-black shadow-[0_16px_48px_-8px_rgba(0,0,0,0.22),0_0_0_1px_rgba(0,0,0,0.07)] duration-150 animate-in fade-in slide-in-from-top-1 motion-reduce:animate-none">
            {/* Who: picture, name and plan. */}
            <div className="flex items-center gap-3">
              <UserAvatar className="h-12 w-12 shrink-0" />
              <div className="min-w-0">
                <p className="truncate text-base font-semibold leading-tight">{parentName.trim() || t("yourAccount")}</p>
                {underReview
                  ? <Link prefetch={false} tabIndex={-1} href="/subscription/instagram" onClick={() => go("/subscription/instagram")} className="mt-1 block truncate text-[13px] font-medium leading-tight text-amber-700 hover:underline">{t("underReview")}</Link>
                  : <p className={`mt-1 truncate text-[13px] leading-tight ${subscribed ? "font-medium text-brand" : "text-black/55"}`}>{planLine}</p>}
              </div>
            </div>

            {/* Their children, or a nudge to add one. */}
            {kids.length ? (
              <div className="mt-4 flex items-center gap-2.5">
                <div className="flex shrink-0 -space-x-2.5">{kids.slice(0, 4).map((kid) => <KidAvatar key={kid.id} avatar={kid.avatar} size={32} className="ring-2 ring-white" />)}</div>
                <p className="min-w-0 truncate text-[13px] text-black/70">{kids.map((kid) => kid.name.trim()).filter(Boolean).join(", ")}</p>
              </div>
            ) : (
              <Link prefetch={false} tabIndex={-1} href="/kids/new" onClick={() => go("/kids/new")} className="mt-4 block rounded-xl bg-[#f2f2f2] px-3 py-2.5 text-[13px] font-medium transition hover:bg-[#e9e9e9]">{t("addChild")}</Link>
            )}

            <div className="mt-4 grid grid-cols-3 gap-2">
              {links.map((link) => <Link key={link.href} prefetch={false} tabIndex={-1} href={link.href} onClick={() => go(link.href)} className="flex h-10 items-center justify-center rounded-xl bg-[#f2f2f2] text-[13px] font-semibold transition hover:bg-[#e9e9e9] active:scale-[0.98]">{link.label}</Link>)}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The plan button of the top bar, for everyone without a plan. Today's free downloads are shown on the profile page, not here.
 * On wide screens, resting the mouse on it opens a panel with real crafts and what the plan gives. The panel only adds to the
 * button, which goes to the same page, so it is left out for keyboards and screen readers.
 */
function PlanButton({ dark = false, className = "flex" }: { dark?: boolean; /** Its display, so a page can leave it out on some screens. */ className?: string }) {
  const t = useTranslations("craftMedia");
  // Rupees in India, dollars everywhere else.
  const { price } = (useCurrencyHint() === "INR" ? RAZORPAY_PLAN_DETAILS : PLAN_DETAILS).monthly;
  const [open, setOpen] = useState(false);
  const [pictures, setPictures] = useState<string[] | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  // A short wait each way: passing over the button does not open it, and the mouse can cross the gap to the panel.
  const hover = (next: boolean) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(next), next ? 120 : 180);
    if (next && !pictures) {
      fetchTemplatePage("", 0)
        .then((page) => setPictures(page.data.filter((template) => !template.isFree).flatMap((template) => template.thumbnailUrl ?? template.galleryImages[0]?.url ?? []).slice(0, 3)))
        .catch(() => {});
    }
  };
  const go = () => { window.clearTimeout(timer.current); setOpen(false); startNavigationProgress(browserHref("/subscription")); };
  return (
    <div className={`${className} relative z-[60] shrink-0`} onPointerEnter={(event) => { if (event.pointerType === "mouse") hover(true); }} onPointerLeave={() => hover(false)}>
      <Link prefetch={false} href="/subscription" aria-label={t("subscribeAria", { price })} onClick={go} className={`flex h-14 items-center justify-center gap-1.5 rounded-[18px] px-5 text-xs font-medium transition active:scale-95 min-[1033px]:gap-2.5 min-[1033px]:pl-2 min-[1033px]:pr-5 ${dark ? "bg-white text-black" : "bg-brand text-white hover:bg-[#8721d9]"}`}>
        {/* On wide screens the crown sits on a tile of its own, filled in, and the words are larger. */}
        <span className={`flex shrink-0 items-center justify-center min-[1033px]:h-10 min-[1033px]:w-10 min-[1033px]:rounded-xl ${dark ? "min-[1033px]:bg-black min-[1033px]:text-white" : "min-[1033px]:bg-white min-[1033px]:text-brand"}`}><CrownIcon className="h-5 w-5 min-[1033px]:h-[22px] min-[1033px]:w-[22px] min-[1033px]:fill-current" /></span>
        <span className="flex flex-col items-start whitespace-nowrap leading-tight">
          <span className="min-[1033px]:text-[15px] min-[1033px]:font-semibold">{t("subscribe")}</span>
          <span className={`text-[11px] tabular-nums min-[1033px]:text-[13px] ${dark ? "text-black/60" : "text-white/90"}`}>{t("perMonth", { price })}</span>
        </span>
      </Link>
      {open ? (
        <div aria-hidden="true" className="absolute right-0 top-full hidden w-[340px] pt-2 min-[1033px]:block">
          <div className="rounded-3xl bg-white p-4 text-black shadow-[0_16px_48px_-8px_rgba(0,0,0,0.22),0_0_0_1px_rgba(0,0,0,0.07)] duration-150 animate-in fade-in slide-in-from-top-1 motion-reduce:animate-none">
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((index) => <span key={index} className="relative aspect-[4/5] overflow-hidden rounded-xl bg-[#f2f2f2]">{pictures?.[index] ? <Image src={pictures[index]} alt="" fill sizes="100px" className="object-cover" /> : null}</span>)}
            </div>
            <p className="mt-4 text-lg font-semibold leading-tight tracking-tight">{t("unlockEveryCraft")}</p>
            <ul className="mt-3 space-y-2 text-sm text-black/75">
              {PANEL_BENEFITS.map((point) => <li key={point.icon} className="flex items-center gap-2.5"><BenefitGlyph icon={point.icon} />{t(`benefits.${point.icon}`)}</li>)}
            </ul>
            <Link prefetch={false} tabIndex={-1} href="/subscription" onClick={go} className="mt-4 flex h-12 items-center justify-center gap-1.5 rounded-xl bg-brand text-sm font-semibold text-white transition active:scale-[0.98] hover:bg-[#8721d9]">{t("seePlans", { price })}</Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** On the profile, for signed-in people without a plan: how many of today's free downloads are left, and when more come. */
function FreeDownloadsLeft() {
  const t = useTranslations("craftMedia");
  const signedIn = useSignedInHint();
  const quota = useDownloadQuota(signedIn);
  if (!signedIn || !quota) return null;
  const { left, limit, bonus } = quota;
  const today = left - bonus;
  const empty = left === 0;
  return (
    <div className={`flex items-center gap-3 rounded-2xl p-4 ${empty ? "bg-[#fff1e0] text-[#7c3d06]" : "bg-[#f2f2f2] text-black"}`}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-xl font-bold ${empty ? "text-[#b45309]" : "text-brand"}`}>{left}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-tight">{empty ? t("noFreeLeft") : bonus ? t("freeLeft", { count: left }) : t("freeLeftToday", { count: left })}</span>
        <span className="mt-1 block text-xs opacity-70">{empty ? t("moreIn", { limit, time: timeUntil(quota.resetsAt, t) }) : bonus ? t("todayPlusExtra", { today, bonus }) : t("everyDay", { limit, time: timeUntil(quota.resetsAt, t) })}</span>
      </span>
      <span aria-hidden="true" className="flex shrink-0 gap-1">
        {Array.from({ length: limit }, (_, index) => <span key={index} className={`h-2 w-2 rounded-full ${index < today ? "bg-brand" : empty ? "bg-[#b45309]/25" : "bg-black/12"}`} />)}
      </span>
    </div>
  );
}

export default AppShell;
