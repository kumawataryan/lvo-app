import { pageMeta } from "@/lib/seo";
import type { ReactNode } from "react";

// The page itself runs in the browser, so its title lives here.
export const metadata = pageMeta({ title: "Contact us", description: "Questions, help with a template, or a custom request: send Lovely a message.", path: "/contact" });

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
