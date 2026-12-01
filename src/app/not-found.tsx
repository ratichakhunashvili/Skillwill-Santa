import { ButtonLink } from "@/components/ui/button";
import { PixelMark } from "@/components/ui/pixel";
import { ka } from "@/i18n/ka";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-14 text-center">
      <PixelMark size={44} />
      <h1 className="mt-5 text-2xl font-extrabold">{ka.notFound.title}</h1>
      <p className="mt-2 text-muted">{ka.notFound.text}</p>
      <div className="mt-6">
        <ButtonLink href="/events">{ka.common.home}</ButtonLink>
      </div>
    </div>
  );
}
