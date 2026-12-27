"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import dynamic from "next/dynamic";
import Avatar from "boring-avatars";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Check, Dices, LoaderCircle, MonitorOff, PencilLine, Plus, Share2 } from "lucide-react";

import { localizeHref, type Locale } from "@/i18n/config";
import { EmptyAvatar } from "@/components/add-child-chip";
import { ToolRow } from "@/components/coloring/color-online";
import type { ProfileKidSummary } from "@/components/craft-app";
import { ShareLinkGrid } from "@/components/share-options";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { AVATAR_COLORS } from "@/components/user-avatar";
import { KidAvatar } from "@/components/kid-avatar";
import { useDownloadedIds } from "@/lib/downloads/quota-client";
import { daysBetween, type HolidayCountdown } from "@/lib/holidays";
import { fetchInvite } from "@/lib/invites/client";
import { loadMadeToday, loadStickerCounts } from "@/lib/made/client";
import { SHOW_MADE_IT } from "@/lib/features";
import { pickForDay, pickQuery } from "@/lib/made/today-pick";
import { startNavigationProgress } from "@/lib/navigation/progress";
import { setCover } from "@/lib/sets/types";
import { fetchTemplatePage } from "@/lib/templates/client";
import { useTemplateCounts } from "@/lib/templates/counts-client";
import { MADE_SHOWN_FROM, shortCount } from "@/lib/templates/counts-shared";
import { craftMinutes, type CraftMonth, type CraftPeek, type HomeHighlights, type SavedPeek } from "@/lib/templates/highlights-shared";
import { PAGE_SIZE, templateQueryString } from "@/lib/templates/page-query";
import type { PublishedTemplate } from "@/lib/templates/types";

// The tiles that sit between the crafts of the home feed. Which ones show, and in what order, is decided in
// TemplatesTabContent (components/craft-app.tsx).

const SetSheet = dynamic(() => import("@/components/set-sheet").then((module) => module.SetSheet), { ssr: false });

const TILE = "rounded-[22px] bg-[#f2eee8] p-4";
const BUTTON = "flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition active:scale-[0.98] disabled:opacity-60";
const PICTURE_SIZES = "(max-width: 639px) 33vw, 140px";

/** Up to three pictures: one large with two small ones beside it. Fewer fill the same space. Each opens its craft. */
function Trio({ crafts, ranked = false }: { crafts: Array<CraftPeek | null>; ranked?: boolean }) {
  const t = useTranslations("tiles");
  return (
    <div className="grid aspect-[5/6] grid-cols-3 grid-rows-2 gap-1.5">
      {crafts.map((craft, index) => {
        const place = `relative block overflow-hidden rounded-xl bg-black/[0.06] ${crafts.length === 1 ? "col-span-3 row-span-2" : crafts.length === 2 ? "col-span-3" : index === 0 ? "col-span-2 row-span-2" : ""}`;
        if (!craft) return <span key={index} aria-hidden="true" className={`${place} animate-pulse motion-reduce:animate-none`} />;
        const href = `/t/${craft.slug}`;
        return (
          <Link key={craft.slug} prefetch={false} href={href} aria-label={ranked ? t("rankedCraft", { rank: index + 1, name: craft.name }) : craft.name} onClick={() => startNavigationProgress(href)} className={`${place} transition active:scale-[0.97]`}>
            {craft.image ? <Image src={craft.image} alt="" fill sizes={PICTURE_SIZES} className="object-cover" /> : null}
            {ranked ? <span aria-hidden="true" className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black text-[11px] font-bold text-white">{index + 1}</span> : null}
          </Link>
        );
      })}
    </div>
  );
}

const noSubscribe = () => () => {};
const localToday = () => { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`; };

/** "12 days to Christmas": opens the holiday's set. */
export function HolidayTile({ holiday, subscribed }: { holiday: HolidayCountdown; subscribed: boolean }) {
  const [open, setOpen] = useState(false);
  const { date, color, set } = holiday;
  const t = useTranslations("tiles");
  const names = useTranslations("holidays");
  // The holiday's name in the visitor's language. One without a translation keeps its English name.
  const name = holiday.id && names.has(holiday.id) ? names(holiday.id) : holiday.name;
  // The server counts in its own day; the browser then counts in the visitor's.
  const days = Math.max(0, useSyncExternalStore(noSubscribe, () => daysBetween(localToday(), date), () => holiday.daysLeft));
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="group block w-full rounded-[22px] p-4 text-left text-white transition active:scale-[0.98]" style={{ backgroundColor: color }}>
        {days > 1 ? (
          <><span className="block text-5xl font-bold leading-none tracking-tight tabular-nums">{days}</span><span className="mt-1.5 block text-base font-semibold leading-tight">{t("daysTo", { count: days, name })}</span></>
        ) : <span className="block text-2xl font-bold leading-tight tracking-tight">{t(days ? "holidayTomorrow" : "holidayToday", { name })}</span>}
        <span aria-hidden="true" className="relative mx-auto mb-1 mt-5 block aspect-[4/5] w-[68%]">
          {[set.covers[2], set.covers[1], set.covers[0]].map((cover, index) => (
            <span key={index} className={`absolute inset-0 overflow-hidden rounded-xl bg-white/25 ring-2 ring-white transition-transform duration-200 ${index === 0 ? "-translate-x-[14%] -rotate-[9deg] group-hover:-rotate-[12deg]" : index === 1 ? "translate-x-[14%] rotate-[9deg] group-hover:rotate-[12deg]" : ""}`}>
              {cover ? <Image src={cover} alt="" fill sizes={PICTURE_SIZES} className="object-cover" /> : null}
            </span>
          ))}
        </span>
        <span className={`${BUTTON} mt-5 bg-white text-black`}>{t("seeCrafts", { count: set.count })}</span>
      </button>
      {open ? <SetSheet slug={set.slug} name={set.name} count={set.count} subscribed={subscribed} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

const ageOf = (kid: ProfileKidSummary) => Math.min(Math.max(new Date().getFullYear() - kid.birthYear, 0), 16);

/** "Picked for Aarav, age 5": three crafts for a child's age. With several children, their pictures switch between them. */
export function ChildTile({ kids, onSeeAll }: { kids: ProfileKidSummary[]; /** Shows the whole list for this child. */ onSeeAll: (kid: ProfileKidSummary) => void }) {
  const t = useTranslations("tiles");
  const [chosenId, setChosenId] = useState(kids[0].id);
  const kid = kids.find((item) => item.id === chosenId) ?? kids[0];
  const age = ageOf(kid);
  // The same list the child's own button above the crafts shows.
  const query = templateQueryString({ ageMin: age, ageMax: age, gender: kid.gender === "boy" || kid.gender === "girl" ? kid.gender : undefined });
  const [loaded, setLoaded] = useState<{ query: string; crafts: CraftPeek[] } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetchTemplatePage(query, 0, controller.signal)
      .then((page) => setLoaded({ query, crafts: page.data.slice(0, 3).map((template) => ({ slug: template.slug, name: template.title, image: setCover(template) ?? null })) }))
      .catch(() => { if (!controller.signal.aborted) setLoaded({ query, crafts: [] }); });
    return () => controller.abort();
  }, [query]);
  const crafts = loaded?.query === query ? loaded.crafts : [null, null, null];
  return (
    <div className={TILE}>
      {kids.length > 1 ? (
        <div className="mb-3 flex gap-2">
          {kids.slice(0, 4).map((item) => <button key={item.id} type="button" aria-label={t("craftsFor", { name: item.name })} aria-pressed={item.id === kid.id} onClick={() => setChosenId(item.id)} className={`rounded-full transition active:scale-95 ${item.id === kid.id ? "ring-2 ring-brand ring-offset-2 ring-offset-[#f2eee8]" : "opacity-55 hover:opacity-100"}`}><KidAvatar avatar={item.avatar} size={32} className="bg-white" /></button>)}
        </div>
      ) : <KidAvatar avatar={kid.avatar} size={44} className="mb-3 bg-white" />}
      <p className="text-base font-semibold leading-tight [overflow-wrap:anywhere]">{t("pickedFor", { name: kid.name })}</p>
      <p className="mb-3 mt-1 text-xs text-black/60">{t("age", { age })}</p>
      {crafts.length ? <Trio crafts={crafts} /> : <p className="text-xs leading-5 text-black/65">{t("noCraftsForAge")}</p>}
      {crafts.length ? <button type="button" onClick={() => onSeeAll(kid)} className={`${BUTTON} mt-3 bg-black text-white`}>{t("seeAll")}</button> : null}
    </div>
  );
}

/**
 * "Today's pick for Meera": one craft a day for each child, the same all day, a new one tomorrow (lib/made/today-pick.ts).
 * Once the child has made something today it says so, and a sticker count leads to their sticker book.
 */
export function TodayPickTile({ kids }: { kids: ProfileKidSummary[] }) {
  const t = useTranslations("tiles");
  const [chosenId, setChosenId] = useState(kids[0].id);
  const kid = kids.find((item) => item.id === chosenId) ?? kids[0];
  const age = ageOf(kid);
  const query = pickQuery(kid);
  const [loaded, setLoaded] = useState<{ query: string; crafts: PublishedTemplate[] } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetchTemplatePage(query, 0, controller.signal)
      .then((page) => setLoaded({ query, crafts: page.data }))
      .catch(() => { if (!controller.signal.aborted) setLoaded({ query, crafts: [] }); });
    return () => controller.abort();
  }, [query]);
  // The browser's own day, so the pick changes at the family's midnight.
  const day = useSyncExternalStore(noSubscribe, localToday, () => null);
  const craft = loaded?.query === query && day ? pickForDay(loaded.crafts, kid.id, day) : null;

  const kidIds = kids.map((item) => item.id).join(",");
  const [progress, setProgress] = useState<{ doneToday: Set<string>; stickers: Map<string, number> } | null>(null);
  useEffect(() => {
    let live = true;
    const ids = kidIds.split(",");
    void Promise.all([loadMadeToday(ids), SHOW_MADE_IT ? loadStickerCounts(ids) : new Map<string, number>()])
      .then(([doneToday, stickers]) => { if (live) setProgress({ doneToday, stickers }); })
      .catch(() => undefined);
    return () => { live = false; };
  }, [kidIds]);
  const done = progress?.doneToday.has(kid.id) ?? false;
  const stickers = progress?.stickers.get(kid.id) ?? 0;

  const href = craft ? `/t/${craft.slug}` : null;
  const go = (event: { preventDefault: () => void }) => { if (!href) event.preventDefault(); else startNavigationProgress(href); };
  const minutes = craft?.durationMinutes || craftMinutes(age);
  const picture = craft ? setCover(craft) : null;
  return (
    <div className="rounded-[22px] bg-brand p-4 text-white">
      <div className="mb-3 flex items-center gap-2">
        {kids.length > 1 ? (
          <div className="flex min-w-0 flex-1 gap-1.5">
            {kids.slice(0, 4).map((item) => <button key={item.id} type="button" aria-label={t("todaysPickFor", { name: item.name })} aria-pressed={item.id === kid.id} onClick={() => setChosenId(item.id)} className={`relative rounded-full transition active:scale-95 ${item.id === kid.id ? "ring-2 ring-white ring-offset-2 ring-offset-brand" : "opacity-60 hover:opacity-100"}`}><KidAvatar avatar={item.avatar} size={30} className="bg-white" />{progress?.doneToday.has(item.id) ? <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#06d6a0] ring-2 ring-brand"><Check className="h-2 w-2" strokeWidth={4} aria-hidden="true" /></span> : null}</button>)}
          </div>
        ) : <div className="min-w-0 flex-1"><KidAvatar avatar={kid.avatar} size={36} className="bg-white" /></div>}
        {SHOW_MADE_IT ? (
          <Link prefetch={false} href={`/made?kid=${kid.id}`} onClick={() => startNavigationProgress("/made")} aria-label={t("stickerBook", { name: kid.name, count: stickers })} className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-white/20 px-2.5 text-xs font-semibold tabular-nums transition hover:bg-white/30 active:scale-95">
            <span aria-hidden="true">⭐</span>{stickers}
          </Link>
        ) : null}
      </div>
      <p className="text-xs font-semibold uppercase tracking-wider text-white/70">{t("todaysPick")}</p>
      <p className="mt-0.5 text-xl font-bold leading-tight tracking-tight [overflow-wrap:anywhere]">{t("forName", { name: kid.name })}</p>

      {loaded?.query === query && !craft ? (
        <p className="mt-3 text-xs leading-5 text-white/80">{t("noCraftsForAge")}</p>
      ) : (
        <>
          <Link prefetch={false} href={href ?? "#"} aria-label={craft ? craft.title : t("loadingPick")} onClick={go} className="relative mt-3 block aspect-[4/5] overflow-hidden rounded-xl bg-white/15 transition active:scale-[0.98]">
            {picture ? <Image src={picture} alt="" fill sizes={PICTURE_SIZES} className={`object-cover ${done ? "opacity-60" : ""}`} /> : <span aria-hidden="true" className="absolute inset-0 animate-pulse motion-reduce:animate-none" />}
            {craft && !done ? <PickCommunity slug={craft.slug} /> : null}
            {done ? <span className="absolute inset-x-3 top-3 flex items-center justify-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-black shadow"><span aria-hidden="true">🎉</span>{t("madeToday")}</span> : null}
          </Link>
          <p className="mt-2.5 line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-5">{craft?.title ?? ""}</p>
          <p className="mt-0.5 text-xs text-white/75">{craft ? t("pickDetails", { minutes, difficulty: craft.difficulty }) : "\u00a0"}</p>
          {done ? (
            <p className="mt-3 rounded-xl bg-white/15 px-3 py-2.5 text-center text-xs font-medium leading-5">{t("newPickTomorrow", { name: kid.name })}</p>
          ) : (
            <Link prefetch={false} href={href ?? "#"} onClick={go} className={`${BUTTON} mt-3 bg-white text-black`}>{t("letsMakeIt")}</Link>
          )}
        </>
      )}
    </div>
  );
}

/** "12 families made this" over the pick's picture, once enough have: other families are making it too. */
function PickCommunity({ slug }: { slug: string }) {
  const t = useTranslations("tiles");
  const families = useTemplateCounts(slug)?.made ?? 0;
  if (families < MADE_SHOWN_FROM) return null;
  return <span className="absolute bottom-2 left-2 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white backdrop-blur-sm">{t("familiesMadeThis", { count: shortCount(families) })}</span>;
}

/** For visitors who have not added a child: what they would get here. */
export function AddChildTile({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations("tiles");
  const href = signedIn ? "/kids/new" : `/login?next=${encodeURIComponent("/kids/new")}`;
  return (
    <div className={TILE}>
      <EmptyAvatar className="h-12 w-12 border-2" />
      <p className="mt-3 text-base font-semibold leading-tight">{t("addChildTitle")}</p>
      <p className="mt-2 text-xs leading-5 text-black/65">{t("addChildBody")}</p>
      <Link prefetch={false} href={href} onClick={() => startNavigationProgress(href)} className={`${BUTTON} mt-4 bg-black text-white`}><Plus className="h-4 w-4" strokeWidth={2.4} aria-hidden="true" />{t("addChild")}</Link>
    </div>
  );
}

/** Opens a craft picked at random from all of them. The pile of crafts shuffles while it looks. */
export function SurpriseTile({ total, covers, onOpen }: { total: number; /** Pictures for the two cards behind the question mark. */ covers: string[]; onOpen: (slug: string) => void }) {
  const t = useTranslations("tiles");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // Not the same craft twice in a row.
  const last = useRef<string | null>(null);
  const pick = async () => {
    setBusy(true);
    setFailed(false);
    try {
      // A random page of the same list the feed uses, then a random craft from it.
      const at = Math.floor(Math.random() * total);
      // The shuffle is seen for a moment even when the answer comes at once.
      const [page] = await Promise.all([fetchTemplatePage("", Math.floor(at / PAGE_SIZE) * PAGE_SIZE), new Promise((resolve) => window.setTimeout(resolve, 600))]);
      const choices = page.data.filter((template) => template.slug !== last.current);
      if (!choices.length) throw new Error("Nothing to pick from");
      const { slug } = choices[Math.floor(Math.random() * choices.length)];
      last.current = slug;
      onOpen(slug);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };
  return (
    <div className="rounded-[22px] bg-[#ffd95a] p-4 text-black">
      <p className="text-xl font-bold leading-[1.15] tracking-tight">{t("cantDecide")}</p>
      <span aria-hidden="true" data-shuffling={busy ? "true" : undefined} className="surprise-pile relative mx-auto mb-1 mt-5 block aspect-[4/5] w-[58%]">
        {[covers[0], covers[1]].map((cover, index) => (
          <span key={index} className="surprise-card absolute inset-0 overflow-hidden rounded-xl bg-white ring-2 ring-white">{cover ? <Image src={cover} alt="" fill sizes={PICTURE_SIZES} className="object-cover" /> : null}</span>
        ))}
        <span className="surprise-card absolute inset-0 flex items-center justify-center rounded-xl bg-black text-5xl font-bold text-[#ffd95a] ring-2 ring-white">?</span>
      </span>
      <p role="status" className="text-xs font-medium empty:hidden [&:not(:empty)]:mt-4">{failed ? t("surpriseFailed") : ""}</p>
      <button type="button" disabled={busy} aria-busy={busy} onClick={() => void pick()} className={`${BUTTON} mt-5 bg-black text-white disabled:opacity-100`}><Dices className="h-4 w-4" aria-hidden="true" />{busy ? t("picking") : t("surpriseMe")}</button>
    </div>
  );
}

/**
 * The line about how many people are here, for example { count: "32,000+ parents", where: "follow us on Instagram" }.
 * It is read as a fact by people deciding whether to join, so only put in a number that can be shown to be true.
 * Null shows the card without a number.
 */
const COMMUNITY: { count: string; where: string } | null = null;

// Made-up names: each one only decides which face is drawn.
const FACES = Array.from({ length: 24 }, (_, index) => `craft-face-${index * 7 + 3}`);

/** For visitors who are not signed in: who Lovely is for, under a quiet wall of small faces, and a way to join. */
export function CommunityTile() {
  const href = "/login";
  const t = useTranslations("tiles");
  const numbers = COMMUNITY as { count: string; where: string } | null;
  return (
    <div className={TILE}>
      <div aria-hidden="true" className="grid grid-cols-6 gap-1.5 opacity-80 [mask-image:linear-gradient(to_bottom,black_35%,transparent)]">
        {FACES.map((name) => <Avatar key={name} variant="beam" name={name} colors={AVATAR_COLORS} className="h-auto w-full rounded-full" />)}
      </div>
      <p className="mt-2 text-xl font-bold leading-[1.15] tracking-tight">{numbers ? numbers.count : t("communityTitle")}</p>
      <p className="mt-1.5 text-[13px] leading-snug text-black/70">{numbers ? numbers.where : t("communityBody")}</p>
      <Link prefetch={false} href={href} onClick={() => startNavigationProgress(href)} className={`${BUTTON} mt-4 bg-black text-white`}>{t("joinFree")}</Link>
    </div>
  );
}

/** Leads to the contact form, for people who did not find the craft they need. */
export function RequestTile() {
  const t = useTranslations("tiles");
  return (
    <div className={TILE}>
      <span aria-hidden="true" className="flex h-14 w-11 -rotate-6 items-center justify-center rounded-lg border-2 border-dashed border-black/35 bg-white"><PencilLine className="h-5 w-5" strokeWidth={1.9} /></span>
      <p className="mt-4 text-xl font-bold leading-[1.15] tracking-tight">{t("cantFindIt")}</p>
      <p className="mt-1.5 text-[13px] leading-snug text-black/70">{t("requestBody")}</p>
      <Link prefetch={false} href="/contact" onClick={() => startNavigationProgress("/contact")} className={`${BUTTON} mt-4 bg-black text-white`}>{t("requestCraft")}</Link>
    </div>
  );
}

function ListTile({ title, children }: { title: string; children: ReactNode }) {
  return <div className={TILE}><p className="mb-3 text-base font-semibold leading-tight">{title}</p>{children}</div>;
}

/** 45 minutes, 1 hour, 2½ hours: to the nearest half hour, because it is an estimate. */
function useTimeText() {
  const t = useTranslations("tiles");
  return (minutes: number) => {
    if (minutes < 60) return t("minutes", { count: minutes });
    const halves = Math.round(minutes / 30);
    const hours = Math.floor(halves / 2);
    // `count` only picks "hour" or "hours": 1 hour, 1½ hours.
    return t("hours", { count: halves > 2 ? 2 : 1, amount: `${hours}${halves % 2 ? "½" : ""}` });
  };
}

// The server sends the month's English name. Its place in the year gives the name in the visitor's language.
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/**
 * "8 crafts in December", and how long that many can keep each of the person's children away from screens at their
 * age. Which child made which craft is not known, so it says "can". What is shared never names the children.
 */
export function MonthTile({ month, kids }: { month: CraftMonth; kids: ProfileKidSummary[] }) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const t = useTranslations("tiles");
  const locale = useLocale() as Locale;
  const format = useFormatter();
  const timeText = useTimeText();
  const { crafts } = month;
  const monthIndex = MONTHS.indexOf(month.name);
  const name = monthIndex < 0 ? month.name : format.dateTime(new Date(Date.UTC(2024, monthIndex, 15, 12)), { month: "long" });
  const timeFor = (age: number | null) => timeText(crafts * craftMinutes(age));
  // One time for everyone, for friends: the youngest child's, so it is never too much.
  const time = timeFor(kids.length ? Math.min(...kids.map(ageOf)) : null);
  const share = async () => {
    setBusy(true);
    // Their invite link, so a friend who joins from it gives both of them extra downloads. Without one, the home page.
    const code = await fetchInvite().then((invite) => invite.code).catch(() => null);
    setBusy(false);
    setUrl(`${window.location.origin}${localizeHref(code ? `/invite/${code}` : "/", locale)}`);
  };
  const message = t("shareMonthMessage", { count: crafts, month: name, time });
  return (
    <div className="rounded-[22px] bg-[#d9efdc] p-4 text-[#0f3d1f]">
      <p className="text-5xl font-bold leading-none tracking-tight tabular-nums">{crafts}</p>
      <p className="mt-1.5 text-base font-semibold leading-tight">{t("craftsInMonth", { count: crafts, month: name })}</p>
      <div className="mt-4 border-t border-[#0f3d1f]/15 pt-3.5">
        {kids.length ? (
          <>
            <p className="text-xs leading-snug text-[#0f3d1f]/80">{t("offScreensFor")}</p>
            <ul className="mt-3 space-y-3">
              {kids.slice(0, 4).map((kid) => (
                <li key={kid.id} className="flex items-center gap-2.5">
                  <KidAvatar avatar={kid.avatar} size={36} className="bg-white" />
                  <span className="min-w-0"><span className="block text-base font-bold leading-tight">{timeFor(ageOf(kid))}</span><span className="block truncate text-xs text-[#0f3d1f]/80">{t("kidAge", { name: kid.name, age: ageOf(kid) })}</span></span>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="flex items-start gap-2 text-sm font-medium leading-snug"><MonitorOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t("awayFromScreens", { time })}</p>}
      </div>
      <button type="button" aria-haspopup="dialog" disabled={busy} aria-busy={busy} onClick={() => void share()} className={`${BUTTON} mt-4 bg-[#0f3d1f] text-white`}>{busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />}{t("share")}</button>
      {url ? (
        <Drawer open onOpenChange={(open) => { if (!open) setUrl(null); }}>
          <DrawerContent>
            <DrawerTitle className="text-xl font-semibold tracking-tight">{t("shareMonthTitle")}</DrawerTitle>
            <DrawerDescription className="mb-5 mt-1 text-sm leading-6 text-black/60">{t("shareMonthQuote", { message })}</DrawerDescription>
            <ShareLinkGrid variant="sheet" onClose={() => setUrl(null)} link={{ url, name: t("shareMonthName", { month: name }), title: message }} />
          </DrawerContent>
        </Drawer>
      ) : null}
    </div>
  );
}

/** A reminder of the crafts they saved and never printed. One they print or take out of their collections leaves it at once. */
export function SavedTile({ crafts, saved }: { crafts: SavedPeek[]; /** What is saved now. Null until it is known. */ saved: Set<string> | null }) {
  const t = useTranslations("tiles");
  const downloaded = useDownloadedIds();
  const left = crafts.filter((craft) => !downloaded.has(craft.id) && (!saved || saved.has(craft.id))).slice(0, 3);
  if (!left.length) return null;
  return (
    <ListTile title={t("savedNotPrinted")}>
      <Trio crafts={left} />
      <Link prefetch={false} href="/saved" onClick={() => startNavigationProgress("/saved")} className={`${BUTTON} mt-3 bg-black text-white`}>{t("seeAllSaved")}</Link>
    </ListTile>
  );
}

/** Leads to the page with all that can be colored on the screen. Between the crafts of a category (CategoryDetailScreen) it shows only those of them instead. */
export function ColorOnlineTile({ covers, onOpen }: { /** The pictures of three of them. */ covers: string[]; /** In a category. */ onOpen?: () => void }) {
  const t = useTranslations("tiles");
  const look = "group relative block w-full overflow-hidden rounded-[22px] bg-[#ffd23f] p-4 text-left text-black transition active:scale-[0.98]";
  const inside = (
    <>
      <span className="block text-xl font-bold leading-[1.15] tracking-tight">{t("colorOnline")}</span>
      <span className="mt-1 block text-[13px] leading-snug text-black/70">{t("colorOnlineHint")}</span>
      <span aria-hidden="true" className="relative mx-auto mb-[13%] mt-5 block aspect-[4/5] w-[62%]">
        {[covers[2], covers[1], covers[0]].map((cover, index) => (
          <span key={cover} className={`absolute inset-0 overflow-hidden rounded-xl bg-white ring-2 ring-white transition-transform duration-300 ${index === 0 ? "-translate-x-[17%] -rotate-[10deg] group-hover:-translate-x-[21%] group-hover:-rotate-[13deg]" : index === 1 ? "translate-x-[17%] rotate-[10deg] group-hover:translate-x-[21%] group-hover:rotate-[13deg]" : ""}`}>
            <Image src={cover} alt="" fill sizes={PICTURE_SIZES} className="object-cover" />
          </span>
        ))}
      </span>
      {/* In front of the pictures, behind the button. */}
      <ToolRow className="inset-0 [--lift:8]" />
      <span className={`${BUTTON} relative text-balance bg-black px-2 text-center leading-[1.15] text-white`}>{t("colorOnlinePick")}</span>
    </>
  );
  return onOpen
    ? <button type="button" onClick={onOpen} className={look}>{inside}</button>
    : <Link prefetch={false} href="/color-online" onNavigate={() => startNavigationProgress("/color-online")} className={look}>{inside}</Link>;
}

export function NewThisWeekTile({ fresh, onSeeAll }: { fresh: NonNullable<HomeHighlights["fresh"]>; onSeeAll: () => void }) {
  const t = useTranslations("tiles");
  return (
    <ListTile title={t("newThisWeek", { count: fresh.count })}>
      <Trio crafts={fresh.crafts} />
      <button type="button" onClick={onSeeAll} className={`${BUTTON} mt-3 bg-black text-white`}>{t("seeWhatsNew")}</button>
    </ListTile>
  );
}

export function FavouritesTile({ crafts }: { crafts: CraftPeek[] }) {
  const t = useTranslations("tiles");
  return <ListTile title={t("weeksFavourites")}><Trio crafts={crafts} ranked /></ListTile>;
}
