import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { ColoringGallery } from "@/components/coloring/gallery";
import type { Locale } from "@/i18n/config";
import { localized } from "@/lib/content/server";
import { pageMeta } from "@/lib/seo";
import { coloringAccess } from "@/lib/templates/coloring-access";
import { getCachedCategories } from "@/lib/templates/cached";
import { coloringTypes, listColoringCards, toColoringCard } from "@/lib/templates/coloring-sheets";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("coloring");
  return pageMeta({ title: t("metaTitle"), description: t("metaDescription"), path: "/color-online", locale: (await getLocale()) as Locale });
}

export default async function ColoringPage({ searchParams }: { searchParams: Promise<{ tag?: string | string[] }> }) {
  const [{ tag }, access, cards, categories] = await Promise.all([searchParams, coloringAccess(), localized(listColoringCards()), localized(getCachedCategories())]);
  const crafts = cards.map((card) => toColoringCard(card));
  return <ColoringGallery initialTag={typeof tag === "string" ? tag : null} subscribed={access.subscribed} mayColorPaid={access.paid} crafts={crafts} types={coloringTypes(categories, crafts)} />;
}
