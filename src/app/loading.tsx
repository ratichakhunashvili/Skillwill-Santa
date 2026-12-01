import { ka } from "@/i18n/ka";

/**
 * Root Suspense boundary. With cacheComponents, every page that reads the session, params or
 * searchParams streams in behind this skeleton instead of blocking the static shell.
 */
export default function Loading() {
  return (
    <div role="status" aria-live="polite" className="animate-pulse space-y-4">
      <span className="sr-only">{ka.common.loading}</span>
      <div className="h-10 w-2/3 rounded-lg bg-plum/10" />
      <div className="h-48 rounded-2xl border-2 border-plum/20 bg-snow" />
      <div className="h-24 rounded-2xl border-2 border-plum/20 bg-snow" />
    </div>
  );
}
