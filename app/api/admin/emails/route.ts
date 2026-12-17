import { requireAdminApi } from "@/lib/admin/api-auth";
import { isAudienceKey, loadAudiences, personFor } from "@/lib/admin/audiences";
import { cleanDraft, MAX_RECIPIENTS, recordCampaign, renderBroadcast, sendBroadcast } from "@/lib/admin/broadcast";

export const dynamic = "force-dynamic";
// Sending to a big group takes a while: a few emails at a time.
export const maxDuration = 300;

/**
 * Emails a customer group. Body: { audience, draft, mode }. mode "preview" returns the finished email, filled in for the
 * sample person given, without sending; "test" sends that copy only to the admin who pressed it; "send" sends to
 * the whole group. The group is worked out here, never taken from the browser.
 */
export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if ("error" in auth) return auth.error;

  const body = (await request.json().catch(() => null)) as { audience?: unknown; userIds?: unknown; draft?: unknown; mode?: unknown; sample?: unknown } | null;
  const checked = cleanDraft(body?.draft);
  if ("error" in checked) return Response.json({ error: checked.error }, { status: 400 });
  const sample = (body?.sample ?? {}) as { name?: unknown; date?: unknown };
  const sampleFor = (email: string) => ({ email, name: typeof sample.name === "string" ? sample.name : null, date: typeof sample.date === "string" ? sample.date : null });

  if (body?.mode === "preview") {
    // Only draws the email for the admin to look at, using the sample person the page already shows.
    const { subject, html } = renderBroadcast(checked.draft, sampleFor(auth.user.email ?? "you@example.com"));
    return Response.json({ subject, html });
  }

  if (body?.mode === "test") {
    const to = auth.user.email;
    if (!to) return Response.json({ error: "Your account has no email to send the test to." }, { status: 400 });
    const result = await sendBroadcast({ ...checked.draft, subject: `[Test] ${checked.draft.subject}` }, [{ userId: auth.user.id, ...sampleFor(to) }]);
    if (!result.sent) return Response.json({ error: "The test email didn't send. Check the Brevo settings." }, { status: 502 });
    return Response.json({ ok: true, test: true, to });
  }

  if (body?.mode !== "send") return Response.json({ error: "Unknown action." }, { status: 400 });

  // Specific people, picked by account. Their details are looked up here, not taken from the browser;
  // anyone who unsubscribed is left out.
  if (body.audience === "person") {
    const ids = [...new Set(Array.isArray(body.userIds) ? body.userIds.filter((value): value is string => typeof value === "string") : [])];
    if (!ids.length) return Response.json({ error: "Pick who to send it to." }, { status: 400 });
    if (ids.length > 200) return Response.json({ error: "Pick up to 200 people, or use a group." }, { status: 400 });
    const found = (await Promise.all(ids.map((id) => personFor(id)))).filter((person) => person !== null);
    const recipients = found.filter((person) => !person.unsubscribed);
    const skipped = found.length - recipients.length;
    if (!recipients.length) return Response.json({ error: skipped ? "Everyone picked has unsubscribed from Lovely emails." : "Those accounts no longer exist." }, { status: 409 });
    const result = await sendBroadcast(checked.draft, recipients);
    const audience = recipients.length === 1 ? (`person:${recipients[0].email}` as const) : (`person:${recipients.length} people` as const);
    await recordCampaign({ audience, subject: checked.draft.subject, sent_by: auth.user.id, sent_by_email: auth.user.email ?? null, recipients: recipients.length, ...result }, recipients.map((person) => person.userId));
    if (!result.sent) return Response.json({ error: "The email didn't send. Check the Brevo settings." }, { status: 502 });
    return Response.json({ ok: true, recipients: recipients.length, skipped, ...result });
  }

  if (!isAudienceKey(body?.audience)) return Response.json({ error: "Pick who to send it to." }, { status: 400 });
  const { groups } = await loadAudiences();
  const recipients = groups[body.audience];
  if (!recipients.length) return Response.json({ error: "No one is in this group right now." }, { status: 400 });
  if (recipients.length > MAX_RECIPIENTS) return Response.json({ error: `This group has ${recipients.length} people. Send to more than ${MAX_RECIPIENTS} through Brevo campaigns instead.` }, { status: 400 });

  const result = await sendBroadcast(checked.draft, recipients);
  await recordCampaign({ audience: body.audience, subject: checked.draft.subject, sent_by: auth.user.id, sent_by_email: auth.user.email ?? null, recipients: recipients.length, ...result }, recipients.map((person) => person.userId));
  return Response.json({ ok: true, recipients: recipients.length, ...result });
}
