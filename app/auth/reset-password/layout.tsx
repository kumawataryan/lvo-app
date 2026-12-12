import type { ReactNode } from "react";

// The page itself runs in the browser, so its title lives here.
export const metadata = { title: "Set a new password" };

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
