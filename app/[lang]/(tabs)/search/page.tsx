import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { pageMeta } from "@/lib/seo";
import { SearchTabContent } from "@/components/craft-app";

// Rendered per request: the results follow ?q=.
export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages");
  return pageMeta({ title: t("searchTitle"), description: t("searchDescription"), path: "/search", locale: await getLocale() });
}

export default function SearchPage() {
  return <SearchTabContent />;
}
