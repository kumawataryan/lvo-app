/**
 * True when a query failed only because a column doesn't exist yet (a migration that hasn't run): 42703 when
 * reading, PGRST204 when writing. Lets a feature keep working without its newest columns.
 */
export function isMissingColumn(error: { code?: string } | null | undefined) {
  return error?.code === "42703" || error?.code === "PGRST204";
}

/** True when a query failed only because the table doesn't exist yet: 42P01 from Postgres, PGRST205 from the API. */
export function isMissingTable(error: { code?: string } | null | undefined) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}
