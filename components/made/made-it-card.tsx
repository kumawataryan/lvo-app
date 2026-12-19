"use client";

import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import Avatar from "boring-avatars";
import { BellRing, Check, LoaderCircle, PartyPopper } from "lucide-react";
import { useTranslations } from "next-intl";

import { KidAvatar } from "@/components/kid-avatar";
import { StickerBadge } from "@/components/made/sticker";
import { AVATAR_COLORS } from "@/components/user-avatar";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { loadMadeKids, loadMadeOfCraft, markMade, type MadeKid, type MadeResult } from "@/lib/made/client";
import { nextCountGoal } from "@/lib/made/stickers";
import { customerPushEnabled, customerPushSupported, turnOnNotifications } from "@/lib/push/customer-client";
import { bumpMadeById, useTemplateCounts } from "@/lib/templates/counts-client";
import { MADE_SHOWN_FROM, shortCount } from "@/lib/templates/counts-shared";

// "We made it!" on a craft's page: the family says they made it and which kids made it, and each kid collects their
// stickers. The sticker book is at /made. (Photo upload is built, lib/made/photo.ts, but not offered for now.)

const CONFETTI = ["#992BF1", "#ffb703", "#fb5607", "#3a86ff", "#06d6a0", "#ff006e"];
const BRAND_BUTTON = "flex items-center justify-center gap-2 rounded-xl bg-brand font-semibold text-white transition active:scale-[0.97] hover:bg-brand/90 disabled:opacity-50";

/** Drawn faces for other families: different names from the download count's, so the two stacks never look the same. */
const MADE_FACES = ["Hazel", "Rowan", "Clover"];
/** The same white edge as the download faces: grey on phones (the title box), white on wide screens. */
const FACE_RING = "ring-2 ring-[#f2f2f2] min-[900px]:ring-white";
/** This family's kids who made the craft, newest first, each once. */
const loadMakerIds = (templateId: string) => loadMadeOfCraft(templateId).then((rows) => [...new Set(rows.map((row) => row.kidId))]);
const vibrate = (pattern: number | number[]) => { try { navigator.vibrate?.(pattern); } catch { /* Not on this device. */ } };

/**
 * Beside the craft's download count, each part divided by a thin line: "24 made it" (once enough families have) and a
 * "Made it?" text button that opens the sheet. Once this family has made it the button is gone and the count includes them.
 */
export function MadeItInline({ templateId, slug, templateName, signedIn, onNeedSignIn }: { templateId: string; slug: string; templateName: string; signedIn: boolean; /** Signed out: asks them to sign in first. */ onNeedSignIn: () => void }) {
  const t = useTranslations("made");
  const [kids, setKids] = useState<MadeKid[] | null>(null);
  // Which of this family's kids made it (newest first): the first one's face leads the "made it" faces.
  const [makerIds, setMakerIds] = useState<string[] | null>(null);
  const youMade = (makerIds?.length ?? 0) > 0;
  // Signed in: only once it is known they haven't made it, so the question never flashes up and vanishes.
  const canAsk = signedIn ? makerIds !== null && !youMade : true;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    void loadMadeKids().then((list) => { if (live) setKids(list ?? []); }).catch(() => { if (live) setKids([]); });
    void loadMakerIds(templateId).then((ids) => { if (live) setMakerIds(ids); });
    return () => { live = false; };
  }, [signedIn, templateId]);

  // The community: families who made this craft, this family included once they have.
  const counts = useTemplateCounts(slug);
  const families = counts?.made ?? null;
  const others = families === null ? null : Math.max(0, families - (youMade ? 1 : 0));
  const myKid = kids?.find((kid) => kid.id === makerIds?.[0]) ?? null;

  return (
    <>
      {families !== null && families >= MADE_SHOWN_FROM ? (
        <span className="flex items-center gap-1.5 tabular-nums">
          <span aria-hidden="true" className="flex -space-x-1.5">
            {/* Your child first once you made it, then drawn faces for the other families (never the downloads' ones). */}
            {myKid ? <KidAvatar avatar={myKid.avatar} size={20} className={`bg-white ${FACE_RING}`} /> : null}
            {MADE_FACES.slice(0, Math.min(3, families) - (myKid ? 1 : 0)).map((name) => <Avatar key={name} variant="beam" name={name} colors={AVATAR_COLORS} className={`h-5 w-5 shrink-0 rounded-full ${FACE_RING}`} />)}
          </span>
          {youMade ? t("youAndMadeIt", { count: shortCount(others ?? 0) }) : t("madeItCount", { count: shortCount(families) })}
        </span>
      ) : null}
      {/* Asked until the family has made it, then gone: the count above says "You + 23" instead. */}
      {canAsk ? (
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); if (signedIn) setOpen(true); else onNeedSignIn(); }}
          className="relative z-10 inline-flex items-center gap-1 font-semibold text-brand transition hover:opacity-75 active:scale-95"
        >
          <PartyPopper className="h-3.5 w-3.5" strokeWidth={2.25} aria-hidden="true" />
          {t("madeItAsk")}
        </button>
      ) : null}
      {open ? <MadeItSheet kids={kids} templateId={templateId} templateName={templateName} others={others} onClose={() => setOpen(false)} onSaved={() => { if (!youMade) bumpMadeById(templateId); void loadMakerIds(templateId).then(setMakerIds); }} /> : null}
    </>
  );
}

function MadeItSheet({ kids, templateId, templateName, others, onClose, onSaved }: { kids: MadeKid[] | null; templateId: string; templateName: string; /** Other families who made this, when known. */ others: number | null; onClose: () => void; onSaved: () => void }) {
  const t = useTranslations("made");
  const tCommon = useTranslations("common");
  const [selected, setSelected] = useState<Set<string>>(() => new Set(kids?.map((kid) => kid.id) ?? []));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MadeResult | null>(null);

  // Opened before the kids had loaded: everyone is chosen once they arrive, unless someone has already tapped.
  const touched = useRef(false);
  useEffect(() => { if (kids?.length && !touched.current) setSelected(new Set(kids.map((kid) => kid.id))); }, [kids]);

  const toggle = (id: string) => { touched.current = true; setSelected((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; }); };

  const save = async (kidIds = [...selected]) => {
    if (busy || !kidIds.length) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await markMade({ templateId, kidIds, photo: null });
      vibrate([12, 40, 18]);
      setResult(saved);
      onSaved();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : t("saveFailed"));
    } finally {
      setBusy(false);
    }
  };

  // One child: there is nothing to ask, so it is saved the moment the sheet opens and goes straight to the celebration.
  const autoSaved = useRef(false);
  useEffect(() => {
    if (kids?.length !== 1 || autoSaved.current) return;
    autoSaved.current = true;
    void save([kids[0].id]);
  });

  return (
    <Drawer open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DrawerContent>
        {kids && !kids.length ? <AddChildFirst onClose={onClose} />
          : result && kids ? <Celebration result={result} kids={kids} others={others} onClose={onClose} />
          : (
            <>
              <DrawerTitle className="text-xl font-semibold tracking-tight">{t("sheetTitle")}</DrawerTitle>
              <DrawerDescription className="mt-1 truncate text-sm text-black/60">{templateName}</DrawerDescription>

              <p className="mb-2.5 mt-5 text-sm font-semibold">{t("whoMadeIt")}</p>
              {kids ? (
                <div className="flex flex-wrap gap-2.5">
                  {kids.map((kid) => {
                    const on = selected.has(kid.id);
                    return (
                      <button key={kid.id} type="button" aria-pressed={on} onClick={() => toggle(kid.id)} className={`relative flex w-[76px] flex-col items-center gap-1.5 rounded-2xl p-2 transition active:scale-95 ${on ? "bg-brand/10" : "bg-[#f2f2f2] opacity-70"}`}>
                        <KidAvatar avatar={kid.avatar} size={48} className={`bg-white ${on ? "ring-2 ring-brand" : ""}`} />
                        <span className="w-full truncate text-xs font-semibold">{kid.name}</span>
                        {on ? <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-white"><Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" /></span> : null}
                      </button>
                    );
                  })}
                </div>
              ) : <div className="flex h-[88px] items-center"><LoaderCircle className="h-5 w-5 animate-spin text-black/40" /></div>}

              {error ? <p role="alert" className="mt-3 text-sm text-red-600">{error}</p> : null}
              <button type="button" disabled={busy || !selected.size} onClick={() => void save()} className={`${BRAND_BUTTON} mt-5 h-14 w-full text-[15px]`}>
                {busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : null}{busy ? tCommon("saving") : t("saveAndCollect")}
              </button>
            </>
          )}
      </DrawerContent>
    </Drawer>
  );
}

function AddChildFirst({ onClose }: { onClose: () => void }) {
  const t = useTranslations("made");
  return (
    <div className="text-center">
      <span aria-hidden="true" className="mx-auto mt-2 flex h-16 w-16 items-center justify-center rounded-full bg-[#f2eee8] text-3xl">🧒</span>
      <DrawerTitle className="mt-4 text-xl font-semibold tracking-tight">{t("addChildFirstTitle")}</DrawerTitle>
      <DrawerDescription className="mt-2 text-sm leading-6 text-black/60">{t("addChildFirstBody")}</DrawerDescription>
      <Link prefetch={false} href="/kids/new" className="mt-5 flex h-12 items-center justify-center rounded-xl bg-black text-sm font-semibold text-white">{t("addChild")}</Link>
      <button type="button" onClick={onClose} className="mt-2 h-11 w-full text-sm font-semibold text-black/60">{t("notNow")}</button>
    </div>
  );
}

function Celebration({ result, kids, others, onClose }: { result: MadeResult; kids: MadeKid[]; others: number | null; onClose: () => void }) {
  const t = useTranslations("made");
  const tCommon = useTranslations("common");
  const anyNew = result.some((item) => item.earned.length);
  const firstKid = kids.find((kid) => kid.id === result[0]?.kidId);
  // Offered at the happiest moment, once: only where notifications can work and nobody has answered the browser yet.
  const [offerPush, setOfferPush] = useState(false);
  useEffect(() => {
    if (!customerPushSupported() || Notification.permission !== "default") return;
    void customerPushEnabled().then((on) => setOfferPush(!on));
  }, []);

  return (
    <div className="relative">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-3 h-[70vh] overflow-hidden">
        {Array.from({ length: 22 }, (_, i) => <span key={i} className="ob-confetti block h-2.5 w-1.5 rounded-[2px]" style={{ left: `${(i * 37) % 100}%`, background: CONFETTI[i % CONFETTI.length], animationDelay: `${(i % 7) * 0.1}s`, ["--ob-drift" as string]: `${((i % 5) - 2) * 18}px` }} />)}
      </div>
      <DrawerTitle className="text-center text-2xl font-bold tracking-tight">{anyNew ? t("newStickers", { count: result.reduce((sum, item) => sum + item.earned.length, 0) }) : t("lovelyWork")}</DrawerTitle>
      <DrawerDescription className="mt-1 text-center text-sm text-black/60">{anyNew ? t("intoBook") : t("savedToBook")}</DrawerDescription>
      {/* You are not crafting alone. Small numbers would feel lonely, so they become "one of the first". */}
      {others !== null ? (
        <p className="mx-auto mt-3 w-fit rounded-full bg-brand/10 px-3.5 py-1.5 text-center text-xs font-semibold text-brand">
          {others >= MADE_SHOWN_FROM - 1 ? t("youAndOthers", { count: shortCount(others) }) : t("oneOfFirst")}
        </p>
      ) : null}

      <div className="mt-5 space-y-3">
        {result.map((item, row) => {
          const kid = kids.find((entry) => entry.id === item.kidId);
          if (!kid) return null;
          const goal = nextCountGoal(item.count);
          return (
            <div key={item.kidId} className="rounded-2xl bg-[#f7f5f2] p-4">
              <div className="flex items-center gap-3">
                <span className="ob-hop" style={{ animationDelay: `${row * 0.12}s` }}><KidAvatar avatar={kid.avatar} size={44} className="bg-white" /></span>
                <p className="min-w-0 flex-1 text-[15px] font-semibold leading-tight">{item.earned.length ? t("kidEarned", { name: kid.name, count: item.earned.length }) : t("niceOne", { name: kid.name })}<span className="block text-xs font-normal text-black/55">{t("craftsMade", { count: item.count })}</span></p>
              </div>
              {item.earned.length ? (
                <div className="mt-4 flex flex-wrap justify-center gap-4">
                  {item.earned.map((sticker, index) => <div key={sticker.id} style={{ ["--sticker-delay" as string]: `${0.2 + index * 0.18 + row * 0.1}s` }}><StickerBadge sticker={sticker} pop size={88} tilt={index % 2 ? 6 : -6} /></div>)}
                </div>
              ) : null}
              {goal ? (
                <div className="mt-3.5">
                  <div className="h-2 overflow-hidden rounded-full bg-black/[0.07]"><div className="h-full rounded-full bg-brand transition-[width] duration-700" style={{ width: `${Math.round(((goal.goal - goal.left) / goal.goal) * 100)}%` }} /></div>
                  <p className="mt-1.5 text-xs text-black/55">{t("goalLeft", { left: goal.left, sticker: `${goal.sticker.emoji} ${t(`stickers.${goal.sticker.id}.name`)}` })}</p>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {offerPush && firstKid ? (
        <div className="mt-3 flex items-center gap-3 rounded-2xl border border-black/10 p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10 text-brand"><BellRing className="h-5 w-5" /></span>
          <p className="min-w-0 flex-1 text-[13px] leading-snug">{t("pushOffer", { name: firstKid.name })}</p>
          <button type="button" onClick={() => { setOfferPush(false); void turnOnNotifications(); }} className="h-9 shrink-0 rounded-lg bg-black px-3 text-xs font-semibold text-white">{t("yesPlease")}</button>
        </div>
      ) : null}

      <div className="mt-5 grid grid-cols-2 gap-2">
        <button type="button" onClick={onClose} className="h-12 rounded-xl bg-[#f2f2f2] text-sm font-semibold">{tCommon("done")}</button>
        <Link prefetch={false} href={`/made${firstKid ? `?kid=${firstKid.id}` : ""}`} className="flex h-12 items-center justify-center rounded-xl bg-black text-sm font-semibold text-white">{t("stickerBook")}</Link>
      </div>
    </div>
  );
}
