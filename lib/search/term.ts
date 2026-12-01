/** Tidies a search for storage. Returns null for anything too short, or that looks like an email or phone number. */
export function cleanSearchTerm(value: unknown) {
  if (typeof value !== "string" || value.includes("@") || value.replace(/\D/g, "").length >= 6) return null;
  const term = value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}' -]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80).trim();
  return term.length >= 3 ? term : null;
}
