import { Suspense } from "react";
import { GoogleButton } from "@/components/auth/google-button";
import { NameForm } from "@/components/santa/name-form";
import { RecipientCard } from "@/components/santa/recipient-card";
import { WishForm } from "@/components/santa/wish-form";
import { Card } from "@/components/ui/card";
import { LogoStacked } from "@/components/ui/logo";
import { EVENT_INFO } from "@/config";
import type { Person, SessionUser } from "@/contracts";
import { ka } from "@/i18n/ka";
import { splitName } from "@/lib/names";
import { getCurrentUser } from "@/server/auth/session";
import { getView } from "@/server/santa/participants";

export default function Home() {
  // The session check streams in; signed-out visitors and the static shell see the same sign-in card.
  return (
    <Suspense fallback={<SignIn />}>
      <HomeContent />
    </Suspense>
  );
}

const shell = "mx-auto flex max-w-md flex-col gap-5";

async function HomeContent() {
  const user = await getCurrentUser();
  return user ? <Participant user={user} /> : <SignIn />;
}

async function Participant({ user }: { user: SessionUser }) {
  const view = await getView(user.id);

  if (view.state === "removed") return <Notice text={ka.home.removed} />;
  if (view.state === "closed") return <Notice text={ka.home.closed} />;

  if (view.state === "not_joined") {
    return (
      <div className={shell}>
        <h1 className="break-words text-[2rem] font-bold leading-10">{ka.name.title}</h1>
        <EventInfo />
        <Card>
          <NameForm mode="join" initial={{ ...splitName(user.name), groupName: "" }} />
        </Card>
      </div>
    );
  }

  return (
    <div className={shell}>
      {view.state === "drawn" ? (
        <>
          <h1 className="sr-only">{ka.drawn.youBuyFor}</h1>
          <RecipientCard person={view.recipient} />
        </>
      ) : (
        <Card tone="gold">
          <h1 className="break-words text-xl font-bold leading-7">{ka.waiting.title}</h1>
          <p className="mt-1 text-base">{ka.waiting.count(view.count)}</p>
        </Card>
      )}
      <EventInfo />
      <Card>
        <WishForm wish={view.me.wish} />
      </Card>
      {view.state === "waiting" ? <EditName me={view.me} /> : null}
    </div>
  );
}

function EditName({ me }: { me: Person }) {
  return (
    <Card>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center text-base font-bold">
          {me.firstName} {me.lastName} · {ka.name.edit}
        </summary>
        <div className="mt-4">
          <NameForm mode="update" initial={{ firstName: me.firstName, lastName: me.lastName, groupName: me.groupName ?? "" }} />
        </div>
      </details>
    </Card>
  );
}

/** Budget, date and hand-over place from src/config.ts; empty lines are not shown. */
function EventInfo() {
  const rows = [
    [ka.info.budget, EVENT_INFO.budget],
    [ka.info.exchangeDate, EVENT_INFO.exchangeDate],
    [ka.info.handOver, EVENT_INFO.handOver],
  ].filter(([, value]) => value);
  if (rows.length === 0) return null;
  return (
    <Card>
      <dl className="space-y-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-4">
            <dt className="text-base text-muted">{label}</dt>
            <dd className="text-base font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <div className={shell}>
      <Card tone="blush">
        <h1 className="break-words text-xl font-bold leading-7">{text}</h1>
      </Card>
    </div>
  );
}

function SignIn() {
  return (
    <div className={shell}>
      <Card tone="blush" className="flex flex-col items-center text-center">
        <LogoStacked width={264} />
        <h1 className="mt-4 break-words text-[2rem] font-bold leading-10">{ka.home.campaign}</h1>
        <p className="mt-2 text-base">{ka.home.lead}</p>
      </Card>
      <GoogleButton />
    </div>
  );
}
