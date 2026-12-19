import { defaultLocale, locales, type Locale } from "@/i18n/config";

// Which database text is translated. Adding a column here is all it takes for it to show up on the admin
// Translations page and be translated automatically; showing it on the site is done where that table is loaded
// (see lib/content/localize.ts).
export const TRANSLATABLE = {
  templates: { label: "Crafts", fields: { title: "Title", short_description: "Description", meta_title: "Search title", meta_description: "Search description" } },
  template_categories: { label: "Categories", fields: { name: "Name", heading: "Page heading", subtext: "Page intro" } },
  template_sets: { label: "Sets", fields: { name: "Name", description: "Description" } },
  template_tags: { label: "Tags", fields: { name: "Tag" } },
  supplies: { label: "Supplies", fields: { name: "Supply" } },
  craft_classes: { label: "Classes", fields: { title: "Title" } },
  games: { label: "Games", fields: { title: "Title", description: "Description" } },
} as const satisfies Record<string, { label: string; fields: Record<string, string> }>;

export type TranslatableTable = keyof typeof TRANSLATABLE;
export const TRANSLATABLE_TABLES = Object.keys(TRANSLATABLE) as TranslatableTable[];
export const fieldsOf = (table: TranslatableTable) => Object.keys(TRANSLATABLE[table].fields);
export const fieldLabel = (table: TranslatableTable, field: string) => (TRANSLATABLE[table].fields as Record<string, string>)[field] ?? field;

/** Every language content is translated into: all of the site's languages except the one it is written in. */
export const CONTENT_LOCALES = locales.filter((locale) => locale !== defaultLocale) as Exclude<Locale, typeof defaultLocale>[];

/**
 * One field of one row, in one language.
 * - "missing": no translation yet.
 * - "outdated": translated automatically, and the English has changed since. Translated again automatically.
 * - "review": corrected by hand, and the English has changed since. Never overwritten: a person decides.
 * - "ok": up to date.
 */
export type TranslationState = "missing" | "outdated" | "review" | "ok";
export type TranslationEntry = { table: TranslatableTable; id: string; field: string; english: string; text: string; edited: boolean; state: TranslationState };

/** What the browser sends to save one translation. `source` is the English it was made from. An empty text removes it. */
export type TranslationSave = { table: TranslatableTable; id: string; field: string; text: string; source: string; edited: boolean };
