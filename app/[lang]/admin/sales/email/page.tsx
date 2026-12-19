import { EmptyState, Notice, PageHeader, Panel, shortDate } from "@/components/admin/widgets";
import { requireAdmin } from "@/lib/admin/access";
import { AUDIENCES, loadAudiences, personFor } from "@/lib/admin/audiences";
import { listCampaigns, MAX_RECIPIENTS } from "@/lib/admin/broadcast";
import { usersWithPush } from "@/lib/push/send";

import { EmailComposer, type AudienceOption } from "./email-composer";

export const metadata = { title: "Email customers" };

export default async function EmailCustomersPage({ searchParams }: PageProps<"/[lang]/admin/sales/email">) {
  await requireAdmin();
  const params = await searchParams;
  const requested = Array.isArray(params.to) ? params.to[0] : params.to;
  // From a user's row on the Users page: that person is picked already.
  const userId = Array.isArray(params.user) ? params.user[0] : params.user;
  const [{ groups, unsubscribed }, history, pushUsers, initialPerson] = await Promise.all([loadAudiences(), listCampaigns(), usersWithPush(), userId ? personFor(userId) : null]);

  const options: AudienceOption[] = AUDIENCES.map((audience) => {
    const people = groups[audience.key];
    return {
      key: audience.key,
      label: audience.label,
      detail: audience.detail,
      count: people.length,
      withPush: people.filter((person) => pushUsers.has(person.userId)).length,
      // A few names to show who's in the group, and one person to fill the preview in for.
      sample: people.slice(0, 3).map((person) => person.email),
      previewAs: people[0] ? { name: people[0].name, date: people[0].date } : null,
    };
  });
  const labels = new Map<string, string>(AUDIENCES.map((audience) => [audience.key, audience.label]));
  const initial = options.find((option) => option.key === requested)?.key ?? "renewing_soon";

  return (
    <>
      <PageHeader title="Email customers" description="Pick a group, write once, and everyone in it gets their own copy, with their name and dates filled in." />
      <EmailComposer options={options} initial={initial} initialPerson={initialPerson} unsubscribed={unsubscribed} maxRecipients={MAX_RECIPIENTS} />

      <Panel title="Sent from here" description="The last 20 sends" className="mt-6">
        {history === null ? (
          <Notice>The send history isn&apos;t set up yet. Emails still send; run the 202612170002 migration to keep a record of them.</Notice>
        ) : history.length ? (
          <ul className="space-y-2">
            {history.map((row) => (
              <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-lg bg-white p-3 md:grid-cols-[minmax(0,2fr)_1fr_1fr_auto]">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{row.subject}</span>
                  <span className="block truncate text-[13px] text-black/55">{row.audience.startsWith("person:") ? `To ${row.audience.slice(7)}` : labels.get(row.audience) ?? row.audience}{row.sent_by_email ? `, by ${row.sent_by_email}` : ""}</span>
                </span>
                <span className="hidden text-sm text-black/55 md:block">{shortDate.format(new Date(row.created_at))}</span>
                <span className="hidden text-sm md:block">{row.failed ? <span className="text-red-600">{row.failed} failed</span> : <span className="text-black/45">No failures</span>}</span>
                <span className="text-right text-sm font-semibold tabular-nums">{row.sent} sent{row.pushed ? <span className="block text-xs font-normal text-black/55">{row.pushed} pushed</span> : null}</span>
              </li>
            ))}
          </ul>
        ) : <EmptyState onPanel>Nothing sent from the dashboard yet.</EmptyState>}
      </Panel>
    </>
  );
}
