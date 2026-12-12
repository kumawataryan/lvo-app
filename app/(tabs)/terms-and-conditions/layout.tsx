import { pageMeta } from "@/lib/seo";
import type { ReactNode } from "react";

// The page itself runs in the browser, so its title lives here.
export const metadata = pageMeta({ title: "Terms and Conditions", description: "The terms for using Lovely and its craft templates.", path: "/terms-and-conditions" });

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
