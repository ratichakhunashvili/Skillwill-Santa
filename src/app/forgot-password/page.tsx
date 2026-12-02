import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { firstParam, safeNextPath, withNext } from "@/lib/next-path";
import { getCurrentUser } from "@/server/auth/session";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { authText } from "@/components/auth/messages";
import { cardClass, linkClass, pageShell } from "@/components/auth/styles";
import { Parcel } from "@/components/ui/logo";

export const metadata: Metadata = { title: `${authText.reset.title} · Skillwill Santa` };

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function ForgotPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<div className={pageShell} />}>
      <ForgotPasswordContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ForgotPasswordContent({ searchParams }: { searchParams: SearchParams }) {
  const next = safeNextPath(firstParam((await searchParams).next));
  if (await getCurrentUser()) redirect(next);

  return (
    <div className={pageShell}>
      <div className="flex items-center gap-3">
        <Parcel size={48} />
        <h1 className="min-w-0 break-words text-[2rem] font-bold leading-10 sm:text-display">{authText.reset.title}</h1>
      </div>
      <div className={cardClass}>
        <ForgotPasswordForm next={next} />
      </div>
      <p className="text-center text-base">
        <Link href={withNext("/sign-in", next)} className={linkClass}>
          {authText.reset.backToSignIn}
        </Link>
      </p>
    </div>
  );
}
