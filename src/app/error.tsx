"use client";

import { Button, ButtonLink } from "@/components/ui/button";
import { Parcel } from "@/components/ui/logo";
import { ka } from "@/i18n/ka";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center py-12 text-center">
      <Parcel size={72} />
      <h1 className="mt-5 text-name font-bold">{ka.error.title}</h1>
      <p className="mt-2 text-base text-muted">{ka.error.text}</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button onClick={() => retry()}>{ka.common.tryAgain}</Button>
        <ButtonLink href="/events" variant="secondary">
          {ka.common.home}
        </ButtonLink>
      </div>
    </div>
  );
}
