import type { Metadata, Viewport } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound, permanentRedirect, redirect } from "next/navigation";

import { ColoringEditor } from "@/components/coloring/editor";
import { ColoringPages } from "@/components/coloring/pages";
import type { Locale } from "@/i18n/config";
import { localHref } from "@/i18n/server";
import { pictureIdOf } from "@/lib/coloring/pictures";
import { localized } from "@/lib/content/server";
import { pageMeta } from "@/lib/seo";
import { coloringAccess } from "@/lib/templates/coloring-access";
import { drawingAddress } from "@/lib/templates/coloring-shared";
import { getColoringSheet } from "@/lib/templates/coloring-sheets";
import { resolveSlugRedirect } from "@/lib/templates/repository";

type Props = { params: Promise<{ picture: string }>; searchParams: Promise<Record<"work" | "page", string | string[] | undefined>> };

// Two fingers zoom the picture here, never the page. Coming from a page that was enlarged, it opens in its normal size.
export const viewport: Viewport = { maximumScale: 1 };

/** A craft from the admin, in the visitor's language. */
const openSheet = (slug: string) => localized(getColoringSheet(slug));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { picture: slug } = await params;
  const t = await getTranslations("coloring");
  const sheet = await openSheet(slug);
  if (!sheet) return {};
  return pageMeta({ title: t("colorNamed", { name: sheet.template.title }), description: t("metaDescription"), path: `/color-online/${slug}`, image: sheet.template.thumbnailUrl, locale: (await getLocale()) as Locale });
}

export default async function ColorPicturePage({ params, searchParams }: Props) {
  const { picture: slug } = await params;
  const asked = await searchParams, work = typeof asked.work === "string" ? asked.work : null;

  const [sheet, access] = await Promise.all([openSheet(slug), coloringAccess()]);
  // What they colored before is theirs: it opens from their device, whatever has become of the craft or their plan.
  const fromDevice = work ? <ColoringEditor key={work} picture={null} work={work} subscribed={access.subscribed} /> : null;
  if (!sheet) {
    if (fromDevice) return fromDevice;
    const now = await resolveSlugRedirect("template", slug);
    if (now) permanentRedirect(await localHref(`/color-online/${now}${typeof asked.page === "string" ? `?page=${encodeURIComponent(asked.page)}` : ""}`));
    notFound();
  }
  const { template, coloring } = sheet;
  if (!template.isFree && !access.paid) return fromDevice ?? redirect(await localHref(`/t/${template.slug}?color=1`));

  const only = coloring.pages.length === 1;
  const page = only ? coloring.pages[0] : coloring.pages.find((one) => String(one.page) === asked.page);
  if (!page) {
    return fromDevice ?? (
      <ColoringPages
        subscribed={access.subscribed}
        title={template.title}
        slug={template.slug}
        pages={coloring.pages.map(({ page, width, height }) => ({ id: pictureIdOf(template.id, page), page, ratio: width / height, picture: drawingAddress(template.id, coloring, page, true), drawing: drawingAddress(template.id, coloring, page) }))}
      />
    );
  }
  const id = pictureIdOf(template.id, page.page);
  return <ColoringEditor key={id} picture={{ id, name: template.title, src: drawingAddress(template.id, coloring, page.page), width: page.width, height: page.height, craft: { slug: template.slug, page: page.page, only } }} work={work} subscribed={access.subscribed} />;
}
