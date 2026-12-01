import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/server/auth/session";
import { getEventForViewer } from "@/server/events/service";
import { buildInviteQrSvg } from "@/server/qr";

/**
 * GET /events/{id}/qr — the event's invite QR code (SVG) for its members and for admins
 * (the organiser is not auto-joined but shares the code).
 * Encodes https://<this site>/j/{joinCode}; scanning it runs the normal invite flow.
 * ?download=1 serves it as an attachment.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const user = await getCurrentUser();
  if (!user) return notFound();
  const { id } = await params;
  const event = await getEventForViewer(user.id, id);
  if (!event) return notFound();

  const svg = buildInviteQrSvg(`${request.nextUrl.origin}/j/${event.joinCode}`);
  const headers: Record<string, string> = {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
  };
  if (request.nextUrl.searchParams.get("download") === "1") {
    headers["Content-Disposition"] = `attachment; filename="skillwill-santa-${event.joinCode}.svg"`;
  }
  return new Response(svg, { headers });
}
