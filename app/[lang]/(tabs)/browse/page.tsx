import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { pageMeta } from "@/lib/seo";
import { BrowseTabContent } from "@/components/craft-app";
import { getCategoryCovers } from "@/lib/templates/cached";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return pageMeta({ title: t("browseTitle"), description: t("browseDescription"), path: "/browse", locale: await getLocale() });
}

export default async function BrowsePage() {
  // Each category card shows its first three crafts, piled like a saved collection.
  return <BrowseTabContent covers={await getCategoryCovers()} />;
}
