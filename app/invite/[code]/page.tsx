import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";

import { AuthShell, AuthTitle } from "@/components/auth-shell";
import { RememberInvite } from "@/components/remember-invite";
import { getSessionUser } from "@/lib/auth/session";
import { INVITE_BONUS, inviteStartPath, isInviteCode } from "@/lib/invites/shared";
import { isOnboardingCompleted } from "@/lib/onboarding/server";
import { pageMeta } from "@/lib/seo";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { ...pageMeta({ title: "You’re invited", description: `Join Lovely for printable crafts with videos, and get ${INVITE_BONUS} extra free downloads.` }), robots: { index: false, follow: false } };

// Where an invite link leads. Only people without an account see it; everyone else goes on to the app.
export default async function InvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!isInviteCode(code)) redirect("/");
  const supabase = await createSupabaseAuthServerClient();
  const user = await getSessionUser(supabase);
  if (user) redirect((await isOnboardingCompleted(supabase, user.id).catch(() => true)) ? "/" : inviteStartPath({ code, source: "invite" }));
  return (
    <AuthShell>
      <RememberInvite code={code} source="invite" />
      <AuthTitle sub={`Printable crafts with videos, for home and class. Join free and you and your friend each get ${INVITE_BONUS} extra downloads.`}>A friend invited you to Lovely</AuthTitle>
      <Link prefetch={false} href={`/login?join=1&next=${encodeURIComponent(`/invite/${code}`)}`} className="mt-5 flex h-14 w-full items-center gap-2 rounded-2xl bg-black px-5 text-base font-bold text-white transition hover:bg-neutral-800 active:scale-[.98] min-[1033px]:mt-8 min-[1033px]:h-16 min-[1033px]:px-6 min-[1033px]:text-lg">Join free <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
      <Link prefetch={false} href="/" className="mt-2 flex h-12 items-center text-sm font-semibold text-black/60 transition hover:text-black">Look around first</Link>
    </AuthShell>
  );
}
