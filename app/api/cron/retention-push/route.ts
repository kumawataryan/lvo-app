import { sendRetentionPushes } from "@/lib/made/retention-push";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Runs daily at 12:30 UTC (6 pm in India, morning in the Americas; see vercel.json). Sends only a week before a
// holiday and on Fridays. Requires CRON_SECRET; add ?dryRun=1 to see every message without sending any.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not configured." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "Unauthorized." }, { status: 401 });
  try {
    return Response.json(await sendRetentionPushes({ dryRun: new URL(request.url).searchParams.get("dryRun") === "1" }));
  } catch (error) {
    console.error("Retention push job failed", error);
    return Response.json({ error: "Retention push job failed." }, { status: 500 });
  }
}
