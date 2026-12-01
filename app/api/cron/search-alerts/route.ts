import { sendSearchAlerts } from "@/lib/search/alerts";
import { SEARCH_ALERTS_ENABLED } from "@/lib/search/config";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Runs daily (see vercel.json). Requires CRON_SECRET; add ?dryRun=1 to preview the messages without sending.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Unauthorized." }, { status: 401 });
  if (!SEARCH_ALERTS_ENABLED) return Response.json({ disabled: true });
  try {
    return Response.json(await sendSearchAlerts({ dryRun: new URL(request.url).searchParams.get("dryRun") === "1" }));
  } catch (error) {
    console.error("Search alert job failed", error);
    return Response.json({ error: "Search alert job failed." }, { status: 500 });
  }
}
