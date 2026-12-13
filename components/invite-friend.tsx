"use client";

import { useEffect, useState } from "react";
import Avatar from "boring-avatars";
import { ChevronRight, Gift } from "lucide-react";

import { ShareLinkGrid } from "@/components/share-options";
import { AVATAR_COLORS } from "@/components/user-avatar";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { fetchInvite } from "@/lib/invites/client";
import { INVITE_BONUS, INVITE_MAX_REWARDS, type InviteStatus } from "@/lib/invites/shared";

/** The person's invite link with the places to send it. Used in the invite sheet and on the plan screen. */
export function InvitePanel({ onClose }: { onClose: () => void }) {
  const [invite, setInvite] = useState<InviteStatus | null | undefined>(undefined);
  useEffect(() => {
    const controller = new AbortController();
    fetchInvite(controller.signal).then(setInvite).catch(() => { if (!controller.signal.aborted) setInvite(null); });
    return () => controller.abort();
  }, []);

  if (invite === undefined) return <div aria-busy="true" className="h-64 animate-pulse rounded-2xl bg-[#f2f2f2]" />;
  if (!invite) return <p role="alert" className="py-10 text-center text-sm text-black/60">Your invite link could not be loaded. Please try again.</p>;
  return (
    <div className="space-y-5">
      <ShareLinkGrid variant="sheet" onClose={onClose} link={{ url: `${window.location.origin}/invite/${invite.code}`, name: "Join me on Lovely", title: `Join me on Lovely for printable crafts. You get ${INVITE_BONUS} extra free downloads.` }} />
      {invite.joined ? (
        <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {invite.joined} {invite.joined === 1 ? "friend has" : "friends have"} joined. You earned {invite.rewarded * INVITE_BONUS} extra downloads.
          {invite.rewarded >= INVITE_MAX_REWARDS ? " That is the most you can earn, but your friends still get theirs." : ""}
        </p>
      ) : null}
    </div>
  );
}

function InviteSheet({ subscribed, onClose }: { subscribed: boolean; onClose: () => void }) {
  return (
    <Drawer open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DrawerContent>
        <DrawerTitle className="text-xl font-semibold tracking-tight">Invite a friend</DrawerTitle>
        <DrawerDescription className="mb-5 mt-1 text-sm leading-6 text-black/60">{subscribed ? `When they join, they get ${INVITE_BONUS} extra downloads of free crafts.` : `When they join, you both get ${INVITE_BONUS} extra downloads of free crafts. They don’t expire.`}</DrawerDescription>
        <InvitePanel onClose={onClose} />
      </DrawerContent>
    </Drawer>
  );
}

// Made-up names: each one only decides which face is drawn.
const FACES = ["Maple", "Juniper", "Clover", "Poppy"];

/** A tile between the crafts of a feed, black so it stands out from the plan tile. Only for signed-in people: an invite link needs an account. */
export function InviteCard({ subscribed }: { subscribed: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="rounded-[22px] bg-black p-5 text-white">
        <div aria-hidden="true" className="flex -space-x-3">
          {FACES.map((name) => <Avatar key={name} variant="beam" name={name} colors={AVATAR_COLORS} className="h-10 w-10 shrink-0 rounded-full ring-2 ring-black" />)}
        </div>
        <p className="mt-4 text-base font-semibold leading-tight">Invite a friend</p>
        <p className="mt-2 text-xs leading-5 text-white/75">{subscribed ? `They get ${INVITE_BONUS} extra free downloads when they join.` : `You both get ${INVITE_BONUS} extra free downloads when they join.`}</p>
        <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="mt-4 h-11 w-full rounded-xl bg-white text-sm font-semibold text-black transition active:scale-[0.98]">Invite</button>
      </div>
      {open ? <InviteSheet subscribed={subscribed} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** On the profile: opens the invite sheet. */
export function InviteFriendRow({ subscribed }: { subscribed: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="flex w-full items-center gap-3 rounded-2xl bg-[#f2f2f2] p-4 text-left transition active:scale-[0.98]">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white"><Gift className="h-5 w-5" aria-hidden="true" /></span>
        {/* The extra downloads are for free accounts only, so for subscribers it is a present for the friend. */}
        <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Invite a friend</span><span className="mt-1 block truncate text-xs text-black/55">{subscribed ? `They get ${INVITE_BONUS} extra free downloads` : `You both get ${INVITE_BONUS} extra downloads`}</span></span>
        <ChevronRight className="h-4 w-4 shrink-0 text-black/30" aria-hidden="true" />
      </button>
      {open ? <InviteSheet subscribed={subscribed} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
