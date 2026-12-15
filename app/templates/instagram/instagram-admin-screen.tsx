"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, LoaderCircle, Search } from "lucide-react";

import { TemplateTopBar, tabRoute } from "@/components/craft-app";
import { InstagramGlyph } from "@/components/instagram-glyph";
import { AdminNotifications } from "./admin-notifications";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { ACCESS_PERIOD_DAYS, INSTAGRAM_HANDLE, REJECT_REASONS, type RejectReason } from "@/lib/instagram/config";

export type AdminInstagramItem = {
  userId: string;
  username: string;
  code: string;
  email: string | null;
  requestedAt: string | null;
  accessUntil: string | null;
  /** Days until access ends (negative once it has ended); null if never approved. */
  daysLeft: number | null;
  tab: "requests" | "renewals" | "active";
};

type Tab = AdminInstagramItem["tab"];
const TABS: Array<{ id: Tab; label: string; help: string }> = [
  { id: "requests", label: "Requests", help: "Check each person's DM for their code and the subscriber badge, then approve." },
  { id: "renewals", label: "Renewals", help: "Access ending within a few days or recently ended. Tick everyone still in your Instagram subscriber list and extend." },
  { id: "active", label: "Active", help: "Everyone with access for more than a few days. Revoke if someone cancels on Instagram." },
];

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

function accessLabel(item: AdminInstagramItem) {
  if (item.daysLeft === null || !item.accessUntil) return "New subscriber";
  const date = dateFormat.format(new Date(item.accessUntil));
  if (item.daysLeft <= 0) return `Ended ${date}`;
  return `${item.daysLeft === 1 ? "1 day" : `${item.daysLeft} days`} left · until ${date}`;
}

export function InstagramAdminScreen({ items, notSetUp, subscribed }: { items: AdminInstagramItem[]; notSetUp: boolean; subscribed: boolean }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(() => (items.some((item) => item.tab === "requests") || !items.some((item) => item.tab === "renewals") ? "requests" : "renewals"));
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [rejecting, setRejecting] = useState<AdminInstagramItem | null>(null);

  const needle = query.trim().toLowerCase().replace(/^@/, "");
  const inTab = items.filter((item) => item.tab === tab);
  const visible = needle ? inTab.filter((item) => `${item.username} ${item.email ?? ""} ${item.code}`.toLowerCase().includes(needle)) : inTab;
  const selectedInTab = visible.filter((item) => selected.has(item.userId));
  const counts = Object.fromEntries(TABS.map(({ id }) => [id, items.filter((item) => item.tab === id).length])) as Record<Tab, number>;

  const toggle = (userId: string) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(userId)) next.delete(userId);
    else next.add(userId);
    return next;
  });

  const switchTab = (next: Tab) => {
    setTab(next);
    setSelected(new Set());
    setError("");
  };

  const approve = async (userIds: string[]) => {
    if (!userIds.length) return;
    setBusy(true);
    setError("");
    const response = await fetch("/api/instagram-access/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "approve", userIds }) });
    setBusy(false);
    if (!response.ok) {
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      setError(result.error || "Could not approve. Please try again.");
      return;
    }
    setSelected(new Set());
    router.refresh();
  };

  const reject = async (reason: RejectReason) => {
    if (!rejecting) return;
    setBusy(true);
    setError("");
    const response = await fetch("/api/instagram-access/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "reject", userId: rejecting.userId, reason }) });
    setBusy(false);
    if (!response.ok) {
      const result = (await response.json().catch(() => ({}))) as { error?: string };
      setError(result.error || "Could not update. Please try again.");
      return;
    }
    setRejecting(null);
    router.refresh();
  };

  const help = TABS.find((item) => item.id === tab)?.help;
  const bulkLabel = tab === "requests" ? "Approve" : `Extend +${ACCESS_PERIOD_DAYS} days`;

  return (
    <section className="fixed inset-0 flex flex-col bg-white text-black">
      <TemplateTopBar subscribed={subscribed} activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} onTabChange={(next) => router.push(tabRoute(next))} alwaysShowNav hideDesktopActions />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
        <div className="mx-auto flex w-full max-w-3xl flex-col px-5 pb-[calc(96px+env(safe-area-inset-bottom))] pt-2">
          <p className="text-2xl font-semibold tracking-tight">Instagram subscribers</p>
          <p className="mt-1 text-sm text-black/60">People who subscribe to @{INSTAGRAM_HANDLE} on Instagram. Each approval gives {ACCESS_PERIOD_DAYS} days of access.</p>
          <AdminNotifications />

          {notSetUp ? (
            <p className="mt-6 flex gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              Instagram subscriptions aren&apos;t set up in the database yet. Apply the instagram_subscriptions migration, then reload this page.
            </p>
          ) : (
            <>
              <div role="tablist" className="mt-5 grid grid-cols-3 gap-1 rounded-xl bg-[#f2f2f2] p-1">
                {TABS.map((item) => (
                  <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => switchTab(item.id)} className={`flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition ${tab === item.id ? "bg-white text-black shadow-sm" : "text-black/60"}`}>
                    {item.label}
                    {counts[item.id] ? <span className={`flex h-5 min-w-5 items-center justify-center rounded-md px-1.5 text-[10px] tabular-nums ${tab === item.id ? "bg-brand text-white" : "bg-black/10 text-black/60"}`}>{counts[item.id]}</span> : null}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-xs leading-5 text-black/55">{help}</p>

              {inTab.length > 5 ? (
                <label className="mt-4 flex h-12 items-center gap-2 rounded-xl bg-[#f2f2f2] px-4 ring-black/10 focus-within:ring-2">
                  <Search aria-hidden="true" className="h-4 w-4 text-black/55" />
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search username, email or code" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" />
                </label>
              ) : null}

              {tab !== "active" && visible.length > 1 ? (
                <button type="button" onClick={() => setSelected(selectedInTab.length === visible.length ? new Set() : new Set(visible.map((item) => item.userId)))} className="mt-4 self-start text-sm font-medium text-black/55 underline underline-offset-2">
                  {selectedInTab.length === visible.length ? "Clear selection" : "Select all"}
                </button>
              ) : null}

              {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

              <ul className="mt-3 space-y-2">
                {visible.length === 0 ? (
                  <li className="rounded-xl bg-[#f2f2f2] px-4 py-6 text-center text-sm text-black/60">
                    {needle ? "Nobody matches your search." : tab === "requests" ? "No requests waiting." : tab === "renewals" ? "Nobody is due for renewal." : "No active subscribers yet."}
                  </li>
                ) : null}
                {visible.map((item) => {
                  const isSelected = selected.has(item.userId);
                  return (
                    <li key={item.userId} className={`flex items-start gap-3 rounded-xl p-3 transition ${isSelected ? "bg-brand/10 ring-2 ring-brand" : "bg-[#f2f2f2]"}`}>
                      {tab !== "active" ? (
                        <button type="button" role="checkbox" aria-checked={isSelected} aria-label={`Select @${item.username}`} onClick={() => toggle(item.userId)} className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition ${isSelected ? "border-brand bg-brand text-white" : "border-black/20 bg-white"}`}>
                          {isSelected ? <Check className="h-4 w-4" strokeWidth={3} /> : null}
                        </button>
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <a href={`https://www.instagram.com/${item.username}/`} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 text-sm font-semibold underline-offset-2 hover:underline">
                          <InstagramGlyph className="h-4 w-4 shrink-0" /><span className="truncate">@{item.username}</span>
                        </a>
                        <p className="mt-1 truncate text-xs text-black/60">{item.email ?? "No email"}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-black/55">
                          {tab === "requests" ? <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-black">{item.code}</span> : null}
                          <span className={item.daysLeft !== null && item.daysLeft <= 0 ? "text-red-600" : ""}>{accessLabel(item)}</span>
                          {tab === "requests" && item.requestedAt ? <span>· asked {dateTimeFormat.format(new Date(item.requestedAt))}</span> : null}
                          {tab === "requests" && item.daysLeft !== null ? <span className="rounded-md bg-blue-100 px-1.5 py-0.5 font-semibold text-blue-700">Renewal</span> : null}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                        {tab !== "active" ? (
                          <button type="button" disabled={busy} onClick={() => void approve([item.userId])} className="h-9 rounded-lg bg-black px-3 text-xs font-semibold text-white transition active:scale-95 disabled:opacity-40">
                            {tab === "requests" ? "Approve" : "Extend"}
                          </button>
                        ) : null}
                        <button type="button" disabled={busy} onClick={() => { setError(""); setRejecting(item); }} className="h-9 rounded-lg bg-white px-3 text-xs font-semibold text-red-600 transition active:scale-95 disabled:opacity-40">
                          {tab === "requests" ? "Reject" : "Revoke"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>

      {selectedInTab.length ? (
        <div className="absolute inset-x-0 bottom-0 border-t border-black/[0.06] bg-white/95 px-5 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3 backdrop-blur">
          <button type="button" disabled={busy} onClick={() => void approve(selectedInTab.map((item) => item.userId))} className="mx-auto flex h-12 w-full max-w-3xl items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-white transition active:scale-[0.99] disabled:opacity-60">
            {busy ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <Check className="h-4 w-4" />}{bulkLabel} ({selectedInTab.length})
          </button>
        </div>
      ) : null}

      <Drawer open={Boolean(rejecting)} onOpenChange={(open) => { if (!open && !busy) setRejecting(null); }}>
        <DrawerContent>
          <div aria-hidden="true" className="mx-auto mb-5 h-1.5 w-10 rounded-full bg-black/15 md:hidden" />
          <DrawerTitle className="text-xl font-semibold tracking-tight">{rejecting?.daysLeft !== null && (rejecting?.daysLeft ?? 0) > 0 ? "Revoke" : "Reject"} @{rejecting?.username}?</DrawerTitle>
          <DrawerDescription className="mt-2 text-sm leading-6 text-black/60">
            {rejecting?.daysLeft !== null && (rejecting?.daysLeft ?? 0) > 0 ? "Their access ends right away. " : ""}We&apos;ll email them the reason you pick, with a link to try again.
          </DrawerDescription>
          {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
          <div className="mt-5 space-y-2">
            {(Object.keys(REJECT_REASONS) as RejectReason[]).map((reason) => (
              <button key={reason} type="button" disabled={busy} onClick={() => void reject(reason)} className="flex w-full items-center justify-between gap-3 rounded-xl bg-[#f2f2f2] px-4 py-3 text-left text-sm transition active:scale-[0.99] disabled:opacity-50">
                {REJECT_REASONS[reason]}
                {busy ? <LoaderCircle className="h-4 w-4 shrink-0 animate-spin" /> : null}
              </button>
            ))}
          </div>
          <button type="button" disabled={busy} onClick={() => setRejecting(null)} className="mt-3 h-12 w-full rounded-xl bg-white text-sm font-semibold text-black/60 disabled:opacity-50">Cancel</button>
        </DrawerContent>
      </Drawer>
    </section>
  );
}
