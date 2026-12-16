import { Suspense } from "react";
import { GoogleButton } from "@/components/auth/google-button";
import { Card } from "@/components/ui/card";
import { LogoStacked } from "@/components/ui/logo";
import { ka } from "@/i18n/ka";
import { getCurrentUser } from "@/server/auth/session";

export default function Home() {
  // The session check streams in; signed-out visitors and the static shell see the same sign-in card.
  return (
    <Suspense fallback={<SignIn />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  const user = await getCurrentUser();
  if (!user) return <SignIn />;
  return <p className="text-base">{user.name}</p>;
}

function SignIn() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-5">
      <Card tone="blush" className="flex flex-col items-center text-center">
        <LogoStacked width={264} />
        <h1 className="mt-4 break-words text-[2rem] font-bold leading-10">{ka.home.campaign}</h1>
        <p className="mt-2 text-base">{ka.home.lead}</p>
      </Card>
      <GoogleButton />
    </div>
  );
}
