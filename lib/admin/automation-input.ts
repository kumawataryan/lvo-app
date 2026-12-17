import "server-only";

import { cleanDraft } from "@/lib/admin/broadcast";
import { isTriggerKey } from "@/lib/email/custom-automations";
import { isMissingColumn } from "@/lib/supabase/missing-column";

/** Checks an automatic email sent from the editor; returns the row to save or an error to show. */
export function cleanAutomation(input: unknown) {
  const value = (input ?? {}) as Record<string, unknown>;
  const name = typeof value.name === "string" ? value.name.trim().slice(0, 120) : "";
  if (!name) return { error: "Give it a name, so the team knows what it is." } as const;
  if (!isTriggerKey(value.trigger)) return { error: "Pick when it's sent." } as const;
  const days = Number(value.days);
  if (!Number.isInteger(days) || days < 0 || days > 365) return { error: "Days must be a whole number from 0 to 365." } as const;
  const checked = cleanDraft(value.draft);
  if ("error" in checked) return { error: checked.error } as const;
  const { draft } = checked;
  return {
    row: {
      name,
      trigger: value.trigger,
      days,
      subject: draft.subject,
      heading: draft.heading,
      message: draft.message,
      cta_label: draft.ctaLabel,
      cta_href: draft.ctaLabel ? draft.ctaHref : "",
      push_title: draft.pushTitle,
      push_body: draft.pushTitle ? draft.pushBody : "",
      ...(typeof value.enabled === "boolean" ? { enabled: value.enabled } : {}),
    },
  } as const;
}

export const PUSH_NEEDS_MIGRATION = "Push notifications need migration 202612170004. Switch the push off to save without it.";

/**
 * Saves with the push columns, or without them before migration 202612170004 runs. A push that can't be saved is
 * an error, never silently dropped.
 */
export async function saveWithoutMissingPush<T extends { error: { code?: string } | null }>(row: Record<string, unknown>, write: (row: Record<string, unknown>) => PromiseLike<T>) {
  const result = await write(row);
  if (!isMissingColumn(result.error)) return { result };
  if (row.push_title) return { blocked: PUSH_NEEDS_MIGRATION } as const;
  const { push_title: _title, push_body: _body, ...rest } = row;
  void _title;
  void _body;
  return { result: await write(rest) };
}
