import { pageMeta } from "@/lib/seo";
import { BrowseTabContent } from "@/components/craft-app";
import { getCategoryCovers } from "@/lib/templates/cached";

export const metadata = pageMeta({ title: "Categories", description: "Browse craft templates by category.", path: "/browse" });

export default async function BrowsePage() {
  // Each category card shows its first three crafts, piled like a saved collection.
  return <BrowseTabContent covers={await getCategoryCovers()} />;
}
