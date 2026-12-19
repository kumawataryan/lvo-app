import { localized } from "@/lib/content/server";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { getPublishedGameBySlug, loadGameHtml } from "@/lib/games/repository";
import { BackButton } from "@/components/back-button";

export const dynamic = "force-dynamic";

export default async function GamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const game = await localized(getPublishedGameBySlug(id)).catch(() => null);
  if (!game) notFound();
  const html = await loadGameHtml(game).catch(() => null);
  if (html === null) notFound();
  const t = await getTranslations("games");

  return (
    <main className="fixed inset-0 h-dvh overflow-hidden bg-white text-black">
      <iframe srcDoc={html} sandbox="allow-scripts allow-forms allow-popups" title={game.title} className="h-full w-full border-0" />
      <BackButton label={t("backToGames")} href="/games" tone="overlay" className="absolute left-3 top-[calc(12px+env(safe-area-inset-top))] z-20 min-[900px]:left-4" />
    </main>
  );
}
