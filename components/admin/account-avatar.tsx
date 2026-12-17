"use client";

import Avatar from "boring-avatars";

import { AVATAR_COLORS } from "@/components/user-avatar";

/**
 * A customer's avatar exactly as they see it on their own profile: the app draws it from their account id
 * (see UserAvatar), so the same id gives the same face here.
 */
export function AccountAvatar({ userId, size = 36 }: { userId: string; size?: number }) {
  return <Avatar variant="beam" name={userId} colors={AVATAR_COLORS} size={size} aria-hidden="true" className="shrink-0 rounded-full" />;
}
