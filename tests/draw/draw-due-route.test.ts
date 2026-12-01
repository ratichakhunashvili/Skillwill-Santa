import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { POST } from "@/app/api/internal/draw-due/route";

const SECRET = "test-cron-secret-0123456789abcdef";
let saved: string | undefined;

beforeAll(() => {
  saved = process.env.CRON_SECRET;
  process.env.CRON_SECRET = SECRET;
});
afterAll(() => {
  if (saved === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = saved;
});

function req(authorization?: string): Request {
  return new Request("http://localhost/api/internal/draw-due", {
    method: "POST",
    headers: authorization ? { authorization } : {},
  });
}

describe("POST /api/internal/draw-due", () => {
  it("rejects requests without the bearer CRON_SECRET", async () => {
    for (const auth of [undefined, "Bearer wrong", `Bearer ${SECRET}x`, SECRET, `bearer ${SECRET}`]) {
      const res = await POST(req(auth));
      expect(res.status).toBe(401);
    }
  });

  it("refuses everything when CRON_SECRET is not configured", async () => {
    delete process.env.CRON_SECRET;
    try {
      expect((await POST(req("Bearer "))).status).toBe(401);
      expect((await POST(req("Bearer undefined"))).status).toBe(401);
    } finally {
      process.env.CRON_SECRET = SECRET;
    }
  });

  it("runs due draws and answers with counts only", async () => {
    const res = await POST(req(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(["cancelled", "drawn", "failed", "processed"]);
    for (const v of Object.values(body)) expect(typeof v).toBe("number");
  });
});
