import { OverviewView } from "@/components/admin/overview";
import { requireAdmin } from "@/lib/admin/access";
import { getOverview, parseRange } from "@/lib/admin/metrics";

export const metadata = { title: "Overview" };

export default async function AdminOverviewPage({ searchParams }: PageProps<"/[lang]/admin">) {
  await requireAdmin();
  const range = parseRange((await searchParams).range);
  return <OverviewView data={await getOverview(range)} range={range} />;
}
