import { redirect } from "next/navigation";

import { isTemplateAdmin } from "@/lib/auth/permissions";
import { SEARCH_ALERTS_ENABLED } from "@/lib/search/config";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";
import { InsightsTopBar } from "./top-bar";

export const dynamic = "force-dynamic";
export const metadata = { title: "Search insights" };

type Row = { term: string; searches: number; no_results: number; waiting: number };

export default async function SearchInsightsPage() {
  const authClient = await createSupabaseAuthServerClient();
  const { data: { user } } = await authClient.auth.getUser();
  if (!user) redirect("/login");
  if (!isTemplateAdmin(user)) redirect("/");

  const { data, error } = await createSupabaseServiceRoleClient().rpc("search_term_summary", { p_days: 30 });
  // PGRST202: the function doesn't exist yet.
  if (error && error.code !== "PGRST202") throw new Error(`Unable to load searches: ${error.message}`);
  const rows = (data ?? []) as Row[];

  return (
    <section className="fixed inset-0 flex flex-col bg-white text-black">
      <InsightsTopBar />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-5 pb-10 pt-2">
          <h1 className="text-2xl font-semibold tracking-tight">What people search</h1>
          <p className="mt-1 text-sm text-black/60">Last 30 days. “Not found” means the search had no results: good ideas for what to make next.{SEARCH_ALERTS_ENABLED ? " “Waiting” is how many devices will be notified." : ""}</p>
          {error ? <p className="mt-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Not set up yet. Apply the search_alerts migration, then reload.</p> : rows.length === 0 ? <p className="mt-6 rounded-xl bg-[#f2f2f2] px-4 py-6 text-center text-sm text-black/60">No searches yet.</p> : (
            <table className="mt-6 w-full text-left text-sm">
              <thead className="text-xs text-black/55"><tr><th className="py-2 font-medium">Search</th><th className="text-right font-medium">Searches</th><th className="text-right font-medium">Not found</th>{SEARCH_ALERTS_ENABLED ? <th className="text-right font-medium">Waiting</th> : null}</tr></thead>
              <tbody className="tabular-nums">
                {rows.map((row) => (
                  <tr key={row.term} className="border-t border-black/[0.06]">
                    <td className="max-w-0 w-full truncate py-3 pr-3 font-medium">{row.term}</td>
                    <td className="px-2 text-right">{row.searches}</td>
                    <td className={`whitespace-nowrap px-2 text-right ${row.no_results ? "text-red-600" : "text-black/55"}`}>{row.no_results}</td>
                    {SEARCH_ALERTS_ENABLED ? <td className="pl-2 text-right">{row.waiting}</td> : null}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}
