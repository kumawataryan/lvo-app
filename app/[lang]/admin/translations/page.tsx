import { requireAdmin } from "@/lib/admin/access";
import { TranslationsScreen } from "./translations-screen";

export const metadata = { title: "Translations" };

export default async function TranslationsPage() {
  await requireAdmin();
  return <TranslationsScreen />;
}
