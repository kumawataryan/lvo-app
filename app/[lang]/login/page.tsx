import { pageMeta } from "@/lib/seo";
import { getSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { localHref } from "@/i18n/server";

import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("auth");
  return pageMeta({ title: t("metaLoginTitle"), path: "/login", locale: await getLocale() });
}

/** Someone already signed in never sees the form: they go straight to where they were headed. */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reason?: string }> }) {
  const [{ reason }, t] = await Promise.all([searchParams, getTranslations("auth")]);
  if (isSupabaseConfigured()) {
    const [{ next }, supabase] = await Promise.all([searchParams, createSupabaseAuthServerClient()]);
    const user = await getSessionUser(supabase);
    if (user) redirect(await localHref(typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/"));
  }
  return <LoginForm notice={reason === "signed-out" ? t("noticeSignedOut") : reason === "instagram" ? t("noticeInstagram") : null} />;
}
