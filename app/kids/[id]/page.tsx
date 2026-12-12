import { notFound, redirect } from "next/navigation";

import { loadFamily } from "../family";
import { KidEditor } from "./kid-editor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Child" };

/** One child's screen: `/kids/new` adds a child, `/kids/<id>` edits or removes one. */
export default async function KidPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const family = await loadFamily();
  const index = id === "new" ? null : family.kids.findIndex((kid) => kid.id === id);
  if (index === -1) notFound();
  if (index === null && family.kids.length >= 5) redirect("/kids");
  return <KidEditor family={family} index={index} />;
}
