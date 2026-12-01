import { ButtonLink } from "@/components/ui/button";
import { Parcel } from "@/components/ui/logo";
import { ka } from "@/i18n/ka";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-12 text-center">
      <Parcel size={72} />
      <h1 className="mt-5 text-name font-bold">{ka.notFound.title}</h1>
      <p className="mt-2 text-base text-muted">{ka.notFound.text}</p>
      <div className="mt-6">
        <ButtonLink href="/events">{ka.common.home}</ButtonLink>
      </div>
    </div>
  );
}
