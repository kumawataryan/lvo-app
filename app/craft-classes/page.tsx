import { pageMeta } from "@/lib/seo";
import { CraftClassesScreen } from "./craft-classes-screen";
import { listPublishedCraftClasses } from "@/lib/craft-classes/repository";

export const dynamic = "force-dynamic";
export const metadata = pageMeta({ title: "Craft classes", path: "/craft-classes" });

export default async function CraftClassesPage() {
  const classes = await listPublishedCraftClasses().catch(() => []);
  return <CraftClassesScreen classes={classes} />;
}
