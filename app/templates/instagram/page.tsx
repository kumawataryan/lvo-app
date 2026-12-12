import { redirect } from "next/navigation";

import { isTemplateAdmin } from "@/lib/auth/permissions";
import { listInstagramSubscriptionsForAdmin, RENEWAL_WINDOW_DAYS } from "@/lib/instagram/server";
import { hasActiveSubscription } from "@/lib/payments/repository";
import { isMissingTable } from "@/lib/templates/redirect-admin";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { InstagramAdminScreen, type AdminInstagramItem } from "./instagram-admin-screen";

export const dynamic = "force-dynamic";
export const metadata = { title: "Instagram subscribers" };

const DAY_MS = 24 * 60 * 60 * 1000;

function sortIntoTabs(rows: Awaited<ReturnType<typeof listInstagramSubscriptionsForAdmin>>["rows"]) {
  const now = Date.now();
  return rows.map((row): AdminInstagramItem => {
    const endsAt = row.access_until ? new Date(row.access_until).getTime() : null;
    const daysLeft = endsAt === null ? null : Math.ceil((endsAt - now) / DAY_MS);
    const tab = row.status === "pending" ? "requests" : daysLeft !== null && daysLeft > RENEWAL_WINDOW_DAYS ? "active" : "renewals";
    return {
      userId: row.user_id,
      username: row.ig_username,
      code: row.code,
      email: row.email,
      requestedAt: row.requested_at,
      accessUntil: row.access_until,
      daysLeft,
      tab,
    };
  });
}

export default async function InstagramAdminPage() {
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!isTemplateAdmin(user)) redirect("/");

  const [{ rows, error }, subscribed] = await Promise.all([
    listInstagramSubscriptionsForAdmin(),
    hasActiveSubscription(supabase, user.id).catch(() => false),
  ]);
  const notSetUp = isMissingTable(error);
  if (error && !notSetUp) throw new Error(`Unable to load Instagram subscribers: ${error.message}`);

  return <InstagramAdminScreen items={sortIntoTabs(rows)} notSetUp={notSetUp} subscribed={subscribed} />;
}
