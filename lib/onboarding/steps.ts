/**
 * The steps a profile can have saved on the account (user_profiles.onboarding_step). The profile page has the first
 * two; the rest are from when setup was longer, and are still read for accounts that stopped there.
 */
export const ONBOARDING_STEPS = ["role", "details", "value", "premium", "stay", "welcome"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** Who someone says they are. The database allows only these too (user_profiles.role). */
export const USER_ROLES = ["parent", "teacher", "school", "other"] as const;
export type UserRole = (typeof USER_ROLES)[number];
export const toUserRole = (value: unknown): UserRole | null => USER_ROLES.find((role) => role === value) ?? null;
