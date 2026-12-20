import { localized } from "@/lib/content/server";
import { pageMeta } from "@/lib/seo";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { getSessionUser } from "@/lib/auth/session";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { RememberInvite } from "@/components/remember-invite";
import { isInviteCode, type InviteVisit } from "@/lib/invites/shared";
import { getCachedSet, getCachedSets } from "@/lib/sets/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { SetsScreen } from "./sets-screen";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ open?: string; /** The invite code of the person who shared this link. */ ref?: string }> };

/** A link to one set shows that set's own name and picture where it is shared. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { open } = await searchParams;
  const t = await getTranslations("sets");
  const set = typeof open === "string" ? await localized(getCachedSet(open)).catch(() => null) : null;
  if (set) return pageMeta({ title: set.name, description: set.description || t("metaSetDescription", { count: set.count }), path: `/sets/${set.slug}`, image: set.covers[0], locale: await getLocale() });
  return pageMeta({ title: t("title"), description: t("metaDescription"), path: "/sets", locale: await getLocale() });
}

// Every published set on one page. Sets live here, apart from the feed of single crafts.
export default async function SetsPage({ searchParams }: Props) {
  const { open, ref } = await searchParams;
  const visit: InviteVisit | null = isInviteCode(ref) ? { code: ref, source: "set", slug: open } : null;
  const accountPromise = (async () => {
    const supabase = await createSupabaseAuthServerClient();
    const user = await getSessionUser(supabase);
    if (!user) return { signedIn: false, subscribed: false };
    return { signedIn: true, subscribed: await hasActiveSubscription(supabase, user.id).catch(() => false) };
  })();
  const [sets, { signedIn, subscribed }] = await Promise.all([localized(getCachedSets()), accountPromise]);
  return (
    <>
      {visit && !signedIn ? <RememberInvite {...visit} /> : null}
      <SetsScreen sets={sets} subscribed={subscribed} openSlug={open ?? null} />
    </>
  );
}
