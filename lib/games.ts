import type { ContentI18n } from "@/lib/content/localize";

export type Game = {
  i18n?: ContentI18n;
  id: string;
  title: string;
  description: string;
  tags: string[];
  minimumAge: number | null;
  maximumAge: number | null;
  htmlUrl: string;
  featuredImageUrl: string | null;
};
