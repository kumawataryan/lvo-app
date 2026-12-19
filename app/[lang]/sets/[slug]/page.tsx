import { redirect } from "next/navigation";
import { localHref } from "@/i18n/server";

// A set is no page of its own: it opens as a sheet over the Sets page. Old and shared links land there.
// `ref` is the invite code of the person who shared it.
export default async function SetPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ ref?: string | string[] }> }) {
  const [{ slug }, { ref }] = await Promise.all([params, searchParams]);
  redirect(await localHref(`/sets?open=${encodeURIComponent(slug)}${typeof ref === "string" ? `&ref=${encodeURIComponent(ref)}` : ""}`));
}
