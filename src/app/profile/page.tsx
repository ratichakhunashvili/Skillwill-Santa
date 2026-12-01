import { Suspense } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ProfileForm } from "@/components/layout/profile-form";
import { requireViewer } from "@/components/layout/viewer";
import { Avatar } from "@/components/ui/avatar";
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
      <Card>
        <div className="mb-5 flex min-w-0 items-center gap-3">
          <Avatar name={user.name} image={user.image} size={56} />
          <div className="min-w-0">
            <p className="break-words text-base font-bold">{user.name}</p>
            <p className="text-meta text-muted">
              <span className="sr-only">{ka.profile.email}: </span>
              <span className="break-all">{user.email}</span>
            </p>
          </div>
        </div>
        <ProfileForm initialName={user.name} />
      </Card>
      <Card>
        <h2 className="mb-3 text-xl font-bold leading-7">{ka.profile.signOutTitle}</h2>
        <SignOutButton />
      </Card>
    </div>
  );
}
