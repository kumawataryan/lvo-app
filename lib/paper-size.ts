/** The paper a craft's file is laid out for. Every craft has an A4 file; newer ones also have a US Letter one. */
export const PAPER_SIZES = ["a4", "letter"] as const;
export type PaperSize = (typeof PAPER_SIZES)[number];

export const PAPER_SIZE_LABELS: Record<PaperSize, string> = { a4: "A4", letter: "US Letter" };

export const toPaperSize = (value: unknown): PaperSize | null => PAPER_SIZES.find((size) => size === value) ?? null;
