import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { localHref } from "@/i18n/server";

import { loadFamily } from "../family";
import { KidEditor } from "./kid-editor";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const t = await getTranslations("kids");
  return { title: t("childMetaTitle") };
}

/** One child's screen: `/kids/new` adds a child, `/kids/<id>` edits or removes one. */
export default async function KidPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const family = await loadFamily();
  const index = id === "new" ? null : family.kids.findIndex((kid) => kid.id === id);
  if (index === -1) notFound();
  if (index === null && family.kids.length >= 5) redirect(await localHref("/kids"));
  return <KidEditor family={family} index={index} />;
}
