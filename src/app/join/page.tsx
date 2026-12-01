import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { JoinCodeForm } from "@/components/auth/join-code-form";
import { cardClass, pageShell } from "@/components/auth/styles";
import { Parcel } from "@/components/ui/logo";

export const metadata: Metadata = { title: "კოდით შეერთება · Skillwill Santa" };

export default function JoinPage() {
  return (
    <Suspense fallback={<div className={pageShell} />}>
      <JoinContent />
    </Suspense>
  );
}

async function JoinContent() {
  await requireUser("/join");
  // The root layout already renders the page's single <main>.
  return (
    <div className={pageShell}>
      <div className="flex items-center gap-3">
        <Parcel size={48} />
        <h1 className="min-w-0 break-words text-[2rem] font-bold leading-10 sm:text-display">კოდით შეერთება</h1>
      </div>
      <p className="text-base text-muted">შეიყვანე 6-ნიშნა კოდი, რომელიც ღონისძიების ორგანიზატორმა გამოგიგზავნა.</p>
      <div className={cardClass}>
        <JoinCodeForm />
      </div>
    </div>
  );
}
