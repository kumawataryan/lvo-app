import "server-only";

import { createSupabaseServiceRoleClient } from "@/lib/supabase/server";

// A craft's US Letter file is read and written apart from its other fields, so crafts keep loading and saving on a
// database that does not have its column yet (migration 202612130009). Without it, everyone gets the A4 file.

/** The stored path of a craft's US Letter file, or null when it has none (or it could not be read). */
export async function getLetterPath(templateId: string): Promise<string | null> {
  const { data, error } = await createSupabaseServiceRoleClient().from("templates").select("printable_path_letter").eq("id", templateId).maybeSingle();
  // 42703: the column is not there yet.
  if (error && error.code !== "42703") console.error("Unable to read the US Letter file", error.message);
  const path = (data as { printable_path_letter?: string | null } | null)?.printable_path_letter;
  return typeof path === "string" && path ? path : null;
}

/** Saves the path, or null to take the file away. The caller has checked that this person may edit the craft. */
export async function saveLetterPath(templateId: string, path: string | null) {
  const { error } = await createSupabaseServiceRoleClient().from("templates").update({ printable_path_letter: path }).eq("id", templateId);
  if (!error) return;
  console.error("Unable to save the US Letter file", error.message);
  // A craft without the file is what a database without the column has anyway, so only adding one can fail.
  // messageKey: the same text in messages/<lang>/paper.json, for the API route to show in the visitor's language.
  if (path) throw Object.assign(new Error("Couldn’t save the US Letter file. Remove it to save the rest, and try again later."), { messageNamespace: "paper" as const, messageKey: "letterSaveFailed" as const });
}
