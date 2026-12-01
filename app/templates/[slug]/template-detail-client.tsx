"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { TemplateDetail, mapPublishedTemplate, useTemplateInteractions, type Template } from "@/components/craft-app";
import { fetchRelatedTemplates } from "@/lib/templates/client";
import type { TemplateCategoryTrail } from "@/lib/templates/repository";
import type { PublishedTemplate } from "@/lib/templates/types";

export function TemplateDetailClient({ subscribed, signedIn = false, canAddTemplates = false, initialTemplate, categoryTrail = null }: { subscribed: boolean; signedIn?: boolean; canAddTemplates?: boolean; initialTemplate: PublishedTemplate; categoryTrail?: TemplateCategoryTrail | null }) {
  const router = useRouter();
  const interactions = useTemplateInteractions();
  const template = useMemo(() => mapPublishedTemplate(initialTemplate), [initialTemplate]);
  // Related cards come after the template is showing, from a response the CDN shares between visitors.
  const [related, setRelated] = useState<{ slug: string; items: Template[] } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetchRelatedTemplates(template.slug, controller.signal)
      .then((items) => setRelated({ slug: template.slug, items: items.map(mapPublishedTemplate) }))
      .catch(() => { if (!controller.signal.aborted) setRelated({ slug: template.slug, items: [] }); });
    return () => controller.abort();
  }, [template.slug]);

  return <TemplateDetail template={template} related={related?.slug === template.slug ? related.items : null} onBack={() => router.back()} subscribed={subscribed} signedIn={signedIn} canAddTemplates={canAddTemplates} interactions={interactions} categoryTrail={categoryTrail} />;
}
