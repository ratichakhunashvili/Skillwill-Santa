"use client";

import { Button } from "@/components/ui/button";
import { Parcel } from "@/components/ui/logo";
import { ka } from "@/i18n/ka";
import "./globals.css";

/** Last-resort error screen. It replaces the root layout, so it brings its own <html>, <body> and styles. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="ka" className="h-full antialiased">
      <body className="flex min-h-full flex-col bg-paper font-sans text-plum">
        <div className="checker" aria-hidden="true" />
        <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-12 text-center">
          <Parcel size={72} />
          <h1 className="mt-5 text-name font-bold">{ka.error.title}</h1>
          <p className="mt-2 text-base text-muted">{ka.error.text}</p>
          <div className="mt-6">
            <Button onClick={() => retry()}>{ka.common.tryAgain}</Button>
          </div>
        </main>
      </body>
    </html>
  );
}
