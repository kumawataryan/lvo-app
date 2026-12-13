"use client";

import { isInviteCode, type InviteStatus } from "@/lib/invites/shared";

/** The signed-in person's invite. Rejects when it could not be loaded (or nobody is signed in). */
export async function fetchInvite(signal?: AbortSignal): Promise<InviteStatus> {
  const response = await fetch("/api/invite", { signal });
  const data = (await response.json().catch(() => null)) as InviteStatus | null;
  if (!response.ok || !data || !isInviteCode(data.code)) throw new Error("The invite could not be loaded.");
  return data;
}
