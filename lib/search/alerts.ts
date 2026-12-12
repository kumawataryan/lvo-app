import "server-only";

import { sendNotification, WebPushError } from "web-push";

import { SEARCH_ALERTS_ENABLED } from "@/lib/search/config";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

type Match = { id: string; title: string; slug: string; term: string };
type Device = { subscription_id: string; endpoint: string; p256dh: string; auth: string; matches: Match[] };

const BATCH = 200;
const MAX_BATCHES = 10;
const RETENTION_DAYS = 180;

export function alertMessage(matches: Match[]) {
  const [first] = matches;
  if (matches.length === 1) return { title: `New: ${first.title}`, body: `You searched for “${first.term}” before. It's here now!`, url: `/t/${first.slug}` };
  const sameTerm = matches.every((match) => match.term === first.term);
  return {
    title: `${matches.length} new templates for you`,
    body: sameTerm ? `You searched for “${first.term}” before. Take a look!` : `${first.title} and more match your past searches.`,
    url: sameTerm ? `/search?q=${encodeURIComponent(first.term)}` : `/t/${first.slug}`,
  };
}

/** Sends each opted-in device one push covering every new template that matches its past searches. */
export async function sendSearchAlerts({ dryRun = false } = {}) {
  if (!SEARCH_ALERTS_ENABLED) return { sent: 0, expired: 0, failed: 0, preview: [] as string[] };
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) throw new Error("VAPID keys are not configured.");
  const vapidDetails = { subject: process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://") ? process.env.NEXT_PUBLIC_SITE_URL : "https://www.lovely.diy", publicKey, privateKey };

  const supabase = createSupabaseServiceRoleClient();
  const result = { sent: 0, expired: 0, failed: 0, preview: [] as string[] };
  // Failed sends are released only at the end, so they retry tomorrow instead of looping now.
  const release: Device[] = [];

  const deliver = async (device: Device) => {
    // Claimed before sending: overlapping runs can't notify twice.
    const { error: claimError } = await supabase.from("push_deliveries").insert(device.matches.map((match) => ({ subscription_id: device.subscription_id, template_id: match.id })));
    if (claimError) {
      result.failed += 1;
      return;
    }
    try {
      await sendNotification({ endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } }, JSON.stringify(alertMessage(device.matches)), { vapidDetails, TTL: 86_400, timeout: 8_000 });
      result.sent += 1;
    } catch (error) {
      const status = error instanceof WebPushError ? error.statusCode : 0;
      if (status === 404 || status === 410) {
        // The browser dropped this subscription (uninstalled, or notifications blocked).
        await supabase.from("push_subscriptions").delete().eq("id", device.subscription_id);
        result.expired += 1;
      } else {
        release.push(device);
        result.failed += 1;
      }
    }
  };

  try {
    for (let batch = 0; batch < MAX_BATCHES; batch += 1) {
      const { data, error } = await supabase.rpc("pending_search_alerts", { p_limit: BATCH });
      if (error) throw new Error(`Unable to load search alerts: ${error.message}`);
      const devices = (data ?? []) as Device[];
      if (dryRun) {
        result.preview = devices.map(({ matches }) => { const message = alertMessage(matches); return `${message.title} | ${message.body}`; });
        return result;
      }
      for (let index = 0; index < devices.length; index += 20) await Promise.all(devices.slice(index, index + 20).map(deliver));
      if (devices.length < BATCH) break;
    }
  } finally {
    for (const device of release) {
      await supabase.from("push_deliveries").delete().eq("subscription_id", device.subscription_id).in("template_id", device.matches.map((match) => match.id));
    }
  }

  await deleteOldSearches();
  return result;
}

/** Deletes search counts and saved terms after 180 days. Runs daily whether or not alerts are on. */
export async function deleteOldSearches() {
  const supabase = createSupabaseServiceRoleClient();
  const cutoff = new Date(Date.now() - RETENTION_DAYS * 86_400_000).toISOString();
  await Promise.all([
    supabase.from("search_terms").delete().lt("day", cutoff.slice(0, 10)),
    supabase.from("search_alerts").delete().lt("last_searched_at", cutoff),
  ]);
}
