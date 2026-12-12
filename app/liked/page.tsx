import { redirect } from "next/navigation";

// Liked crafts are one side of the Saved page now. Old links land there.
export default function LikedPage() {
  redirect("/saved?tab=liked");
}
