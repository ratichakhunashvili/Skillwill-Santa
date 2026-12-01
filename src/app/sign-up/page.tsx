import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { firstParam, safeNextPath, withNext } from "@/lib/next-path";
import { getCurrentUser } from "@/server/auth/session";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { GoogleButton } from "@/components/auth/google-button";
import { authText } from "@/components/auth/messages";
import { cardClass, pageShell } from "@/components/auth/styles";

export const metadata: Metadata = { title: "რეგისტრაცია · Skillwill საიდუმლო სანტა" };

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function SignUpPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<div className={pageShell} />}>
      <SignUpContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SignUpContent({ searchParams }: { searchParams: SearchParams }) {
  const next = safeNextPath(firstParam((await searchParams).next));
  if (await getCurrentUser()) redirect(next);

  return (
    <main className={pageShell}>
      <h1 className="text-2xl font-bold">{authText.signUp}</h1>
      <div className={`${cardClass} flex flex-col gap-4`}>
        <SignUpForm next={next} />
        <div className="flex items-center gap-3 text-sm text-muted">
          <span className="h-px flex-1 bg-line" />
          {authText.or}
          <span className="h-px flex-1 bg-line" />
        </div>
        <GoogleButton next={next} />
      </div>
      <p className="text-center text-sm text-muted">
        {authText.haveAccount}{" "}
        <Link href={withNext("/sign-in", next)} className="font-semibold text-white underline decoration-brand underline-offset-4">
          {authText.signIn}
        </Link>
      </p>
    </main>
  );
}
