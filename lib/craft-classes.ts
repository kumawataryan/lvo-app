import type { ContentI18n } from "@/lib/content/localize";

export type CraftClassVideo = {
  i18n?: ContentI18n;
  id: string;
  title: string;
  youtubeUrl: string;
  playlist?: {
    id: string;
    videos: CraftClassVideo[];
  };
};
