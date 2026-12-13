"use client";

import Avatar from "boring-avatars";

import { useUserId } from "@/components/phone-hint";

// The brand purple with the soft, bright colours of the crafts.
export const AVATAR_COLORS = ["#992BF1", "#FF8FB1", "#FFC94D", "#5CC8B5", "#6FB1FC"];

// The same kind of face without the colours, for visitors who are not signed in.
const GUEST_COLORS = ["#8a8a8a", "#b5b5b5", "#cfcfcf", "#dedede", "#a3a3a3"];

/**
 * The signed-in person's own avatar, drawn from their account id, so it is the same face on every page and device.
 * Signed-out visitors all get one gray face, which takes its colours once they sign in. (Children have their own chosen
 * pictures: see KidAvatar.)
 */
export function UserAvatar({ className = "h-6 w-6" }: { /** Sets the size. */ className?: string }) {
  const userId = useUserId();
  return <Avatar variant="beam" name={userId ?? "Poppy"} colors={userId ? AVATAR_COLORS : GUEST_COLORS} aria-hidden="true" className={`shrink-0 rounded-full ${className}`} />;
}
