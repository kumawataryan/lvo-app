import "server-only";

import { randomInt } from "node:crypto";

import { INVITE_BONUS, INVITE_MAX_REWARDS, type InviteStatus, type InviteVisit } from "@/lib/invites/shared";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

// No letters or digits that are easily mixed up when a link is read out or typed.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const randomCode = (length: number) => Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/** The code in this person's invite links, made the first time it is needed. */
export async function getInviteCode(userId: string): Promise<string> {
  const supabase = createSupabaseServiceRoleClient();
  const read = () => supabase.from("invite_codes").select("code").eq("user_id", userId).maybeSingle();
  const { data, error } = await read();
  if (error) throw error;
  if (data) return data.code;
  const { data: created, error: createError } = await supabase.from("invite_codes").insert({ user_id: userId, code: randomCode(8) }).select("code").single();
  if (!createError) return created.code;
  // Two requests at once: the other one made it.
  const { data: other } = await read();
  if (!other) throw createError;
  return other.code;
}

export async function getInviteStatus(userId: string): Promise<InviteStatus> {
  const [code, { data, error }] = await Promise.all([
    getInviteCode(userId),
    createSupabaseServiceRoleClient().from("invites").select("inviter_rewarded").eq("inviter_id", userId),
  ]);
  if (error) throw error;
  return { code, joined: data.length, rewarded: data.filter((invite) => invite.inviter_rewarded).length };
}

/** Counts a person who just finished setting up as invited, and gives both sides their extra downloads. */
export async function acceptInvite(userId: string, visit: InviteVisit): Promise<boolean> {
  const { data, error } = await createSupabaseServiceRoleClient().rpc("accept_invite", { p_invitee: userId, p_code: visit.code, p_source: visit.source, p_bonus: INVITE_BONUS, p_max_rewards: INVITE_MAX_REWARDS });
  if (error) console.error("Unable to accept an invite", error);
  return data === true;
}
