import { redirect } from "next/navigation";
import { localHref } from "@/i18n/server";

// Liked crafts are one side of the Saved page now. Old links land there.
export default async function LikedPage() {
  redirect(await localHref("/saved?tab=liked"));
}
