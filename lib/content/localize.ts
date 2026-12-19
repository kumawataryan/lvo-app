// Translated database content (craft titles, category names, tags…). Each table keeps its translations in a
// `translations` column; see supabase/migrations/202612190001_content_translations.sql for the shape.
//
// Loading code calls readTranslations() and puts the result on the object as `i18n`. Whoever hands the data to a
// page or an API response then calls localizeContent(data, locale) once: it swaps in the translated text where
// there is one, keeps the English where there is not, and removes `i18n` so it is never sent to the browser.

/** Translated text by language, then by property name: { es: { title: "…", shortDescription: "…" } }. */
export type ContentI18n = Record<string, Record<string, string>>;

/** One stored translation of one field. */
export type StoredTranslation = { text: string; source: string; edited: boolean };
/** The `translations` column: language, then database column name. */
export type StoredTranslations = Record<string, Record<string, StoredTranslation>>;

const camel = (column: string) => column.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());

/** Turns a row's `translations` column into `i18n`. With `columns`, only those database columns are kept. */
export function readTranslations(raw: unknown, columns?: string[]): ContentI18n | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const result: ContentI18n = {};
  for (const [locale, fields] of Object.entries(raw as StoredTranslations)) {
    if (!fields || typeof fields !== "object") continue;
    for (const [column, entry] of Object.entries(fields)) {
      if (columns && !columns.includes(column)) continue;
      const text = typeof entry?.text === "string" ? entry.text.trim() : "";
      if (text) (result[locale] ??= {})[camel(column)] = text;
    }
  }
  return Object.keys(result).length ? result : undefined;
}

/**
 * A copy of `value` in `locale`. Works on anything loaded from the database (one object, a list, a page of cards,
 * a set with its crafts): every object inside that carries `i18n` gets its translated text. Tags keep their
 * English names, because their links are built from them; the translated ones arrive as `tagLabels`.
 */
export function localizeContent<T>(value: T, locale: string): T {
  if (Array.isArray(value)) return value.map((item) => localizeContent(item, locale)) as T;
  if (!value || typeof value !== "object") return value;
  const source = value as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(source)) {
    if (key === "i18n" || key === "tagI18n") continue;
    result[key] = localizeContent(item, locale);
  }
  Object.assign(result, (source.i18n as ContentI18n | undefined)?.[locale]);
  const tagLabels = (source.tagI18n as ContentI18n | undefined)?.[locale];
  if (tagLabels) result.tagLabels = tagLabels;
  return result as T;
}
