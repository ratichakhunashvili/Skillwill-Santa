"use client";

import { useState, useTransition } from "react";
import { drawAction, redoDrawAction, removeParticipantAction } from "@/app/actions/santa";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FormError } from "@/components/ui/field";
import { MIN_PARTICIPANTS, type AdminOverview, type Result, type SantaError } from "@/contracts";
import { ka } from "@/i18n/ka";

type Participant = AdminOverview["participants"][number];
type Asking = { kind: "remove"; person: Participant } | { kind: "draw" } | { kind: "redo" } | null;

/** The organiser's only controls: remove someone, draw, redo. Nothing here knows who drew whom. */
export function AdminList({
  adminId,
  count,
  drawnAtText,
  participants,
}: {
  adminId: string;
  count: number;
  /** Null until the draw. */
  drawnAtText: string | null;
  participants: Participant[];
}) {
  const [asking, setAsking] = useState<Asking>(null);
  const [error, setError] = useState<SantaError | null>(null);
  const [pending, start] = useTransition();

  function ask(next: Asking) {
    setError(null);
    setAsking(next);
  }

  function confirm(run: () => Promise<Result>) {
    start(async () => {
      const res = await run();
      if (!res.ok) setError(res.error);
      setAsking(null);
    });
  }

  const name = asking?.kind === "remove" ? `${asking.person.firstName} ${asking.person.lastName}` : "";

  return (
    <div className="flex flex-col gap-4">
      {error ? <FormError>{ka.errors[error]}</FormError> : null}

      {drawnAtText ? (
        <Card tone="gold">
          <p className="text-base font-bold">{ka.admin.drawn(drawnAtText)}</p>
          <p className="mt-1 text-base">{ka.admin.drawnNote}</p>
          <Button variant="danger" className="mt-4" onClick={() => ask({ kind: "redo" })}>
            {ka.admin.redo}
          </Button>
        </Card>
      ) : (
        <>
          {participants.length === 0 ? (
            <p className="text-base text-muted">{ka.admin.empty}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {participants.map((p) => (
                <li key={p.userId}>
                  <Card pad={false} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="break-words text-base font-bold">
                        {p.firstName} {p.lastName}
                        {p.groupName ? <span className="font-normal"> · {p.groupName}</span> : null}
                      </p>
                      <p className="break-all text-base text-muted">{p.email}</p>
                      <p className="text-base text-muted">{p.hasWish ? ka.admin.hasWish : ka.admin.noWish}</p>
                    </div>
                    <Button variant="danger" size="sm" onClick={() => ask({ kind: "remove", person: p })}>
                      {ka.admin.remove}
                    </Button>
                  </Card>
                </li>
              ))}
            </ul>
          )}
          <Button full disabled={count < MIN_PARTICIPANTS} onClick={() => ask({ kind: "draw" })}>
            {ka.admin.draw}
          </Button>
          {count < MIN_PARTICIPANTS ? <p className="text-center text-base text-muted">{ka.errors.too_few}</p> : null}
        </>
      )}

      <ConfirmDialog
        open={asking?.kind === "remove"}
        title={ka.admin.removeTitle(name)}
        text={asking?.kind === "remove" && asking.person.userId === adminId ? ka.admin.removeSelfText : ka.admin.removeText}
        confirmLabel={ka.admin.remove}
        danger
        pending={pending}
        onCancel={() => ask(null)}
        onConfirm={() => {
          if (asking?.kind === "remove") confirm(() => removeParticipantAction(asking.person.userId));
        }}
      />
      <ConfirmDialog
        open={asking?.kind === "draw"}
        title={ka.admin.drawTitle}
        text={ka.admin.drawText(count)}
        confirmLabel={ka.admin.draw}
        pending={pending}
        onCancel={() => ask(null)}
        onConfirm={() => confirm(drawAction)}
      />
      <ConfirmDialog
        open={asking?.kind === "redo"}
        title={ka.admin.redoTitle}
        text={ka.admin.redoText}
        confirmLabel={ka.admin.redo}
        danger
        pending={pending}
        onCancel={() => ask(null)}
        onConfirm={() => confirm(redoDrawAction)}
      />
    </div>
  );
}
