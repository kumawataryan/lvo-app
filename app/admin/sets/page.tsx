import { requireAdmin } from "@/lib/admin/access";
import { listAdminSets } from "@/lib/sets/server";
import { SetsAdminScreen } from "./sets-admin-screen";

export const metadata = { title: "Sets" };

export default async function SetsAdminPage() {
  await requireAdmin();
  const { ready, sets } = await listAdminSets();
  return <SetsAdminScreen initialSets={sets} notSetUp={!ready} />;
}
