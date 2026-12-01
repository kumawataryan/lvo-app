"use client";

// Shown if a page can't load (for example, the database is briefly unreachable).
export default function ErrorPage({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <main className="flex h-dvh flex-col items-center justify-center bg-white px-6 text-center text-black">
      <h1 className="text-lg font-semibold tracking-tight">This page didn&apos;t load</h1>
      <p className="mt-1 text-sm text-black/50">It&apos;s usually temporary. Please try again.</p>
      <button type="button" onClick={retry} className="mt-5 h-12 rounded-xl bg-brand px-6 text-sm font-semibold text-white transition active:scale-95">Try again</button>
    </main>
  );
}
