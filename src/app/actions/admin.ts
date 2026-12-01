"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/server/auth/session";
import { approveGift, retryGiftEmail } from "@/server/draw/assignment";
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
