/** The screens of onboarding, in order. The one a person has reached is saved to their account (user_profiles.onboarding_step). */
export const ONBOARDING_STEPS = ["role", "details", "value", "premium", "stay", "welcome"] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];
