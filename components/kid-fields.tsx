"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Check, ChevronLeft, ChevronRight, Mars, Venus, X } from "lucide-react";

import { translator } from "@/i18n/outside-react";
import { AVATARS, avatarForGender, isValidAvatar, type KidGender } from "@/lib/avatars/config";
import type { FamilyKid, UserRole } from "@/lib/onboarding/server";

/** A child as the forms hold it. Onboarding and the Kids pages share this and the fields below. */
export type KidDraft = { id?: string; name: string; birthYear: string; avatar: string; gender: KidGender | null };

const GENDERS: { id: KidGender; label: "fields.boy" | "fields.girl"; icon: typeof Mars }[] = [{ id: "boy", label: "fields.boy", icon: Mars }, { id: "girl", label: "fields.girl", icon: Venus }];

export const kidField = "h-14 w-full rounded-2xl bg-[#f2f2f2] px-4 text-[15px] outline-none ring-black/10 placeholder:text-black/55 focus:ring-2";

const buzz = (ms = 6) => { try { navigator.vibrate?.(ms); } catch { /* not supported */ } };

/** A new child starts with the next avatar in turn, and that avatar's gender. */
export function freshKid(index: number): KidDraft {
  const avatar = AVATARS[index % AVATARS.length];
  return { name: "", birthYear: "", avatar: avatar.id, gender: avatar.gender };
}

export const toKidDraft = (kid: FamilyKid): KidDraft => ({ id: kid.id, name: kid.name, birthYear: String(kid.birthYear), avatar: kid.avatar, gender: kid.gender === "boy" || kid.gender === "girl" ? kid.gender : null });

/** A child can be saved once a birth year and boy or girl are chosen. A missing name becomes "Child 1". */
export const kidReady = (kid: KidDraft | null | undefined) => Boolean(kid?.birthYear && kid.gender);

/**
 * Saves the whole list of children. Returns the saved list, or the message to show when it did not work.
 * `complete: false` saves without marking setup as finished (onboarding does that at its last screen).
 */
export async function saveKids(items: KidDraft[], family: { parentName: string; role: UserRole | null; complete?: boolean }): Promise<{ kids: KidDraft[] } | { error: string }> {
  const t = translator("kids");
  const kids = items.map((kid, index) => ({ ...kid, name: kid.name.trim() || t("fields.defaultName", { number: index + 1 }), avatar: isValidAvatar(kid.avatar) ? kid.avatar : AVATARS[index % AVATARS.length].id }));
  try {
    const response = await fetch("/api/onboarding", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...family, kids }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) return { error: result.error ?? t("fields.saveFailed") };
    return { kids: (result.kids ?? kids) as KidDraft[] };
  } catch {
    return { error: t("fields.saveFailedOffline") };
  }
}

/** The avatars to choose from. `layout="row"` scrolls sideways on phones; `"grid"` shows them all at once. */
export function KidAvatarPicker({ kid, onChange, layout = "row" }: { kid: KidDraft; onChange: (patch: Partial<KidDraft>) => void; layout?: "row" | "grid" }) {
  const t = useTranslations("kids");
  const buttons = AVATARS.map((item, index) => { const selected = kid.avatar === item.id; return (
    <button key={item.id} type="button" role="radio" aria-label={t("fields.avatarNumber", { number: index + 1 })} aria-checked={selected} onClick={() => { buzz(); onChange({ avatar: item.id, gender: item.gender }); }} className={`relative shrink-0 rounded-full bg-[#f2f2f2] transition hover:scale-105 active:scale-90 ${layout === "grid" ? "aspect-square w-full" : "h-[72px] w-[72px]"} ${selected ? "ring-2 ring-black ring-offset-2" : ""}`}>
      <Image src={item.src} alt="" width={96} height={96} className="h-full w-full rounded-full object-cover" />
      {selected ? <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-black text-white"><Check className="h-2.5 w-2.5" strokeWidth={3} /></span> : null}
    </button>
  ); });
  if (layout === "grid") return <div className="grid grid-cols-5 gap-3" role="radiogroup" aria-label={t("fields.avatar")}>{buttons}</div>;
  return (
    <div className="-mx-5 overflow-x-auto pb-3 pt-1 [scrollbar-width:none] min-[1033px]:mx-0 [&::-webkit-scrollbar]:hidden">
      <div className="ml-5 flex w-max gap-3 pr-5 min-[1033px]:ml-1 min-[1033px]:w-auto min-[1033px]:flex-wrap min-[1033px]:pr-0" role="radiogroup" aria-label={t("fields.avatar")}>{buttons}</div>
    </div>
  );
}

/** First name, birth year and boy/girl. */
export function KidDetailFields({ kid, onChange, autoFocus = false, onEnter }: { kid: KidDraft; onChange: (patch: Partial<KidDraft>) => void; autoFocus?: boolean; onEnter?: () => void }) {
  const t = useTranslations("kids");
  const common = useTranslations("common");
  const [yearOpen, setYearOpen] = useState(false);
  const [yearPage, setYearPage] = useState(0);
  const year = useMemo(() => new Date().getFullYear(), []);
  const years = useMemo(() => Array.from({ length: 12 }, (_, i) => year - yearPage * 12 - i).filter((item) => item >= 1920), [year, yearPage]);

  function openYears() {
    const selected = Number(kid.birthYear);
    setYearPage(selected ? Math.floor((year - selected) / 12) : 0);
    setYearOpen(true);
  }

  return (
    <>
      <div className="space-y-3">
        <input aria-label={t("fields.childName")} autoFocus={autoFocus} maxLength={40} autoComplete="off" enterKeyHint="next" value={kid.name} onChange={(e) => onChange({ name: e.target.value })} onKeyDown={(e) => { if (e.key !== "Enter") return; e.preventDefault(); if (!kid.birthYear) openYears(); else onEnter?.(); }} placeholder={t("fields.firstName")} className={kidField} />
        <button type="button" onClick={openYears} className={`flex h-14 w-full items-center justify-between rounded-2xl bg-[#f2f2f2] px-4 text-left text-[15px] ${kid.birthYear ? "text-black" : "text-black/55"}`}>
          <span>{t("fields.birthYear")}</span><span className="font-semibold text-black">{kid.birthYear || t("fields.choose")}</span>
        </button>
        <div className="flex h-14 w-full items-center gap-1 rounded-2xl bg-[#f2f2f2] p-1" role="group" aria-label={t("fields.boyOrGirl")}>
          {GENDERS.map((option) => { const selected = kid.gender === option.id; const Icon = option.icon; return <button key={option.id} type="button" aria-pressed={selected} onClick={() => { if (!selected) onChange({ gender: option.id, avatar: avatarForGender(kid.avatar, option.id) }); }} className={`flex h-full flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-colors ${selected ? "bg-black text-white" : "text-black/55"}`}><Icon className="h-4 w-4" strokeWidth={2.25} />{t(option.label)}</button>; })}
        </div>
      </div>

      {yearOpen ? <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 px-2 min-[1033px]:items-center" onPointerDown={(e) => { if (e.target === e.currentTarget) setYearOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-label={t("fields.chooseBirthYear")} className="mb-2 w-full max-w-[414px] rounded-[28px] bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl duration-200 animate-in fade-in slide-in-from-bottom-4 motion-reduce:animate-none min-[1033px]:mb-0 min-[1033px]:max-w-[380px] min-[1033px]:zoom-in-95 min-[1033px]:slide-in-from-bottom-0">
          <div className="flex items-center justify-between">
            <button type="button" aria-label={t("fields.moreRecentYears")} disabled={!yearPage} onClick={() => setYearPage((page) => Math.max(0, page - 1))} className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f2f2f2] disabled:opacity-25"><ChevronLeft className="h-5 w-5" /></button>
            <h2 className="font-semibold">{t("fields.birthYear")}</h2>
            <button type="button" aria-label={common("close")} onClick={() => setYearOpen(false)} className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f2f2f2]"><X className="h-5 w-5" /></button>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2">{years.map((item) => <button key={item} type="button" onClick={() => { buzz(); onChange({ birthYear: String(item) }); setYearOpen(false); }} className={`h-12 rounded-xl text-sm font-semibold transition active:scale-95 ${kid.birthYear === String(item) ? "bg-black text-white" : "bg-[#f2f2f2]"}`}>{item}</button>)}</div>
          {years.at(-1)! > 1920 ? <button type="button" onClick={() => setYearPage((page) => page + 1)} className="mt-3 flex h-11 w-full items-center justify-center gap-1 text-sm font-semibold text-black/60">{t("fields.earlier")} <ChevronRight className="h-4 w-4" /></button> : null}
        </section>
      </div> : null}
    </>
  );
}

/** Avatar row, then first name, birth year and boy/girl. Picking an avatar also sets boy or girl to match it. */
export function KidFields(props: { kid: KidDraft; onChange: (patch: Partial<KidDraft>) => void; autoFocus?: boolean; onEnter?: () => void }) {
  return (
    <>
      <KidAvatarPicker kid={props.kid} onChange={props.onChange} />
      <div className="mt-5"><KidDetailFields {...props} /></div>
    </>
  );
}
