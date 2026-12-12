"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Trash2 } from "lucide-react";

import { KidAvatar } from "@/components/kid-avatar";
import { KidAvatarPicker, KidDetailFields, freshKid, kidReady, saveKids, toKidDraft, type KidDraft } from "@/components/kid-fields";
import type { FamilyOnboarding } from "@/lib/onboarding/server";
import { BackButton } from "@/components/back-button";

/** Add a child (`index` is null) or edit and remove the child at `index`. Saving goes back to the Kids list. */
export function KidEditor({ family, index }: { family: FamilyOnboarding; index: number | null }) {
  const router = useRouter();
  const [kids] = useState<KidDraft[]>(() => family.kids.map(toKidDraft));
  const [kid, setKid] = useState<KidDraft>(() => (index === null ? freshKid(kids.length) : kids[index]));
  const [busy, setBusy] = useState<"save" | "remove" | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const adding = index === null;
  const ready = kidReady(kid);

  async function save(next: KidDraft[], action: "save" | "remove") {
    setBusy(action); setError(null);
    const result = await saveKids(next, { parentName: family.parentName, role: family.role });
    if ("error" in result) { setBusy(null); setError(result.error); return; }
    router.replace("/kids");
    router.refresh();
  }

  const saveKid = () => { if (ready && !busy) void save(adding ? [...kids, kid] : kids.map((item, i) => (i === index ? kid : item)), "save"); };

  const change = (patch: Partial<KidDraft>) => { setError(null); setKid((current) => ({ ...current, ...patch })); };

  const actions = confirmRemove ? (
    <div className="rounded-2xl bg-red-50 p-4">
      <p className="text-sm font-semibold text-red-800">Remove {kid.name || "this child"}?</p>
      <p className="mt-1 text-xs text-red-800/70">Their saved crafts stay in your collections.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" disabled={Boolean(busy)} onClick={() => setConfirmRemove(false)} className="h-11 rounded-xl bg-white text-sm font-semibold">Cancel</button>
        <button type="button" disabled={Boolean(busy)} onClick={() => void save(kids.filter((_, i) => i !== index), "remove")} className="flex h-11 items-center justify-center gap-2 rounded-xl bg-red-600 text-sm font-semibold text-white">{busy === "remove" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}Remove</button>
      </div>
    </div>
  ) : (
    <>
      <button type="button" disabled={!ready || Boolean(busy)} onClick={saveKid} className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-black text-[15px] font-semibold text-white transition active:scale-[.98] enabled:hover:bg-neutral-800 disabled:bg-black/15">{busy === "save" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}{adding ? "Add child" : "Save"}</button>
      {adding ? null : <button type="button" onClick={() => setConfirmRemove(true)} className="mt-1 flex h-12 w-full items-center justify-center gap-2 text-sm font-semibold text-red-600"><Trash2 className="h-4 w-4" />Remove child</button>}
    </>
  );

  return (
    <main className="min-h-dvh bg-white text-black">
      <div className="flex min-h-dvh w-full flex-col px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] md:px-4 lg:px-5 min-[1033px]:pb-5">
        <header className="relative flex h-14 items-center justify-center min-[1033px]:justify-start min-[1033px]:gap-4">
          <BackButton label="Back to kids" href="/kids" className="absolute left-0 min-[1033px]:static" />
          <h1 className="text-base font-semibold min-[1033px]:text-3xl min-[1033px]:tracking-tight">{adding ? "Add child" : `Edit ${kid.name.trim() || "child"}`}</h1>
        </header>

        {/* Phones: one column, avatars in a row that scrolls sideways. */}
        <div className="mt-5 flex flex-1 flex-col px-2 md:px-1 min-[1033px]:hidden">
          <KidAvatarPicker kid={kid} onChange={change} />
          <div className="mt-5"><KidDetailFields kid={kid} onChange={change} autoFocus={adding} onEnter={saveKid} /></div>
          {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
          <div className="mt-auto pt-8">{actions}</div>
        </div>

        {/* Desktop: the whole width. Every avatar on the left, the chosen one and the details on the right. */}
        <div className="mt-5 hidden flex-1 grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-5 min-[1033px]:grid">
          <section className="rounded-[28px] bg-[#f7f7f5] p-8">
            <h2 className="text-sm font-semibold text-black/55">Choose an avatar</h2>
            <div className="mt-5"><KidAvatarPicker kid={kid} onChange={change} layout="grid" /></div>
          </section>
          <section className="flex flex-col rounded-[28px] border border-black/8 p-8">
            <div className="flex items-center gap-5">
              <KidAvatar avatar={kid.avatar} size={112} />
              <div className="min-w-0">
                <p className="truncate text-2xl font-semibold tracking-tight">{kid.name.trim() || "Your child"}</p>
                <p className="mt-1 text-sm text-black/55">{kid.birthYear ? `Born ${kid.birthYear}` : "Add their name and birth year"}</p>
              </div>
            </div>
            <div className="mt-8"><KidDetailFields kid={kid} onChange={change} autoFocus={adding} onEnter={saveKid} /></div>
            {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
            <div className="mt-auto pt-8">{actions}</div>
          </section>
        </div>
      </div>
    </main>
  );
}
