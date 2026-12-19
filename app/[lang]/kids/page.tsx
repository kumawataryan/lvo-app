import { getTranslations } from "next-intl/server";

import { loadFamily } from "./family";
import { KidsList } from "./kids-list";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("kids");
  return { title: t("metaTitle") };
}

export default async function KidsPage() {
  const { kids } = await loadFamily();
  return <KidsList kids={kids} />;
}
