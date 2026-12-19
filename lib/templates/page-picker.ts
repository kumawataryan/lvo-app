import "server-only";

import { unstable_cache } from "next/cache";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

// The "choose pages to print" switch is read and written apart from a template's other fields, so templates keep
// loading and saving on a database that does not have its column yet (migration 202612130003).

async function listPagePickerIds(): Promise<string[]> {
  const { data, error } = await createSupabaseServiceRoleClient().from("templates").select("id").eq("page_picker", true);
  if (error) throw new Error(`Unable to load the page picker templates: ${error.message}`);
  return data.map((row) => row.id);
}

// Few templates have it, so their ids are one small list. Saving a template refreshes it (revalidateTag("templates")).
const loadPagePickerIds = unstable_cache(listPagePickerIds, ["page-picker-v1"], { revalidate: 86400, tags: ["templates"] });

/** Whether Print shows this template's pages first. Without an answer, Print simply prints the whole file. */
export const usesPagePicker = (templateId: string) => loadPagePickerIds().then((ids) => ids.includes(templateId)).catch(() => false);

/** The switch of one template, for its edit form. */
export async function getPagePicker(templateId: string): Promise<boolean> {
  const { data, error } = await createSupabaseServiceRoleClient().from("templates").select("page_picker").eq("id", templateId).maybeSingle();
  if (error) console.error("Unable to read the page picker switch", error.message);
  return data?.page_picker === true;
}

/** Saves the switch. The caller has checked that this person may edit the template. */
export async function savePagePicker(templateId: string, on: boolean) {
  const { error } = await createSupabaseServiceRoleClient().from("templates").update({ page_picker: on }).eq("id", templateId);
  if (!error) return;
  console.error("Unable to save the page picker switch", error.message);
  // Off is what a template without the setting does anyway, so only switching it on can fail.
  // messageKey: the same text in messages/<lang>/printing.json, for the API route to show in the visitor's language.
  if (on) throw Object.assign(new Error("Couldn’t switch on “Choose pages to print”. Switch it off to save the rest, and try again later."), { messageNamespace: "printing" as const, messageKey: "pagePickerSaveFailed" as const });
}
