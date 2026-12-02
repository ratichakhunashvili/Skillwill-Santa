import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { firstParam, safeNextPath, withNext } from "@/lib/next-path";
import { getCurrentUser } from "@/server/auth/session";
import { SignInForm } from "@/components/auth/sign-in-form";
import { GoogleButton } from "@/components/auth/google-button";
import { authText } from "@/components/auth/messages";
import { cardClass, dividerClass, linkClass, pageShell, ruleClass } from "@/components/auth/styles";
import { Parcel } from "@/components/ui/logo";

export const metadata: Metadata = { title: `${authText.signIn} · Skillwill Santa` };

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<div className={pageShell} />}>
      <SignInContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SignInContent({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const next = safeNextPath(firstParam(query.next));
  const resetDone = firstParam(query.reset) === "1";
  if (await getCurrentUser()) redirect(next);

  // The root layout already renders the page's single <main>.
  return (
    <div className={pageShell}>
      <div className="flex items-center gap-3">
        <Parcel size={48} />
        <h1 className="min-w-0 break-words text-[2rem] font-bold leading-10 sm:text-display">{authText.signIn}</h1>
      </div>
      <div className={`${cardClass} flex flex-col gap-4`}>
        {resetDone ? (
          <p role="status" className="rounded-lg border-2 border-plum bg-gold px-3 py-2.5 text-base font-bold">
            {authText.resetDone}
          </p>
        ) : null}
        <SignInForm next={next} />
        <div className={dividerClass}>
          <span className={ruleClass} />
          {authText.or}
          <span className={ruleClass} />
        </div>
        <GoogleButton next={next} />
      </div>
      <p className="text-center text-base">
        {authText.noAccount}{" "}
        <Link href={withNext("/sign-up", next)} className={linkClass}>
          {authText.signUp}
        </Link>
      </p>
    </div>
  );
}
