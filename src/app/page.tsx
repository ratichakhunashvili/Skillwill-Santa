import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getViewer } from "@/components/layout/viewer";
import { ButtonLink } from "@/components/ui/button";
import { PixelMark, PixelSnow } from "@/components/ui/pixel";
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
      <section className="pixel-grid relative overflow-hidden rounded-2xl border border-line bg-surface px-5 pb-7 pt-10">
        <PixelSnow />
        <div className="relative">
          <PixelMark size={44} />
          <p className="mt-5 text-sm font-semibold text-brand">{ka.home.kicker}</p>
          <h1 className="mt-1 break-words text-4xl font-extrabold leading-tight sm:text-5xl">{ka.home.title}</h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted">{ka.home.lead}</p>
          <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
            <ButtonLink href="/sign-up" full className="sm:w-auto">
              {ka.home.signUp}
            </ButtonLink>
            <ButtonLink href="/sign-in" variant="secondary" full className="sm:w-auto">
              {ka.home.signIn}
            </ButtonLink>
            <ButtonLink href="/join" variant="ghost" full className="sm:w-auto">
              {ka.home.joinByCode}
            </ButtonLink>
          </div>
        </div>
      </section>

      <section aria-labelledby="how">
        <h2 id="how" className="mb-4 text-xl font-bold">
          {ka.home.stepsTitle}
        </h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {ka.home.steps.map((step, i) => (
            <li key={step.title} className="rounded-xl border border-line bg-surface p-4">
              <span className="flex size-8 items-center justify-center bg-brand text-sm font-extrabold">{i + 1}</span>
              <h3 className="mt-3 font-bold">{step.title}</h3>
              <p className="mt-1 text-sm text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
