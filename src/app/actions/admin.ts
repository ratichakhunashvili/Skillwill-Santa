"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { getCurrentUser } from "@/server/auth/session";
import { approveAllReady, approveGift, retryGiftEmail } from "@/server/draw/assignment";
import { drainEmailQueue } from "@/server/email/outbox";
import { isUuid } from "@/server/events/validate";
import type { ActionResult, EmailStatus, UUID } from "@/contracts";

// Admin dashboard actions. The session is re-read here and the services re-check the admins table inside
// their own transaction. "email_failed" means the approval is saved but the email was not sent: the dashboard
// is refreshed either way so the row shows its new status and a retry button.

type EmailResult = ActionResult<{ emailStatus: EmailStatus }>;

async function adminAction(name: string, eventId: UUID, run: (adminId: string) => Promise<EmailResult>): Promise<EmailResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  if (!user.isAdmin) return { ok: false, error: "forbidden" };
  try {
    const res = await run(user.id);
    if (res.ok || res.error === "email_failed") {
      revalidatePath("/admin");
      revalidatePath(`/events/${eventId}`);
    }
    return res;
  } catch (err) {
    console.error(`[admin] ${name} failed`, { code: (err as { code?: string })?.code ?? "unknown" });
    return { ok: false, error: "unknown" };
  }
}

export async function approveGiftAction(eventId: UUID, giverId: UUID): Promise<EmailResult> {
  return adminAction("approve", eventId, (adminId) => approveGift(adminId, eventId, giverId));
}

export async function retryGiftEmailAction(eventId: UUID, giverId: UUID): Promise<EmailResult> {
  return adminAction("retry email", eventId, (adminId) => retryGiftEmail(adminId, eventId, giverId));
}

// Bulk actions for big events. Delivery never happens inside the request: a provider takes about 2 messages a
// second, so the emails are sent in the background (after the response) for up to 4 minutes; whatever is left
// stays queued and the admin presses "send waiting emails" again.
const DRAIN_BUDGET_MS = 240_000;

export async function approveAllReadyAction(eventId: UUID): Promise<ActionResult<{ approved: number }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  if (!user.isAdmin) return { ok: false, error: "forbidden" };
  try {
    const res = await approveAllReady(user.id, eventId);
    if (res.ok) {
      revalidatePath("/admin");
      revalidatePath(`/admin/events/${eventId}`);
      revalidatePath(`/events/${eventId}`);
      if (res.data.approved > 0) {
        after(() => drainEmailQueue({ eventId, mode: "first", budgetMs: DRAIN_BUDGET_MS }));
      }
    }
    return res;
  } catch (err) {
    console.error("[admin] approve all failed", { code: (err as { code?: string })?.code ?? "unknown" });
    return { ok: false, error: "unknown" };
  }
}

/** Starts (in the background) sending every waiting, failed or unsent email of the event. */
export async function sendWaitingEmailsAction(eventId: UUID): Promise<ActionResult<{ started: true }>> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "unauthenticated" };
  if (!user.isAdmin) return { ok: false, error: "forbidden" };
  if (!isUuid(eventId)) return { ok: false, error: "not_found" };
  after(() => drainEmailQueue({ eventId: eventId.toLowerCase(), mode: "retry", budgetMs: DRAIN_BUDGET_MS }));
  revalidatePath(`/admin/events/${eventId}`);
  return { ok: true, data: { started: true } };
}
