import { pageMeta } from "@/lib/seo";
import { SearchTabContent } from "@/components/craft-app";

// Rendered per request: the results follow ?q=.
export const dynamic = "force-dynamic";
export const metadata = pageMeta({ title: "Search", description: "Search every craft template on Lovely.", path: "/search" });

export default function SearchPage() {
  return <SearchTabContent />;
}
