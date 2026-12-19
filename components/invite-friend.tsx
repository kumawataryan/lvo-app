"use client";

import { useEffect, useState } from "react";
import Avatar from "boring-avatars";
import { ChevronRight, Gift } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { ShareLinkGrid } from "@/components/share-options";
import { AVATAR_COLORS } from "@/components/user-avatar";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { localizeHref, type Locale } from "@/i18n/config";
import { fetchInvite } from "@/lib/invites/client";
import { INVITE_BONUS, INVITE_MAX_REWARDS, type InviteStatus } from "@/lib/invites/shared";

/** The person's invite link with the places to send it. Used in the invite sheet and on the plan screen. */
export function InvitePanel({ onClose }: { onClose: () => void }) {
  const t = useTranslations("invite");
  const locale = useLocale() as Locale;
  const [invite, setInvite] = useState<InviteStatus | null | undefined>(undefined);
  useEffect(() => {
    const controller = new AbortController();
    fetchInvite(controller.signal).then(setInvite).catch(() => { if (!controller.signal.aborted) setInvite(null); });
    return () => controller.abort();
  }, []);

  if (invite === undefined) return <div aria-busy="true" className="h-64 animate-pulse rounded-2xl bg-[#f2f2f2]" />;
  if (!invite) return <p role="alert" className="py-10 text-center text-sm text-black/60">{t("loadFailed")}</p>;
  return (
    <div className="space-y-5">
      <ShareLinkGrid variant="sheet" onClose={onClose} link={{ url: `${window.location.origin}${localizeHref(`/invite/${invite.code}`, locale)}`, name: t("shareName"), title: t("shareText", { bonus: INVITE_BONUS }) }} />
      {invite.joined ? (
        <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {t("joinedSummary", { joined: invite.joined, earned: invite.rewarded * INVITE_BONUS })}
          {invite.rewarded >= INVITE_MAX_REWARDS ? ` ${t("maxReached")}` : ""}
        </p>
      ) : null}
    </div>
  );
}

function InviteSheet({ subscribed, onClose }: { subscribed: boolean; onClose: () => void }) {
  const t = useTranslations("invite");
  return (
    <Drawer open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DrawerContent>
        <DrawerTitle className="text-xl font-semibold tracking-tight">{t("title")}</DrawerTitle>
        <DrawerDescription className="mb-5 mt-1 text-sm leading-6 text-black/60">{subscribed ? t("sheetBodySubscribed", { bonus: INVITE_BONUS }) : t("sheetBody", { bonus: INVITE_BONUS })}</DrawerDescription>
        <InvitePanel onClose={onClose} />
      </DrawerContent>
    </Drawer>
  );
}

// Made-up names: each one only decides which face is drawn.
const FACES = ["Maple", "Juniper", "Clover", "Poppy"];

/** A tile between the crafts of a feed, black so it stands out from the plan tile. Only for signed-in people: an invite link needs an account. */
export function InviteCard({ subscribed }: { subscribed: boolean }) {
  const t = useTranslations("invite");
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="rounded-[22px] bg-black p-5 text-white">
        <div aria-hidden="true" className="flex -space-x-3">
          {FACES.map((name) => <Avatar key={name} variant="beam" name={name} colors={AVATAR_COLORS} className="h-10 w-10 shrink-0 rounded-full ring-2 ring-black" />)}
        </div>
        <p className="mt-4 text-base font-semibold leading-tight">{t("title")}</p>
        <p className="mt-2 text-xs leading-5 text-white/75">{subscribed ? t("cardBodySubscribed", { bonus: INVITE_BONUS }) : t("cardBody", { bonus: INVITE_BONUS })}</p>
        <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="mt-4 h-11 w-full rounded-xl bg-white text-sm font-semibold text-black transition active:scale-[0.98]">{t("inviteButton")}</button>
      </div>
      {open ? <InviteSheet subscribed={subscribed} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** On the profile: opens the invite sheet. */
export function InviteFriendRow({ subscribed }: { subscribed: boolean }) {
  const t = useTranslations("invite");
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="flex w-full items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 text-left transition active:scale-[0.98]">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><Gift className="h-5 w-5" aria-hidden="true" /></span>
        {/* The extra downloads are for free accounts only, so for subscribers it is a present for the friend. */}
        <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{t("title")}</span><span className="mt-1 block truncate text-xs text-black/55">{subscribed ? t("rowBodySubscribed", { bonus: INVITE_BONUS }) : t("rowBody", { bonus: INVITE_BONUS })}</span></span>
        <ChevronRight className="h-4 w-4 shrink-0 text-black/30" aria-hidden="true" />
      </button>
      {open ? <InviteSheet subscribed={subscribed} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
