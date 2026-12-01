"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { joinEventAction } from "@/app/actions/events";
import { consumeJoinIntent } from "@/lib/next-path";
import { joinErrorMessage } from "./messages";
import { errorClass, primaryButton } from "./styles";

/**
 * Joins the event for the signed-in user. With `auto` (the person just came back from sign-up or sign-in) it joins
 * once on mount; otherwise it waits for a click. joinEvent is idempotent, so a repeat never takes a second seat.
 */
export function JoinInvite({ code, auto }: { code: string; auto: boolean }) {
  const router = useRouter();
  const started = useRef(false);
  const [pending, setPending] = useState(auto);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    setPending(true);
    setError(null);
    try {
      const result = await joinEventAction(code);
      if (result.ok) {
        router.replace(`/events/${result.data.eventId}`);
        return;
      }
      setError(joinErrorMessage(result.error));
    } catch {
      setError(joinErrorMessage("unknown"));
    }
    setPending(false);
  }

  // Syncs once with sessionStorage after mount (it cannot be read during the server render), so this
  // effect intentionally sets state: it either starts the join or reveals the join button.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!auto || started.current) return;
    started.current = true;
    // `?auto=1` alone is not enough: someone could send that link to enrol a colleague silently.
    // Auto-join only when this tab just came back from our own sign-in/up for this code.
    if (consumeJoinIntent(code)) {
      void join();
    } else {
      setPending(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);
  /* eslint-enable react-hooks/set-state-in-effect */

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <p role="alert" className={errorClass}>
          {error}
        </p>
      ) : null}
      {auto && pending ? (
        <p className="text-center text-base text-muted" aria-live="polite">
          უერთდები ღონისძიებას...
        </p>
      ) : (
        <button type="button" onClick={join} disabled={pending} className={primaryButton}>
          {error ? "სცადე თავიდან" : "შეუერთდი ღონისძიებას"}
        </button>
      )}
    </div>
  );
}
