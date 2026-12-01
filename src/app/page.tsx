import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getViewer } from "@/components/layout/viewer";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LogoStacked } from "@/components/ui/logo";
import { CheckerStrip } from "@/components/ui/motifs";
import { ka } from "@/i18n/ka";

export default function Home() {
  // Hero is part of the static shell; the session check streams in and redirects signed-in users.
  return (
    <Suspense fallback={<Hero />}>
      <HomeGate />
    </Suspense>
  );
}

async function HomeGate() {
  const user = await getViewer();
  if (user) redirect("/events");
  return <Hero />;
}

function Hero() {
  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-2xl border-2 border-plum bg-blush">
        <CheckerStrip />
        <div className="px-4 pb-6 pt-6 sm:px-8 sm:pb-8">
          {/* The cover ticket: cream, slightly tilted, with a hard plum shadow. */}
          <div className="mx-auto flex max-w-md -rotate-1 justify-center rounded-2xl border-2 border-plum bg-paper shadow-[6px_6px_0_0_var(--color-plum)]">
            <LogoStacked width={264} />
          </div>

          <h1 className="mt-8 break-words text-[2rem] font-bold leading-10 sm:text-display">{ka.home.campaign}</h1>
          <p className="mt-3 max-w-xl text-base text-plum">{ka.home.lead}</p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/sign-up" full className="sm:w-auto">
              {ka.home.signUp}
            </ButtonLink>
            <ButtonLink href="/sign-in" variant="secondary" full className="sm:w-auto">
              {ka.home.signIn}
            </ButtonLink>
            <ButtonLink href="/join" variant="secondary" full className="sm:w-auto">
              {ka.home.joinByCode}
            </ButtonLink>
          </div>
        </div>
      </section>

      <section aria-labelledby="how">
        <h2 id="how" className="mb-4 text-name font-bold">
          {ka.home.stepsTitle}
        </h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {ka.home.steps.map((step, i) => (
            <li key={step.title}>
              <Card className="h-full">
                <span
                  aria-hidden="true"
                  className="flex size-10 items-center justify-center rounded-full border-2 border-plum bg-gold text-base font-bold"
                >
                  {i + 1}
                </span>
                <h3 className="mt-3 text-base font-bold">{step.title}</h3>
                <p className="mt-1 text-base text-muted">{step.text}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
