import { pageMeta } from "@/lib/seo";
import type { ReactNode } from "react";

// The page itself runs in the browser, so its title lives here.
export const metadata = pageMeta({ title: "Privacy Policy", description: "How Lovely collects, uses and protects your information.", path: "/privacy-policy" });

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
