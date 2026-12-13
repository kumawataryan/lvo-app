"use client";

import { useEffect } from "react";

import { INVITE_COOKIE, INVITE_COOKIE_SECONDS, writeInviteVisit, type InviteVisit } from "@/lib/invites/shared";

/** Keeps whose link a signed-out visitor came from, so both people get their extra downloads if the visitor joins later. */
export function RememberInvite({ code, source, slug }: InviteVisit) {
  useEffect(() => {
    document.cookie = `${INVITE_COOKIE}=${writeInviteVisit({ code, source, slug })}; path=/; max-age=${INVITE_COOKIE_SECONDS}; samesite=lax${window.location.protocol === "https:" ? "; secure" : ""}`;
  }, [code, source, slug]);
  return null;
}
