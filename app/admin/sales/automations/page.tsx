import Link from "next/link";
import { Clock3, MailCheck, Plus, Send } from "lucide-react";

import { EmptyState, KpiTile, Notice, PageHeader, Panel } from "@/components/admin/widgets";
import { requireAdmin } from "@/lib/admin/access";
import { FLOW_GROUPS, getAutomationStats } from "@/lib/admin/automations";
import { loadEmailSwitches } from "@/lib/email/automation-switches";
import { dueCounts, listAutomations, sentCounts, TRIGGERS } from "@/lib/email/custom-automations";

import { RunNowButton } from "./run-now-button";
import { AutomationToggle } from "./toggles";

export const metadata = { title: "Automatic emails" };

// Each built-in email, and which customer group to write to by hand for the same moment.
const FOLLOW_UP: Record<string, string> = {
  ending_7d: "ending_soon",
  ending_1d: "ending_soon",
  payment_failed: "payment_failed",
  winback_30d: "former",
  winback_60d: "former",
  trial_ending_7d: "trial_active",
  trial_ending_1d: "trial_active",
  trial_ended: "trial_ended",
  instagram_ending: "instagram",
};

const ROW = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-lg bg-white p-3 lg:grid-cols-[minmax(0,2fr)_80px_80px_80px_130px_110px]";
const HEAD = "hidden grid-cols-[minmax(0,2fr)_80px_80px_80px_130px_110px] gap-4 px-3 pb-2 text-xs font-semibold text-black/55 lg:grid";
const SMALL_BUTTON = "inline-flex h-9 items-center rounded-md bg-[#f2f2f2] px-3 text-[13px] font-semibold transition hover:bg-black/10";

function Numbers({ due, sent30, sentAll, on }: { due: number | null; sent30: number; sentAll: number; on: boolean }) {
  return (
    <>
      <span className={`hidden text-right text-sm tabular-nums lg:block ${on && due ? "font-semibold" : "text-black/45"}`}>{!on ? "Off" : due === null ? "—" : due}</span>
      <span className="hidden text-right text-sm tabular-nums text-black/55 lg:block">{sent30 >= 0 ? sent30 : "—"}</span>
      <span className="hidden text-right text-sm tabular-nums text-black/55 lg:block">{sentAll}</span>
    </>
  );
}

function trigger(key: string, days: number) {
  const found = TRIGGERS.find((item) => item.key === key);
  return found ? `${found.label}: ${days} ${found.days}` : key;
}

export default async function AutomationsPage() {
  await requireAdmin();
  const [stats, switches, automations] = await Promise.all([getAutomationStats(), loadEmailSwitches(), listAutomations()]);
  const [customDue, customSent] = await Promise.all([
    dueCounts((automations ?? []).filter((automation) => automation.enabled)),
    sentCounts((automations ?? []).map((automation) => automation.id)),
  ]);

  const builtIn = [...stats.entries()];
  const due = builtIn.reduce((sum, [key, row]) => sum + (switches.isOn(key) ? row.due ?? 0 : 0), 0) + [...customDue.values()].reduce((sum, count) => sum + count, 0);
  const sent30 = builtIn.reduce((sum, [, row]) => sum + Math.max(0, row.sent30), 0) + [...customSent.values()].reduce((sum, row) => sum + row.sent30, 0);
  const sentAll = builtIn.reduce((sum, [, row]) => sum + row.sentAll, 0) + [...customSent.values()].reduce((sum, row) => sum + row.sentAll, 0);

  return (
    <>
      <PageHeader
        title="Automatic emails"
        description="Lovely checks every day at 2:30 pm India time (9:00 UTC) and sends these to whoever matches. Nobody gets the same email twice."
        actions={<RunNowButton due={due} />}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiTile tone="ink" icon={Clock3} label="Due at the next run" value={due} detail={due ? "Send them now or wait for the daily run" : "Nothing waiting"} />
        <KpiTile tone="plain" icon={Send} label="Sent in 30 days" value={sent30} detail="Across every automatic email" />
        <KpiTile tone="plain" icon={MailCheck} label="Sent ever" value={sentAll} detail="Since the emails started" />
      </div>

      {!switches.ready || automations === null ? (
        <div className="mt-6"><Notice>The switches and your own automatic emails need migration 202612170003. Until it runs, every built-in email stays on and nothing here can be changed.</Notice></div>
      ) : null}

      <Panel
        title="Your automatic emails"
        description="Write an email once and choose when it goes out. New ones start switched off, so you can test first."
        action={<Link href="/admin/sales/automations/new" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-black px-3.5 text-sm font-semibold text-white transition active:scale-[0.98]"><Plus className="h-4 w-4" />New automatic email</Link>}
        className="mt-6"
      >
        {automations?.length ? (
          <>
            <div className={HEAD}><span>Email</span><span className="text-right">Due now</span><span className="text-right">30 days</span><span className="text-right">Ever</span><span /><span /></div>
            <ul className="space-y-2">
              {automations.map((automation) => {
                const counts = customSent.get(automation.id) ?? { sent30: 0, sentAll: 0 };
                return (
                  <li key={automation.id} className={ROW}>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{automation.name}</span>
                      <span className="block text-[13px] text-black/55">{trigger(automation.trigger, automation.days)}</span>
                    </span>
                    <Numbers due={customDue.get(automation.id) ?? 0} sent30={counts.sent30} sentAll={counts.sentAll} on={automation.enabled} />
                    <span className="flex justify-end"><Link href={`/admin/sales/automations/${automation.id}`} className={SMALL_BUTTON}>Edit</Link></span>
                    <AutomationToggle automationId={automation.id} enabled={automation.enabled} name={automation.name} />
                  </li>
                );
              })}
            </ul>
          </>
        ) : <EmptyState onPanel>No automatic emails of your own yet. Try one for customers whose plan renews in 7 days.</EmptyState>}
      </Panel>

      <div className="mt-4 space-y-4">
        {FLOW_GROUPS.map((group) => (
          <Panel key={group.title} title={`Built in: ${group.title.toLowerCase()}`}>
            <div className={HEAD}><span>Email</span><span className="text-right">Due now</span><span className="text-right">30 days</span><span className="text-right">Ever</span><span /><span /></div>
            <ul className="space-y-2">
              {group.flows.map((flow) => {
                const row = stats.get(flow.key)!;
                const followUp = FOLLOW_UP[flow.key];
                const on = switches.isOn(flow.key);
                return (
                  <li key={flow.key} className={ROW}>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">{flow.title}</span>
                      <span className="block text-[13px] text-black/55">{flow.when}</span>
                    </span>
                    <Numbers due={row.due} sent30={row.sent30} sentAll={row.sentAll} on={on} />
                    <span className="flex justify-end">{followUp ? <Link href={`/admin/sales/email?to=${followUp}`} className={SMALL_BUTTON}>Email group</Link> : null}</span>
                    {switches.ready ? <AutomationToggle builtInKey={flow.key} enabled={on} name={flow.title} /> : <span />}
                  </li>
                );
              })}
            </ul>
          </Panel>
        ))}
      </div>
    </>
  );
}
