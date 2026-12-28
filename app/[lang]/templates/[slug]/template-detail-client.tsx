"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { TemplateDetail, mapPublishedTemplate, useTemplateInteractions, type Template } from "@/components/craft-app";
import { goBack } from "@/lib/go-back";
import { fetchRelatedTemplates } from "@/lib/templates/client";
import type { CraftColoring } from "@/lib/templates/coloring-shared";
import type { TemplateCategoryTrail } from "@/lib/templates/repository";
import type { SheetPreviews } from "@/lib/templates/previews-shared";
import type { PublishedTemplate } from "@/lib/templates/types";

const RELATED_RETRIES = 8;

export function TemplateDetailClient({ subscribed, signedIn = false, askProfile = false, canAddTemplates = false, initialTemplate, categoryTrail = null, previews = null, coloring = null }: { /** It can be colored on the site. */ coloring?: CraftColoring | null; previews?: SheetPreviews | null; subscribed: boolean; signedIn?: boolean; /** Signed in, with no profile yet: the page offers it after a download. */ askProfile?: boolean; canAddTemplates?: boolean; initialTemplate: PublishedTemplate; categoryTrail?: TemplateCategoryTrail | null }) {
  const router = useRouter();
  const interactions = useTemplateInteractions();
  const template = useMemo(() => mapPublishedTemplate(initialTemplate), [initialTemplate]);
  // Related cards come after the template is showing, from a response the CDN shares between visitors.
  const [related, setRelated] = useState<{ slug: string; items: Template[] } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let timer: number | undefined;
    // A failed load is tried again (after 1, 2, 4… up to 30 seconds), with the placeholders showing meanwhile.
    const load = (attempt: number) => {
      fetchRelatedTemplates(template.slug, controller.signal)
        .then((items) => setRelated({ slug: template.slug, items: items.map(mapPublishedTemplate) }))
        .catch(() => {
          if (controller.signal.aborted) return;
          if (attempt < RELATED_RETRIES) timer = window.setTimeout(() => load(attempt + 1), Math.min(1000 * 2 ** attempt, 30_000));
          else setRelated({ slug: template.slug, items: [] });
        });
    };
    load(0);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [template.slug]);

  return <TemplateDetail coloring={coloring} previews={previews} template={template} related={related?.slug === template.slug ? related.items : null} onBack={() => goBack(router)} subscribed={subscribed} signedIn={signedIn} askProfile={askProfile} canAddTemplates={canAddTemplates} interactions={interactions} categoryTrail={categoryTrail} />;
}
