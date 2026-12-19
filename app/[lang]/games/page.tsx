import { localized } from "@/lib/content/server";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import type { Locale } from "@/i18n/config";
import { pageMeta } from "@/lib/seo";
import { GamesScreen } from "./games-screen";
import { listPublishedGames } from "@/lib/games/repository";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("games");
  return pageMeta({ title: t("metaTitle"), path: "/games", locale: (await getLocale()) as Locale });
}

export default async function GamesPage() {
  const games = await localized(listPublishedGames()).catch(() => []);
  return <GamesScreen games={games} />;
}
