import { Suspense } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { IdentityEditor, RealNameForm } from "@/components/layout/profile-form";
import { requireViewer } from "@/components/layout/viewer";
import { Card } from "@/components/ui/card";
import { PageHeading } from "@/components/ui/page-heading";
import { ka } from "@/i18n/ka";

export default function ProfilePage() {
  return (
    <Suspense fallback={null}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const user = await requireViewer("/profile");
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageHeading title={ka.profile.title} />
      <IdentityEditor initialAvatar={user.avatar} initialAlias={user.alias} />
      <Card>
        <h2 className="mb-4 text-xl font-bold leading-7">{ka.profile.realNameTitle}</h2>
        <RealNameForm initialName={user.name} />
        <p className="mt-4 text-meta text-muted">
          <span className="font-bold">{ka.profile.email}: </span>
          <span className="break-all">{user.email}</span>
        </p>
      </Card>
      <Card>
        <h2 className="mb-3 text-xl font-bold leading-7">{ka.profile.signOutTitle}</h2>
        <SignOutButton />
      </Card>
    </div>
  );
}
