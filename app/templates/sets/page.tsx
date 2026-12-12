import { redirect } from "next/navigation";

import { isTemplateAdmin } from "@/lib/auth/permissions";
import { getActivePurchase } from "@/lib/payments/repository";
import { listAdminSets } from "@/lib/sets/server";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { SetsAdminScreen } from "./sets-admin-screen";

export const dynamic = "force-dynamic";
export const metadata = { title: "Manage sets" };

export default async function SetsAdminPage() {
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!isTemplateAdmin(user)) redirect("/");
  const [{ ready, sets }, purchase] = await Promise.all([listAdminSets(), getActivePurchase(supabase, user.id).catch(() => null)]);
  return <SetsAdminScreen initialSets={sets} notSetUp={!ready} subscribed={Boolean(purchase)} />;
}
