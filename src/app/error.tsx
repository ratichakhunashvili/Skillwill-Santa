"use client";

import { Button, ButtonLink } from "@/components/ui/button";
import { PixelMark } from "@/components/ui/pixel";
import { ka } from "@/i18n/ka";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center py-14 text-center">
      <PixelMark size={44} />
      <h1 className="mt-5 text-2xl font-extrabold">{ka.error.title}</h1>
      <p className="mt-2 text-muted">{ka.error.text}</p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <Button onClick={() => retry()}>{ka.common.tryAgain}</Button>
        <ButtonLink href="/events" variant="secondary">
          {ka.common.home}
        </ButtonLink>
      </div>
    </div>
  );
}
