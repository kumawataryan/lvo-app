import { revalidateTag } from "next/cache";

import { canUserAddTemplates } from "@/lib/auth/permissions";
import type { StoredTranslations } from "@/lib/content/localize";
import { CONTENT_LOCALES, TRANSLATABLE_TABLES, fieldsOf, type TranslatableTable, type TranslationEntry, type TranslationSave, type TranslationState } from "@/lib/content/translatable";
import { createSupabaseAuthServerClient, createSupabaseServiceRoleClient } from "@/lib/supabase/server";

// Reads and saves the translations of database content (see lib/content/translatable.ts). The translating itself
// happens in the admin's browser (lib/content/browser-translator.ts), so nothing here calls a paid service.

const MAX_SAVES = 200;
const MAX_TEXT = 4000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function requireEditor() {
  const supabase = await createSupabaseAuthServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: Response.json({ error: "Please sign in again." }, { status: 401 }) };
  if (!canUserAddTemplates(user)) return { error: Response.json({ error: "Only the team can manage translations." }, { status: 403 }) };
  return { supabase: createSupabaseServiceRoleClient() };
}

const isContentLocale = (value: unknown): value is (typeof CONTENT_LOCALES)[number] => (CONTENT_LOCALES as readonly unknown[]).includes(value);

type Row = { id: string; translations: StoredTranslations | null } & Record<string, unknown>;

async function loadRows(supabase: ReturnType<typeof createSupabaseServiceRoleClient>, table: TranslatableTable): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select(["id", "translations", ...fieldsOf(table)].join(", ")).order("id").range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...((data ?? []) as unknown as Row[]));
    if ((data ?? []).length < 1000) return rows;
  }
}

// GET /api/admin/translations?locale=es            every translatable field, for the Translations page
// GET /api/admin/translations?locale=es&needs=1    only those to translate automatically now (missing or outdated)
export async function GET(request: Request) {
  const auth = await requireEditor();
  if ("error" in auth) return auth.error;
  const params = new URL(request.url).searchParams;
  const locale = params.get("locale");
  if (!isContentLocale(locale)) return Response.json({ error: "Unknown language." }, { status: 400 });
  const onlyNeeded = params.get("needs") === "1";
  try {
    const entries: TranslationEntry[] = [];
    // Corrected by hand, and the English changed since: a person has to look at these.
    let review = 0;
    const tables = await Promise.all(TRANSLATABLE_TABLES.map(async (table) => [table, await loadRows(auth.supabase, table)] as const));
    for (const [table, rows] of tables) {
      for (const row of rows) {
        for (const field of fieldsOf(table)) {
          const english = typeof row[field] === "string" ? (row[field] as string) : "";
          if (!english.trim()) continue;
          const stored = row.translations?.[locale]?.[field];
          const text = typeof stored?.text === "string" ? stored.text : "";
          const edited = stored?.edited === true;
          const state: TranslationState = !text.trim() ? "missing" : stored?.source === english ? "ok" : edited ? "review" : "outdated";
          if (state === "review") review += 1;
          if (onlyNeeded && state !== "missing" && state !== "outdated") continue;
          entries.push({ table, id: row.id, field, english, text, edited, state });
        }
      }
    }
    return Response.json({ entries, review }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Unable to load translations", error);
    return Response.json({ error: "Could not load the translations." }, { status: 500 });
  }
}

// POST { locale, saves: TranslationSave[] }
export async function POST(request: Request) {
  const auth = await requireEditor();
  if ("error" in auth) return auth.error;
  const body = (await request.json().catch(() => null)) as { locale?: unknown; saves?: unknown } | null;
  const locale = body?.locale;
  if (!isContentLocale(locale)) return Response.json({ error: "Unknown language." }, { status: 400 });
  if (!Array.isArray(body?.saves) || !body.saves.length || body.saves.length > MAX_SAVES) return Response.json({ error: `Send between 1 and ${MAX_SAVES} translations at a time.` }, { status: 400 });

  const byRow = new Map<string, { table: TranslatableTable; id: string; saves: TranslationSave[] }>();
  for (const save of body.saves as Array<Partial<TranslationSave> | null>) {
    const table = save?.table;
    const valid = table !== undefined && (TRANSLATABLE_TABLES as string[]).includes(table) && typeof save?.id === "string" && UUID_PATTERN.test(save.id)
      && typeof save.field === "string" && fieldsOf(table).includes(save.field)
      && typeof save.text === "string" && save.text.length <= MAX_TEXT && typeof save.source === "string" && save.source.length <= MAX_TEXT;
    if (!valid) return Response.json({ error: "One of the translations could not be read." }, { status: 400 });
    const key = `${table}:${save!.id}`;
    const group = byRow.get(key) ?? { table: table!, id: save!.id!, saves: [] };
    group.saves.push(save as TranslationSave);
    byRow.set(key, group);
  }

  let failed = 0;
  await Promise.all([...byRow.values()].map(async ({ table, id, saves }) => {
    const { data, error } = await auth.supabase.from(table).select("translations").eq("id", id).maybeSingle();
    if (error || !data) { failed += saves.length; return; }
    const translations: StoredTranslations = { ...((data as { translations: StoredTranslations | null }).translations ?? {}) };
    const fields = { ...(translations[locale] ?? {}) };
    for (const save of saves) {
      const text = save.text.trim();
      if (!text) delete fields[save.field];
      // A translation corrected by hand is only ever replaced by another hand-made one.
      else if (save.edited || !fields[save.field]?.edited) fields[save.field] = { text, source: save.source, edited: save.edited === true };
    }
    translations[locale] = fields;
    const saved = await auth.supabase.from(table).update({ translations }).eq("id", id);
    if (saved.error) { console.error("Unable to save a translation", table, id, saved.error); failed += saves.length; }
  }));

  // Pages keep content for a day; this shows the new text right away.
  revalidateTag("templates", { expire: 0 });
  if (failed) return Response.json({ error: `${failed} translation${failed === 1 ? "" : "s"} could not be saved.`, failed }, { status: 500 });
  return Response.json({ saved: body.saves.length });
}
