/** The screens of onboarding, in order. The one a person has reached is saved to their account (user_profiles.onboarding_step). */
export const ONBOARDING_STEPS = ["role", "details", "value", "premium", "stay", "welcome"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** Who someone says they are. The database allows only these too (user_profiles.role). */
export const USER_ROLES = ["parent", "teacher", "school", "other"] as const;
export type UserRole = (typeof USER_ROLES)[number];
export const toUserRole = (value: unknown): UserRole | null => USER_ROLES.find((role) => role === value) ?? null;

/** Remembers, per account, that setup should end on the Instagram steps instead of the home page. */
export const AFTER_SETUP_COOKIE = "lovely-after-setup";
