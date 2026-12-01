import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { firstParam, safeNextPath, withNext } from "@/lib/next-path";
import { getCurrentUser } from "@/server/auth/session";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { GoogleButton } from "@/components/auth/google-button";
import { authText } from "@/components/auth/messages";
import { cardClass, dividerClass, linkClass, pageShell, ruleClass } from "@/components/auth/styles";
import { Parcel } from "@/components/ui/logo";

export const metadata: Metadata = { title: `${authText.signUp} · Skillwill Santa` };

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

  // The root layout already renders the page's single <main>.
  return (
    <div className={pageShell}>
      <div className="flex items-center gap-3">
        <Parcel size={48} />
        <h1 className="min-w-0 break-words text-[2rem] font-bold leading-10 sm:text-display">{authText.signUp}</h1>
      </div>
      <div className={`${cardClass} flex flex-col gap-4`}>
        <SignUpForm next={next} />
        <div className={dividerClass}>
          <span className={ruleClass} />
          {authText.or}
          <span className={ruleClass} />
        </div>
        <GoogleButton next={next} />
      </div>
      <p className="text-center text-base">
        {authText.haveAccount}{" "}
        <Link href={withNext("/sign-in", next)} className={linkClass}>
          {authText.signIn}
        </Link>
      </p>
    </div>
  );
}
