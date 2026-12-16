import { Download } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { ka } from "@/i18n/ka";

/** The address that public/invite-qr.svg encodes. The two have to change together. */
const INVITE_LINK = "https://skillwill-secret-santa.vercel.app";

/** The themed invite QR code, parcel in the centre, for the organiser to show or print. */
export function InviteCard() {
  return (
    <Card className="flex flex-col items-center gap-4 text-center">
      <h2 className="text-xl font-bold leading-7">{ka.invite.title}</h2>
      {/* White card with clear space around the code so phone cameras can read it. */}
      <div className="rounded-2xl border-2 border-plum bg-snow p-5">
        {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG, next/image adds nothing */}
        <img src="/invite-qr.svg" alt={ka.invite.alt} width={224} height={224} className="block size-[224px] max-w-full" />
      </div>
      <p className="max-w-xs text-base">{ka.invite.caption}</p>
      <a href="/invite-qr.svg" download="skillwill-santa-qr.svg" className={buttonClasses("secondary", "sm")}>
        <Download size={18} aria-hidden="true" />
        {ka.invite.download}
      </a>
      <p className="break-all text-base text-muted">{INVITE_LINK}</p>
      <CopyButton value={INVITE_LINK} label={ka.invite.copyLink} />
    </Card>
  );
}
