import { redirect } from "next/navigation";

// A set is no page of its own: it opens as a sheet over the Sets page. Old links land there.
export default async function SetPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/sets?open=${encodeURIComponent(slug)}`);
}
