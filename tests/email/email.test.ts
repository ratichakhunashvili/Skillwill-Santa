import { afterEach, describe, expect, it, vi } from "vitest";
import { RESEND_ENDPOINT, sendViaResend, type OutgoingEmail } from "@/server/email/resend";
import { escapeHtml, giftReadyEmail } from "@/server/email/templates";
import { toEmailStatus } from "@/server/email/outbox";

afterEach(() => vi.unstubAllGlobals());

const email: OutgoingEmail = {
  from: "Skillwill Santa <santa@skillwill.edu.ge>",
  to: "nino@example.com",
  subject: "შენი საჩუქარი მზადაა",
  text: "ტექსტი",
  html: "<p>ტექსტი</p>",
  idempotencyKey: "gift_ready/00000000-0000-0000-0000-000000000001",
};

describe("Resend transport", () => {
  it("POSTs the message with bearer auth and the idempotency key, returning the provider id", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: "em_1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await sendViaResend("re_key", email)).toEqual({ ok: true, providerId: "em_1" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(RESEND_ENDPOINT);
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer re_key",
      "Content-Type": "application/json",
      "Idempotency-Key": email.idempotencyKey,
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(String(init.body))).toEqual({
      from: email.from,
      to: ["nino@example.com"],
      subject: email.subject,
      text: email.text,
      html: email.html,
    });
  });

  it("turns an API error into { ok: false } with the status, name and message", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ statusCode: 422, name: "validation_error", message: "Invalid `to` field." }), {
          status: 422,
        }),
      ),
    );
    const res = await sendViaResend("re_key", email);
    expect(res).toEqual({ ok: false, httpStatus: 422, error: "HTTP 422 · validation_error · Invalid `to` field." });
  });

  it("handles non-JSON error bodies, network errors and a 2xx without an id without throwing", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("bad gateway", { status: 502 })));
    expect(await sendViaResend("re_key", email)).toEqual({ ok: false, httpStatus: 502, error: "HTTP 502" });

    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("fetch failed"))));
    expect(await sendViaResend("re_key", email)).toEqual({ ok: false, httpStatus: null, error: "network error (TypeError)" });

    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    const noId = await sendViaResend("re_key", email);
    expect(noId.ok).toBe(false);
  });

  it("gives up after the timeout", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init.signal!.addEventListener("abort", () => reject(init.signal!.reason));
          }),
      ),
    );
    expect(await sendViaResend("re_key", email, { timeoutMs: 50 })).toEqual({
      ok: false,
      httpStatus: null,
      error: "timeout",
    });
  });
});

describe("gift-ready email template", () => {
  it("is Georgian, names the event and pickup note, escapes everything and has no images", () => {
    const m = giftReadyEmail({
      recipientName: "ნინო <script>",
      eventName: "საახალწლო\nწვეულება <b>",
      pickupNote: "მე-2 სართული\nმისაღები & ოთახი 5",
      eventUrl: "https://santa.example.ge/events/1",
    });
    expect(m.subject).toBe("შენი საჩუქარი მზადაა — „საახალწლო წვეულება <b>“");
    expect(m.subject).not.toMatch(/[\r\n]/);
    expect(m.text).toContain("გამარჯობა, ნინო <script>!");
    expect(m.text).toContain("„საახალწლო წვეულება <b>“");
    expect(m.text).toContain("მე-2 სართული\nმისაღები & ოთახი 5");
    expect(m.html).toContain('<html lang="ka">');
    expect(m.html).toContain("ნინო &lt;script&gt;");
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("მე-2 სართული<br>მისაღები &amp; ოთახი 5");
    expect(m.html).not.toMatch(/<img|<script|tracking|utm_/i);
  });

  it("says the organiser will tell where to collect when there is no pickup note, and drops unsafe links", () => {
    const m = giftReadyEmail({ recipientName: null, eventName: "ღონისძიება", pickupNote: null, eventUrl: "javascript:alert(1)" });
    expect(m.text).toContain("ორგანიზატორი შეგატყობინებს");
    expect(m.text.startsWith("გამარჯობა!")).toBe(true);
    expect(m.html).not.toContain("javascript:");
    expect(m.html).not.toContain("<a ");
  });

  it("escapeHtml covers the five special characters", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
});

describe("outbox status mapping", () => {
  it("shows an in-flight send as queued and a missing row as none", () => {
    expect(toEmailStatus("sending")).toBe("queued");
    expect(toEmailStatus("queued")).toBe("queued");
    expect(toEmailStatus("sent")).toBe("sent");
    expect(toEmailStatus("failed")).toBe("failed");
    expect(toEmailStatus("skipped_no_provider")).toBe("skipped_no_provider");
    expect(toEmailStatus(null)).toBe("none");
  });
});
