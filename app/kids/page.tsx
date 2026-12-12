import { loadFamily } from "./family";
import { KidsList } from "./kids-list";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kids" };

export default async function KidsPage() {
  const { kids } = await loadFamily();
  return <KidsList kids={kids} />;
}
