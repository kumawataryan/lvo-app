import "server-only";

import { ONBOARDING_STEPS, type OnboardingStep } from "@/lib/onboarding/steps";

import type { SupabaseClient } from "@supabase/supabase-js";

export type FamilyKid = {
  id: string;
  name: string;
  birthYear: number;
  avatar: string;
  gender: string | null;
  sortOrder: number;
};

export type UserRole = "parent" | "teacher";

export type FamilyOnboarding = {
  parentName: string;
  role: UserRole | null;
  completed: boolean;
  kids: FamilyKid[];
};

export async function getFamilyOnboarding(supabase: SupabaseClient, userId: string): Promise<FamilyOnboarding> {
  const [profileResult, kidsResult] = await Promise.all([
    supabase.from("user_profiles").select("parent_name, role, onboarding_completed_at").eq("user_id", userId).maybeSingle(),
    supabase.from("kids").select("id, name, birth_year, avatar, gender, sort_order").eq("user_id", userId).order("sort_order"),
  ]);

  if (profileResult.error) throw profileResult.error;
  if (kidsResult.error) throw kidsResult.error;

  return {
    parentName: profileResult.data?.parent_name ?? "",
    role: profileResult.data?.role === "parent" || profileResult.data?.role === "teacher" ? profileResult.data.role : null,
    completed: Boolean(profileResult.data?.onboarding_completed_at),
    kids: (kidsResult.data ?? []).map((kid) => ({
      id: kid.id,
      name: kid.name,
      birthYear: kid.birth_year,
      avatar: kid.avatar,
      gender: kid.gender ?? null,
      sortOrder: kid.sort_order,
    })),
  };
}

/** The onboarding step saved to the account. Null when there is none, or when it could not be read. */
export async function getOnboardingStep(supabase: SupabaseClient, userId: string): Promise<OnboardingStep | null> {
  const { data, error } = await supabase.from("user_profiles").select("onboarding_step").eq("user_id", userId).maybeSingle();
  if (error) return null;
  const step = (data as { onboarding_step?: string | null } | null)?.onboarding_step;
  return ONBOARDING_STEPS.includes(step as OnboardingStep) ? (step as OnboardingStep) : null;
}

/** Just whether onboarding is done: one small query, for pages that only need to redirect. */
export async function isOnboardingCompleted(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase.from("user_profiles").select("onboarding_completed_at").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return Boolean(data?.onboarding_completed_at);
}
