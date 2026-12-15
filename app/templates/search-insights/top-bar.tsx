"use client";

import { TemplateTopBar } from "@/components/craft-app";

// The top bar takes functions as props, which a server page can't pass.
export function InsightsTopBar() {
  return <TemplateTopBar activeCategory="" onCategoryChange={() => undefined} categoriesOverride={[]} subscribed alwaysShowNav hideDesktopActions />;
}
