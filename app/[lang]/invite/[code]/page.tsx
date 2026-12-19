import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { redirect } from "next/navigation";
import type { Locale } from "@/i18n/config";
import { localHref } from "@/i18n/server";
import { ArrowRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { AuthShell, AuthTitle } from "@/components/auth-shell";
import { RememberInvite } from "@/components/remember-invite";
import { getSessionUser } from "@/lib/auth/session";
import { INVITE_BONUS, inviteStartPath, isInviteCode } from "@/lib/invites/shared";
import { isOnboardingCompleted } from "@/lib/onboarding/server";
import { pageMeta } from "@/lib/seo";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("invite");
  return { ...pageMeta({ title: t("metaTitle"), description: t("metaDescription", { bonus: INVITE_BONUS }), locale: (await getLocale()) as Locale }), robots: { index: false, follow: false } };
}

// Where an invite link leads. Only people without an account see it; everyone else goes on to the app.
export default async function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!isInviteCode(code)) redirect(await localHref("/"));
  const supabase = await createSupabaseAuthServerClient();
  const user = await getSessionUser(supabase);
  if (user) redirect(await localHref((await isOnboardingCompleted(supabase, user.id).catch(() => true)) ? "/" : inviteStartPath({ code, source: "invite" })));
  const t = await getTranslations("invite");
  return (
    <AuthShell>
      <RememberInvite code={code} source="invite" />
      <AuthTitle sub={t("pageBody", { bonus: INVITE_BONUS })}>{t("pageTitle")}</AuthTitle>
      <Link prefetch={false} href={`/login?next=${encodeURIComponent(`/invite/${code}`)}`} className="mt-5 flex h-14 w-full items-center gap-2 rounded-2xl bg-black px-5 text-base font-bold text-white transition hover:bg-neutral-800 active:scale-[.98] min-[1033px]:mt-8 min-[1033px]:h-16 min-[1033px]:px-6 min-[1033px]:text-lg">{t("joinFree")} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
      <Link prefetch={false} href="/" className="mt-2 flex h-12 items-center text-sm font-semibold text-black/60 transition hover:text-black">{t("lookAround")}</Link>
    </AuthShell>
  );
}
