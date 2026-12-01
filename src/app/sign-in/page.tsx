import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { firstParam, safeNextPath, withNext } from "@/lib/next-path";
import { getCurrentUser } from "@/server/auth/session";
import { SignInForm } from "@/components/auth/sign-in-form";
import { GoogleButton } from "@/components/auth/google-button";
import { authText } from "@/components/auth/messages";
import { cardClass, pageShell } from "@/components/auth/styles";

export const metadata: Metadata = { title: "შესვლა · Skillwill საიდუმლო სანტა" };

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<div className={pageShell} />}>
      <SignInContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SignInContent({ searchParams }: { searchParams: SearchParams }) {
  const next = safeNextPath(firstParam((await searchParams).next));
  if (await getCurrentUser()) redirect(next);

  return (
    <main className={pageShell}>
      <h1 className="text-2xl font-bold">{authText.signIn}</h1>
      <div className={`${cardClass} flex flex-col gap-4`}>
        <SignInForm next={next} />
        <div className="flex items-center gap-3 text-sm text-muted">
          <span className="h-px flex-1 bg-line" />
          {authText.or}
          <span className="h-px flex-1 bg-line" />
        </div>
        <GoogleButton next={next} />
      </div>
      <p className="text-center text-sm text-muted">
        {authText.noAccount}{" "}
        <Link href={withNext("/sign-up", next)} className="font-semibold text-white underline decoration-brand underline-offset-4">
          {authText.signUp}
        </Link>
      </p>
    </main>
  );
}
