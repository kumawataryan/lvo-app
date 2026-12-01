export type TemplateDifficulty = "easy" | "medium" | "advanced";
export type TemplateGender = "boy" | "girl";

export type TemplateCategory = {
  id: string;
  name: string;
  slug: string;
  icon?: string;
  parentId?: string | null;
  /** Published templates in it, counting each once across its visible subcategories. */
  templateCount?: number;
  /** Category page text saved by an admin; empty falls back to category-copy.ts. */
  heading?: string | null;
  subtext?: string | null;
};

export const ALL_TEMPLATE_CATEGORIES: TemplateCategory[] = [
  { id: "diy", name: "DIY", slug: "diy", icon: "hammer", parentId: null },
  { id: "coloring", name: "Coloring", slug: "coloring", icon: "palette", parentId: null },
  { id: "activities", name: "Activities", slug: "activities", icon: "puzzle", parentId: null },
  { id: "drawing", name: "Drawing", slug: "drawing", icon: "pencil", parentId: null },
  { id: "worksheets", name: "Worksheets", slug: "worksheets", icon: "clipboard-list", parentId: null },
  { id: "craft-classes", name: "Craft Classes", slug: "craft-classes", icon: "graduation-cap", parentId: null },
  { id: "stories", name: "Stories", slug: "stories", icon: "book-open", parentId: null },
];

export const DEFAULT_TEMPLATE_CATEGORIES = ALL_TEMPLATE_CATEGORIES.filter(
  (category) => category.slug !== "craft-classes" && category.slug !== "stories",
);

export type TemplateGalleryImage = {
  id: string;
  url: string;
  altText: string;
  sortOrder: number;
};

export type TemplateSupply = {
  id: string;
  name: string;
  icon: string | null;
  quantity: string | null;
  notes: string | null;
  sortOrder: number;
};

export type AffiliateProductLink = {
  id: string;
  name: string;
  shortName: string;
  imageUrl: string | null;
  href: string;
};

export type TemplateSpec = {
  label: string;
  value: string;
  sortOrder: number;
};

export type PublishedTemplate = {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  metaTitle?: string | null;
  metaDescription?: string | null;
  durationMinutes: number;
  downloadCount: number;
  badge?: string | null;
  minimumAge: number | null;
  maximumAge: number | null;
  // Null when the template suits everyone.
  gender?: TemplateGender | null;
  difficulty: TemplateDifficulty;
  videoUrl: string | null;
  videoEmbedUrl: string | null;
  thumbnailUrl: string | null;
  hasPrintable: boolean;
  printableIsZip: boolean;
  isFree: boolean;
  isFeatured: boolean;
  sortOrder: number;
  publishedAt: string;
  category: TemplateCategory;
  /** Ids of every category the template is assigned to (main categories and subcategories). */
  categoryIds: string[];
  /** Main (root) category ids of every category the template is assigned to. */
  categoryRootIds: string[];
  galleryImages: TemplateGalleryImage[];
  supplies: TemplateSupply[];
  specs: TemplateSpec[];
  affiliateProducts: AffiliateProductLink[];
  similarTemplateIds: string[];
  tags: string[];
};

/** One page of cards; `nextOffset` is null on the last page. */
export type TemplatePage = { data: PublishedTemplate[]; total: number; nextOffset: number | null };
