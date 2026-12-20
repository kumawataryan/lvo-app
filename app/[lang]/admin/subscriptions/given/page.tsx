import { CalendarClock, Gift, History } from "lucide-react";

import { KpiTile, PageHeader } from "@/components/admin/widgets";
import { listGrantedAccess, type GrantedAccess } from "@/lib/access/granted";
import { requireAdmin } from "@/lib/admin/access";
import { emailsFor } from "@/lib/admin/metrics";

import { GivenAccessScreen, type GivenRow } from "./given-screen";

export const metadata = { title: "Given free" };

const WEEK_MS = 7 * 86_400_000;

function one(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** The rows of the list, and the counts over it. */
function summarize(grants: GrantedAccess[], emails: Map<string, string | null>) {
  const now = Date.now();
  const rows: GivenRow[] = grants.map((grant) => ({
    userId: grant.userId,
    email: emails.get(grant.userId) ?? "No email",
    until: grant.until,
    note: grant.note,
    givenBy: grant.grantedBy ? emails.get(grant.grantedBy) ?? null : null,
    givenOn: grant.givenOn,
    active: new Date(grant.until).getTime() > now,
  }));
  const active = rows.filter((row) => row.active);
  const endingSoon = active.filter((row) => new Date(row.until).getTime() - now <= WEEK_MS).length;
  return { rows, active, endingSoon };
}

/** Full access given by hand: who has it, until when, and the form to give it. `?email=` fills the form (from Users). */
export default async function GivenAccessPage({ searchParams }: PageProps<"/[lang]/admin/subscriptions/given">) {
  await requireAdmin();
  const prefill = one((await searchParams).email).trim();

  const grants = await listGrantedAccess();
  const emails = await emailsFor([...grants.map((grant) => grant.userId), ...grants.flatMap((grant) => (grant.grantedBy ? [grant.grantedBy] : []))]);
  const { rows, active, endingSoon } = summarize(grants, emails);

  return (
    <>
      <PageHeader title="Given free" description="Full access you give by hand, without a payment: to a friend, a partner, or someone who had trouble paying. It works like a paid plan until the day it ends, then stops on its own." />
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiTile tone="ink" icon={Gift} label="Have access now" value={active.length} detail="Given by hand" />
        <KpiTile tone="plain" icon={CalendarClock} label="Ending in 7 days" value={endingSoon} detail="Give more time if you want them to stay" />
        <KpiTile tone="plain" icon={History} label="Ended" value={rows.length - active.length} detail="Kept here so you can give it again" />
      </div>
      <GivenAccessScreen rows={rows} prefillEmail={prefill} />
    </>
  );
}
