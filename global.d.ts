import type en from "@/messages/en";
import type { Locale } from "@/i18n/config";

// Lets TypeScript check every translation key against the English texts.
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof en;
  }
}
