import { localized } from "@/lib/content/server";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import type { Locale } from "@/i18n/config";
import { pageMeta } from "@/lib/seo";
import { CraftClassesScreen } from "./craft-classes-screen";
import { listPublishedCraftClasses } from "@/lib/craft-classes/repository";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("classes");
  return pageMeta({ title: t("metaTitle"), path: "/craft-classes", locale: (await getLocale()) as Locale });
}

export default async function CraftClassesPage() {
  const classes = await localized(listPublishedCraftClasses()).catch(() => []);
  return <CraftClassesScreen classes={classes} />;
}
