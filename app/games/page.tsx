import { pageMeta } from "@/lib/seo";
import { GamesScreen } from "./games-screen";
import { listPublishedGames } from "@/lib/games/repository";

export const dynamic = "force-dynamic";
export const metadata = pageMeta({ title: "Games", path: "/games" });

export default async function GamesPage() {
  const games = await listPublishedGames().catch(() => []);
  return <GamesScreen games={games} />;
}
