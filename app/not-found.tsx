import Link from "next/link";

export const metadata = { title: "Page not found" };

// Shown for an address that doesn't exist (a mistyped link, or something that was removed).
export default function NotFound() {
  return (
    <main className="flex h-dvh flex-col items-center justify-center bg-white px-6 text-center text-black">
      <h1 className="text-lg font-semibold tracking-tight">This page doesn&apos;t exist</h1>
      <p className="mt-1 text-sm text-black/60">The link may be old, or the page was removed.</p>
      <Link prefetch={false} href="/" className="mt-5 flex h-12 items-center rounded-xl bg-brand px-6 text-sm font-semibold text-white transition active:scale-95">Go to home</Link>
    </main>
  );
}
