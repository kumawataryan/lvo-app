import { pageMeta } from "@/lib/seo";
import { getSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";

import { createSupabaseAuthServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";
export const metadata = pageMeta({ title: "Sign in", path: "/login" });

/** Someone already signed in never sees the form: they go straight to where they were headed. */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reason?: string; join?: string }> }) {
  const { reason, join } = await searchParams;
  if (isSupabaseConfigured()) {
    const [{ next }, supabase] = await Promise.all([searchParams, createSupabaseAuthServerClient()]);
    const user = await getSessionUser(supabase);
    if (user) redirect(typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/");
  }
  return <LoginForm startWithSignUp={join === "1"} notice={reason === "signed-out" ? "You were signed out from another device." : null} />;
}
