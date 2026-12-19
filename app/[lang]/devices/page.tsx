import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { localHref } from "@/i18n/server";

import { getSessionUser } from "@/lib/auth/session";
import { createSupabaseAuthServerClient } from "@/lib/supabase/server";
import { DevicesScreen, type Device } from "./devices-screen";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("devices");
  return { title: t("metaTitle"), robots: { index: false } };
}

type DeviceRow = { id: string; user_agent: string | null; created_at: string; last_active_at: string; is_current: boolean; has_slot: boolean };

/** The devices an account is signed in on. A device over the 2-device limit lands here until a slot is freed. */
export default async function DevicesPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ next: requestedNext }, supabase] = await Promise.all([searchParams, createSupabaseAuthServerClient()]);
  const next = typeof requestedNext === "string" && requestedNext.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.startsWith("/devices") ? requestedNext : "/";
  if (!(await getSessionUser(supabase))) redirect(await localHref("/login?next=/devices"));

  const { data } = await supabase.rpc("device_sessions");
  const devices: Device[] = ((data ?? []) as DeviceRow[]).map((row) => ({
    id: row.id,
    userAgent: row.user_agent ?? "",
    lastActiveAt: row.last_active_at,
    current: row.is_current,
    hasSlot: row.has_slot,
  }));
  return <DevicesScreen devices={devices} next={next} />;
}
