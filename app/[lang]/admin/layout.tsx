import { cookies } from "next/headers";

import { AdminShell } from "@/components/admin/shell";
import { getAdminViewer } from "@/lib/admin/access";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Admin", template: "%s · Admin" } };

export default async function AdminLayout({ children }: LayoutProps<"/[lang]/admin">) {
  const { user, isAdmin } = await getAdminViewer();
  // The sidebar remembers being collapsed (desktop) in this cookie, so it doesn't jump open on each page load.
  const sidebarOpen = (await cookies()).get("sidebar_state")?.value !== "false";
  const { count: instagramPending } = isAdmin
    ? await createSupabaseServiceRoleClient().from("instagram_subscriptions").select("user_id", { count: "exact", head: true }).eq("status", "pending")
    : { count: 0 };

  return <AdminShell isAdmin={isAdmin} userId={user.id} email={user.email ?? ""} instagramPending={instagramPending ?? 0} sidebarOpen={sidebarOpen}>{children}</AdminShell>;
}
