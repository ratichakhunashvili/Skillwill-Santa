import { Suspense } from "react";
import type { Metadata } from "next";
import { requireUser } from "@/server/auth/session";
import { JoinCodeForm } from "@/components/auth/join-code-form";
import { cardClass, pageShell } from "@/components/auth/styles";

export const metadata: Metadata = { title: "კოდით შეერთება · Skillwill საიდუმლო სანტა" };

export default function JoinPage() {
  return (
    <Suspense fallback={<div className={pageShell} />}>
      <JoinContent />
    </Suspense>
  );
}

async function JoinContent() {
  await requireUser("/join");
  return (
    <main className={pageShell}>
      <h1 className="text-2xl font-bold">კოდით შეერთება</h1>
      <p className="text-sm text-muted">შეიყვანე 6-სიმბოლოიანი კოდი, რომელიც ღონისძიების ორგანიზატორმა გამოგიგზავნა.</p>
      <div className={cardClass}>
        <JoinCodeForm />
      </div>
    </main>
  );
}
