import type { ComponentType, ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, TrendingDown, TrendingUp } from "lucide-react";

import { Sparkline } from "@/components/admin/charts";
import { AccountAvatar } from "@/components/admin/account-avatar";

type IconType = ComponentType<{ className?: string; strokeWidth?: number }>;

// The app's own surfaces: flat #f2f2f2 blocks on a white page, rounded, no outlines or shadows.
export const CARD = "rounded-xl bg-[#f2f2f2]";
const PRESS = "transition active:scale-[0.98]";
const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-black/20";

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description ? <p className="mt-1 max-w-[70ch] text-sm text-black/60">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** A grey block that holds one section. */
export function Panel({ title, description, action, children, className = "" }: { title?: ReactNode; description?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 p-4 ${CARD} ${className}`}>
      {title ? (
        <header className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight">{title}</h2>
            {description ? <p className="mt-0.5 text-xs text-black/55">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

/** A small "View all" style link in a panel's corner. */
export function PanelLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={`inline-flex h-8 items-center gap-0.5 rounded-md bg-white px-2.5 text-xs font-semibold text-black/70 hover:text-black ${FOCUS}`}>
      {children}<ChevronRight className="h-3.5 w-3.5" />
    </Link>
  );
}

/** Percent change from the previous period, or null when there's nothing to compare against. */
export function change(current: number, previous: number) {
  if (!previous) return null;
  return ((current - previous) / previous) * 100;
}

export function Delta({ value, onDark = false }: { value: number | null | undefined; onDark?: boolean }) {
  if (value === null || value === undefined) return null;
  const up = value >= 0;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${onDark ? "bg-white/15 text-white" : up ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>
      {up ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {up ? "+" : ""}{value.toFixed(0)}%
    </span>
  );
}

const TONES = {
  plain: { box: "bg-[#f2f2f2] text-black", soft: "text-black/55", line: "#992bf1", chip: "bg-white" },
  // One black tile per row at most, for the figure that matters most.
  ink: { box: "bg-black text-white", soft: "text-white/60", line: "#c79bf7", chip: "bg-white/15" },
} as const;
export type Tone = keyof typeof TONES;

export function KpiTile({ tone, label, value, icon: Icon, delta, detail, href, trend }: { tone: Tone; label: string; value: ReactNode; icon: IconType; delta?: number | null; detail?: ReactNode; href?: string; trend?: number[] }) {
  const colors = TONES[tone];
  const body = (
    <div className={`relative flex h-full min-h-[140px] flex-col overflow-hidden rounded-xl p-4 ${colors.box} ${href ? PRESS : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2.5 text-sm font-semibold">
          <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${colors.chip}`}><Icon className="h-4 w-4" /></span>
          {label}
        </span>
        {href ? <ChevronRight className={`h-4 w-4 ${tone === "ink" ? "text-white/50" : "text-black/30"}`} /> : null}
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="text-3xl font-semibold leading-none tracking-tight tabular-nums">{value}</div>
          {detail ? <div className={`mt-2 text-xs ${colors.soft}`}>{detail}</div> : null}
        </div>
        <Delta value={delta} onDark={tone === "ink"} />
      </div>
      {trend && trend.some(Boolean) ? <div className="pointer-events-none -mx-4 -mb-4 mt-auto pt-2"><Sparkline values={trend} color={colors.line} /></div> : null}
    </div>
  );
  return href ? <Link href={href} aria-label={`${label}: open`} className={`block rounded-xl ${FOCUS}`}>{body}</Link> : body;
}

/** One piece of work waiting for the team, as a row that goes straight to it, like the profile's menu rows. */
export function TaskCard({ href, icon: Icon, count, title, detail, urgent = false }: { href: string; icon: IconType; count: number; title: string; detail: string; urgent?: boolean }) {
  const hot = urgent && count > 0;
  return (
    <Link href={href} className={`flex items-center gap-3 rounded-xl p-4 ${PRESS} ${FOCUS} ${hot ? "bg-black text-white" : "bg-[#f2f2f2]"}`}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${hot ? "bg-brand text-white" : "bg-white"}`}><Icon className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold"><span className="tabular-nums">{count}</span> {title}</span>
        <span className={`mt-1 block truncate text-xs ${hot ? "text-white/60" : "text-black/55"}`}>{detail}</span>
      </span>
      <ChevronRight className={`h-4 w-4 shrink-0 ${hot ? "text-white/50" : "text-black/30"}`} />
    </Link>
  );
}

/** Grey on the page; pass onPanel inside a grey panel so it shows up white. */
export function EmptyState({ children, action, onPanel = false }: { children: ReactNode; action?: ReactNode; onPanel?: boolean }) {
  return (
    <div className={`flex flex-col items-center gap-3 rounded-xl px-5 py-10 text-center text-sm text-black/55 ${onPanel ? "bg-white" : "bg-[#f2f2f2]"}`}>
      {children}
      {action}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">{children}</p>;
}

/** The person's own Lovely avatar, drawn from their account id. */
export function Avatar({ userId, size = 36 }: { userId: string; size?: number }) {
  return <AccountAvatar userId={userId} size={size} />;
}

const moneyFormats = new Map<string, Intl.NumberFormat>();

/** Amounts are stored in the smallest unit (paise, cents). */
export function formatMoney(amount: number, currency: string) {
  let format = moneyFormats.get(currency);
  if (!format) {
    format = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 });
    moneyFormats.set(currency, format);
  }
  return format.format(amount / 100);
}

function moneyEntries(money: Record<string, number>) {
  return Object.entries(money).filter(([, amount]) => amount).sort(([a], [b]) => (a === "INR" ? -1 : b === "INR" ? 1 : a.localeCompare(b)));
}

/** The same as MoneyList, as plain text for small print: "₹45,210 + $130". */
export function moneyText(money: Record<string, number>, empty = "—") {
  const entries = moneyEntries(money);
  return entries.length ? entries.map(([currency, amount]) => formatMoney(amount, currency)).join(" + ") : empty;
}

/** "₹12,450 $310": each currency on its own, rupees first and largest. */
export function MoneyList({ money, empty = "—" }: { money: Record<string, number>; empty?: string }) {
  const entries = moneyEntries(money);
  if (!entries.length) return <>{empty}</>;
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      {entries.map(([currency, amount], index) => (
        <span key={currency} className={index ? "text-[0.55em] opacity-60" : undefined}>{formatMoney(amount, currency)}</span>
      ))}
    </span>
  );
}

// The same small uppercase tags the app uses for plan status on the profile.
const STATE_STYLES: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-700",
  cancelling: "bg-amber-100 text-amber-700",
  ended: "bg-black/10 text-black/60",
  unpaid: "bg-red-100 text-red-700",
  published: "bg-emerald-100 text-emerald-700",
  draft: "bg-amber-100 text-amber-700",
  archived: "bg-red-100 text-red-700",
  admin: "bg-brand text-white",
  template_editor: "bg-black text-white",
};
const STATE_LABELS: Record<string, string> = { active: "Active", cancelling: "Cancelling", ended: "Ended", unpaid: "Not paid", published: "Published", draft: "Draft", archived: "Archived", admin: "Admin", template_editor: "Editor" };

export function StateBadge({ state }: { state: string }) {
  return <span className={`inline-flex shrink-0 rounded-md px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${STATE_STYLES[state] ?? STATE_STYLES.ended}`}>{STATE_LABELS[state] ?? state}</span>;
}

export const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
