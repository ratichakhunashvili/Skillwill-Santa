import { GoogleButton } from "@/components/auth/google-button";
import { NameForm } from "@/components/santa/name-form";
import { ParticipantCount } from "@/components/santa/participant-count";
import { RecipientCard } from "@/components/santa/recipient-card";
import { WishForm } from "@/components/santa/wish-form";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LogoStacked } from "@/components/ui/logo";
import type { Person, SessionUser } from "@/contracts";
import { ka } from "@/i18n/ka";
import { splitName } from "@/lib/names";
import { getCurrentUser } from "@/server/auth/session";
import { getEventInfo } from "@/server/santa/event";
import { countParticipants, getView } from "@/server/santa/participants";

const shell = "mx-auto flex max-w-md flex-col gap-5";

// Until the session is known, loading.tsx shows a skeleton: a signed-in person must never see the sign-in card.
export default async function Home() {
  const user = await getCurrentUser();
  if (!user) return <SignIn count={await countParticipants()} />;
  return user.isAdmin ? <Organiser /> : <Participant user={user} />;
}

/** Admins run the draw and are not in it, so they get no join form and no recipient. */
async function Organiser() {
  return (
    <div className={shell}>
      <Card tone="gold">
        <h1 className="break-words text-xl font-bold leading-7">{ka.home.organiser}</h1>
      </Card>
      <ParticipantCount count={await countParticipants()} />
      <ButtonLink href="/admin" full>
        {ka.nav.admin}
      </ButtonLink>
      <EventDetails />
    </div>
  );
}

async function Participant({ user }: { user: SessionUser }) {
  const view = await getView(user.id);

  if (view.state === "removed") return <Notice text={ka.home.removed} />;
  if (view.state === "closed") return <Notice text={ka.home.closed} />;

  if (view.state === "not_joined") {
    return (
      <div className={shell}>
        <h1 className="break-words text-[2rem] font-bold leading-10">{ka.name.title}</h1>
        <ParticipantCount count={await countParticipants()} />
        <EventDetails />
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
        </Card>
      )}
      <ParticipantCount count={view.count} />
      <EventDetails />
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

/** Budget and dates, as the admin last saved them; empty lines are not shown. */
async function EventDetails() {
  const info = await getEventInfo();
  const rows = [
    [ka.info.budget, info.budget],
    [ka.info.exchangeDate, info.drawDay],
    [ka.info.handOver, info.handOver],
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

function SignIn({ count }: { count: number }) {
  return (
    <div className={shell}>
      <Card tone="blush" className="flex flex-col items-center text-center">
        <LogoStacked width={264} />
        <h1 className="mt-4 break-words text-[2rem] font-bold leading-10">{ka.home.campaign}</h1>
        <p className="mt-2 text-base">{ka.home.lead}</p>
      </Card>
      <GoogleButton />
      <ParticipantCount count={count} />
    </div>
  );
}
