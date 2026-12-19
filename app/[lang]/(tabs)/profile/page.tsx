import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ProfileTabContent } from "@/components/craft-app";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("pages"))("profileTitle") };
}

export default function ProfilePage() {
  return <ProfileTabContent />;
}
