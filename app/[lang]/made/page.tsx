import type { Metadata } from "next";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { redirect } from "next/navigation";
import { localHref } from "@/i18n/server";

import { BackButton } from "@/components/back-button";
import { KidAvatar } from "@/components/kid-avatar";
import { StickerBadge } from "@/components/made/sticker";
import { getSessionUser } from "@/lib/auth/session";
import { earnedStickers, nextCountGoal, STICKERS } from "@/lib/made/stickers";
import { getFamilyOnboarding } from "@/lib/onboarding/server";
import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { publicMediaUrl } from "@/lib/templates/repository";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("made");
  return { title: t("stickerBook"), robots: { index: false } };
}

type Row = { id: string; kid_id: string; made_on: string; photo_path: string | null; template: { slug: string; title: string; thumbnail_path: string | null } | null };

const TILTS = [-6, 4, -3, 7, -5, 3, -7, 5, -2];
const longDate = (day: string, locale: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString(locale === "en" ? "en-GB" : locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Each child's sticker book: the stickers they have (and the ones still to get), and every craft they made, with photos. */
export default async function StickerBookPage({ searchParams }: { searchParams: Promise<{ kid?: string }> }) {
  if (!isSupabaseConfigured()) redirect(await localHref("/"));
  const supabase = await createSupabaseAuthServerClient();
  const user = await getSessionUser(supabase);
  if (!user) redirect(await localHref(`/login?next=${encodeURIComponent("/made")}`));
  const family = await getFamilyOnboarding(supabase, user.id).catch(() => null);
  const kids = family?.kids ?? [];
  const { kid: kidParam } = await searchParams;
  const kid = kids.find((item) => item.id === kidParam) ?? kids[0];

  const { data } = kid
    ? await supabase.from("craft_completions").select("id, kid_id, made_on, photo_path, template:templates(slug, title, thumbnail_path)").eq("kid_id", kid.id).order("made_on", { ascending: false }).order("created_at", { ascending: false }).limit(1000)
    : { data: [] };
  const rows = (data ?? []) as unknown as Row[];
  // Photos are private: each gets a link that works for an hour, made in one request.
  const photoPaths = [...new Set(rows.flatMap((row) => (row.photo_path ? [row.photo_path] : [])))];
  const signed = photoPaths.length ? (await supabase.storage.from("craft-photos").createSignedUrls(photoPaths, 3600)).data ?? [] : [];
  const photoUrls = new Map(signed.flatMap((item) => (item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [])));

  const earned = new Set(earnedStickers(rows.map((row) => ({ madeOn: row.made_on, hasPhoto: Boolean(row.photo_path) }))));
  const goal = nextCountGoal(rows.length);
  const [t, tCommon, locale] = await Promise.all([getTranslations("made"), getTranslations("common"), getLocale()]);

  return (
    <main className="min-h-dvh bg-white text-black">
      <div className="w-full px-3 pb-16 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-4 lg:px-5">
        <header className="relative flex h-14 items-center justify-center min-[1033px]:justify-start min-[1033px]:gap-4">
          <BackButton label={tCommon("back")} href="/" className="absolute left-0 min-[1033px]:static" />
          <h1 className="text-base font-semibold min-[1033px]:text-3xl min-[1033px]:tracking-tight">{t("stickerBook")}</h1>
        </header>

        <div className="mx-auto mt-3 w-full max-w-2xl">
          {!kid ? (
            <div className="mt-10 text-center">
              <span aria-hidden="true" className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#f2eee8] text-4xl">📒</span>
              <p className="mt-4 text-lg font-semibold">{t("emptyBookTitle")}</p>
              <p className="mx-auto mt-1 max-w-xs text-sm leading-6 text-black/60">{t("emptyBookBody")}</p>
              <Link prefetch={false} href="/kids/new" className="mx-auto mt-5 flex h-12 max-w-xs items-center justify-center rounded-xl bg-black text-sm font-semibold text-white">{t("addChild")}</Link>
            </div>
          ) : (
            <>
              {kids.length > 1 ? (
                <nav aria-label={t("chooseChild")} className="mb-4 flex justify-center gap-2">
                  {kids.map((item) => (
                    <Link key={item.id} prefetch={false} href={`/made?kid=${item.id}`} replace aria-current={item.id === kid.id ? "page" : undefined} className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-sm font-semibold transition ${item.id === kid.id ? "bg-black text-white" : "bg-[#f2f2f2] text-black/70 hover:bg-[#e9e9e9]"}`}>
                      <KidAvatar avatar={item.avatar} size={30} className="bg-white" />{item.name}
                    </Link>
                  ))}
                </nav>
              ) : null}

              {/* The cover of the book. */}
              <section className="rounded-[28px] bg-[#f2eee8] px-5 pb-5 pt-6 text-center">
                <KidAvatar avatar={kid.avatar} size={84} className="mx-auto bg-white ring-4 ring-white" />
                <h2 className="mt-3 text-2xl font-bold tracking-tight [overflow-wrap:anywhere]">{t("kidsStickers", { name: kid.name })}</h2>
                <p className="mt-1 text-sm text-black/60">{t("bookSummary", { crafts: rows.length, earned: earned.size, total: STICKERS.length })}</p>
                {goal ? (
                  <div className="mx-auto mt-4 max-w-xs">
                    <div className="h-2.5 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.round(((goal.goal - goal.left) / goal.goal) * 100)}%` }} /></div>
                    <p className="mt-1.5 text-xs text-black/55">{t("goalLeft", { left: goal.left, sticker: `${goal.sticker.emoji} ${t(`stickers.${goal.sticker.id}.name`)}` })}</p>
                  </div>
                ) : null}
              </section>

              <section aria-label={t("stickersLabel")} className="mt-6 grid grid-cols-3 justify-items-center gap-x-2 gap-y-6 sm:grid-cols-5">
                {/* Earned first, so a new book is not a page of grey. */}
                {[...STICKERS].sort((a, b) => Number(earned.has(b.id)) - Number(earned.has(a.id))).map((sticker, index) => <StickerBadge key={sticker.id} sticker={sticker} earned={earned.has(sticker.id)} size={76} tilt={earned.has(sticker.id) ? TILTS[index % TILTS.length] : 0} />)}
              </section>

              <section className="mt-10">
                <h2 className="mb-3 text-lg font-semibold tracking-tight">{t("craftsKidMade", { name: kid.name })}</h2>
                {rows.length ? (
                  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {rows.map((row) => {
                      const picture = (row.photo_path && photoUrls.get(row.photo_path)) || publicMediaUrl(row.template?.thumbnail_path ?? null);
                      const body = (
                        <>
                          <span className="relative block aspect-[4/5] overflow-hidden rounded-2xl bg-[#f2eee8]">
                            {picture ? <Image src={picture} alt="" fill sizes="(max-width: 639px) 50vw, 220px" className="object-cover" unoptimized={Boolean(row.photo_path)} /> : <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-4xl">✂️</span>}
                            {row.photo_path ? <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold">{t("ourPhoto")}</span> : null}
                          </span>
                          <span className="mt-1.5 block truncate text-sm font-semibold">{row.template?.title ?? t("aCraft")}</span>
                          <span className="block text-xs text-black/50">{longDate(row.made_on, locale)}</span>
                        </>
                      );
                      return <li key={row.id}>{row.template ? <Link prefetch={false} href={`/t/${row.template.slug}`} className="block transition active:scale-[0.98]">{body}</Link> : body}</li>;
                    })}
                  </ul>
                ) : (
                  <div className="rounded-2xl border-2 border-dashed border-black/10 p-6 text-center">
                    <p className="text-sm font-semibold">{t("nothingYetTitle")}</p>
                    <p className="mx-auto mt-1 max-w-xs text-sm leading-6 text-black/55">{t("nothingYetBody", { name: kid.name })}</p>
                    <Link prefetch={false} href="/" className="mx-auto mt-4 flex h-11 max-w-[220px] items-center justify-center rounded-xl bg-black text-sm font-semibold text-white">{t("findCraft")}</Link>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
