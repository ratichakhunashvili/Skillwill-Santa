// End-to-end acceptance journeys on a 375x812 phone viewport.
// Test accounts are generated per run (random emails at example.com, random password) on the
// Neon "dev" branch auth; nothing here is a real credential.
import { test, expect, type Browser, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { Client } from "pg";

const RUN = randomBytes(3).toString("hex");
const PASSWORD = `e2e-${randomBytes(9).toString("base64url")}`;
const CRON_SECRET = process.env.CRON_SECRET ?? "";

async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const c = new Client({ connectionString: process.env.E2E_DATABASE_URL ?? process.env.DATABASE_URL });
  await c.connect();
  try {
    return (await c.query(text, params)).rows as T[];
  } finally {
    await c.end();
  }
}

type User = { name: string; email: string; page: Page; id?: string };

async function newUser(browser: Browser, who: string): Promise<User> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  return { name: `${who} ${RUN}`, email: `santa-e2e-${RUN}-${who.toLowerCase()}@example.com`, page };
}

async function fillSignUp(u: User) {
  await u.page.locator("#name").fill(u.name);
  await u.page.locator("#email").fill(u.email);
  await u.page.locator("#password").fill(PASSWORD);
  await u.page.locator('button[type="submit"]').click();
}

async function fillSignIn(u: User) {
  await u.page.locator("#email").fill(u.email);
  await u.page.locator("#password").fill(PASSWORD);
  await u.page.locator('button[type="submit"]').click();
}

async function userId(u: User): Promise<string> {
  if (u.id) return u.id;
  const rows = await sql<{ id: string }>(`select id from neon_auth."user" where email = $1`, [u.email]);
  u.id = rows[0].id;
  return u.id;
}

function tbilisiLocal(msFromNow: number): string {
  return new Date(Date.now() + msFromNow + 4 * 3600_000).toISOString().slice(0, 16);
}

async function createEvent(host: User, name: string, capacity: number): Promise<{ id: string; code: string }> {
  await host.page.goto("/events/new");
  await host.page.locator("#ev-name").fill(name);
  await host.page.locator("#ev-budget").fill("50");
  await host.page.locator("#ev-capacity").fill(String(capacity));
  await host.page.locator("#ev-draw").fill(tbilisiLocal(2 * 86400_000));
  await host.page.locator("#ev-exchange").fill(tbilisiLocal(3 * 86400_000).slice(0, 10));
  await host.page.locator('button[type="submit"]').click();
  await host.page.waitForURL(/\/events\/[0-9a-f-]{36}$/);
  const id = host.page.url().split("/").pop()!;
  const [{ join_code }] = await sql<{ join_code: string }>("select join_code from events where id = $1", [id]);
  return { id, code: join_code };
}

// Wording from the Skillwill Santa brandbook (old wording kept as a fallback).
const EMPTY_OTHER_WISHLIST = /ჯერ (სურვილები არ დაუმატებია|არაფერი დაუმატებია)/;
const JOIN_BUTTON = /^შეუერთდი/;

/** Signed-in user opens a shared invite link and taps join (no silent auto-join without a sign-in round trip). */
async function joinViaInvite(u: User, code: string, eventId: string) {
  await u.page.goto(`/j/${code}?auto=1`);
  await u.page.getByRole("button", { name: JOIN_BUTTON }).click();
  await u.page.waitForURL(new RegExp(`/events/${eventId}$`));
}

async function memberCount(eventId: string): Promise<number> {
  const [{ n }] = await sql<{ n: number }>("select count(*)::int n from event_members where event_id = $1", [eventId]);
  return n;
}

async function receiverOf(eventId: string, giver: User): Promise<string> {
  const rows = await sql<{ display_name: string }>(
    `select p.display_name from assignments a join profiles p on p.user_id = a.receiver_id
      where a.event_id = $1 and a.giver_id = $2`,
    [eventId, await userId(giver)],
  );
  return rows[0]?.display_name;
}

async function drawNow(host: User, eventId: string) {
  await host.page.goto(`/events/${eventId}`);
  await host.page.getByRole("button", { name: "წილისყრა ახლავე" }).click();
  await host.page.getByRole("button", { name: "დიახ, ჩავატაროთ" }).click();
  await expect(host.page.getByTestId("recipient-name")).toBeVisible();
}

test.describe.serial("Skillwill Secret Santa acceptance", () => {
  let host: User, b: User, c: User, d: User;
  let ev1: { id: string; code: string };

  test("phone journey: sign-up, create event, invite return via sign-up and sign-in, wishlist, draw", async ({ browser }) => {
    host = await newUser(browser, "Host");
    b = await newUser(browser, "Bela");
    c = await newUser(browser, "Ciala");

    // Host registers from the landing page and creates an event.
    await host.page.goto("/sign-up");
    await fillSignUp(host);
    await host.page.waitForURL(/\/events$/);
    ev1 = await createEvent(host, `საახალწლო ${RUN}`, 10);
    expect(await memberCount(ev1.id)).toBe(1);

    // The event has its own QR invite: an SVG for members that encodes this event's /j/{code} link.
    const qr = await host.page.request.get(`/events/${ev1.id}/qr`);
    expect(qr.status()).toBe(200);
    expect(qr.headers()["content-type"]).toContain("image/svg+xml");
    await host.page.addScriptTag({ path: "node_modules/jsqr/dist/jsQR.js" });
    const decoded = await host.page.evaluate(async (svg) => {
      const img = new Image();
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
      await img.decode();
      const c = document.createElement("canvas");
      c.width = c.height = 240;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0, 240, 240);
      const data = ctx.getImageData(0, 0, 240, 240);
      const jsQR = (window as unknown as { jsQR: (d: Uint8ClampedArray, w: number, h: number) => { data: string } | null }).jsQR;
      return jsQR(data.data, 240, 240)?.data ?? null;
    }, await qr.text());
    expect(decoded).toBe(new URL(`/j/${ev1.code}`, host.page.url()).toString());
    expect(await qr.text()).toContain("#DE2937"); // Skillwill Santa parcel in the centre
    // Not for signed-out visitors (redirected to sign-in) ...
    const anon = await b.page.request.get(`/events/${ev1.id}/qr`, { maxRedirects: 0 });
    expect(anon.status()).not.toBe(200);

    // B opens the invite signed out, registers, and lands back in the same event (joined).
    await b.page.goto(`/j/${ev1.code}`);
    await expect(b.page.getByText(`საახალწლო ${RUN}`)).toBeVisible();
    await b.page.locator('a[href^="/sign-up?next="]').click();
    await fillSignUp(b);
    await b.page.waitForURL(new RegExp(`/events/${ev1.id}$`));
    expect(await memberCount(ev1.id)).toBe(2);

    // Opening the invite again never takes a second seat.
    await b.page.goto(`/j/${ev1.code}?auto=1`);
    await b.page.waitForURL(new RegExp(`/events/${ev1.id}$`));
    expect(await memberCount(ev1.id)).toBe(2);

    // B adds a gift idea with a product link.
    await b.page.goto("/wishlist");
    await expect(b.page.getByText("შენი სურვილების ნახვა ყველა რეგისტრირებულ მომხმარებელს შეუძლია.")).toBeVisible();
    await b.page.locator("#new-item-name").fill("სათამაშო მატარებელი");
    await b.page.locator("#new-item-url").fill("https://example.com/train");
    await b.page.locator("#new-item-price").fill("45");
    await b.page.getByRole("button", { name: "დამატება" }).click();
    await expect(b.page.getByText("სათამაშო მატარებელი")).toBeVisible();
    await b.page.screenshot({ path: "test-results/screens/2-wishlist-owner.png", fullPage: true });

    // C already has an account: registers elsewhere, signs out, then returns via the invite + sign-in.
    await c.page.goto("/sign-up");
    await fillSignUp(c);
    await c.page.waitForURL(/\/events$/);
    await c.page.context().clearCookies();
    await c.page.goto(`/j/${ev1.code}`);
    await c.page.locator('a[href^="/sign-in?next="]').click();
    await fillSignIn(c);
    await c.page.waitForURL(new RegExp(`/events/${ev1.id}$`));
    expect(await memberCount(ev1.id)).toBe(3);
    await c.page.goto(`/events/${ev1.id}`); await c.page.screenshot({ path: "test-results/screens/1-event-open.png", fullPage: true });

    // Before the draw the event shows budget, exchange date and draw time.
    await c.page.goto(`/events/${ev1.id}`);
    await expect(c.page.getByText("50 ₾").first()).toBeVisible();
    await expect(c.page.getByText("ველოდებით წილისყრას").first()).toBeVisible();
    await expect(c.page.getByText("გაცვლის დღე").first()).toBeVisible();
    // The QR invite is on the open event page.
    await expect(c.page.locator(`img[src="/events/${ev1.id}/qr"]`)).toBeVisible();

    // Host draws now; each member sees exactly the recipient stored for them.
    await drawNow(host, ev1.id);
    await host.page.screenshot({ path: "test-results/screens/3-event-drawn.png", fullPage: true });
    for (const u of [host, b, c]) {
      await u.page.goto(`/events/${ev1.id}`);
      const shown = (await u.page.getByTestId("recipient-name").innerText()).trim();
      expect(shown).toBe(await receiverOf(ev1.id, u));
      expect(shown).not.toBe(u.name);
      // Recipient, budget and exchange date are on screen without scrolling.
      const box = await u.page.getByTestId("recipient-name").boundingBox();
      expect(box!.y + box!.height).toBeLessThan(812);
      if (shown === b.name) {
        await expect(u.page.getByRole("link", { name: /სათამაშო მატარებელი|პროდუქტის ნახვა/ }).first()).toHaveAttribute(
          "href",
          "https://example.com/train",
        );
      } else {
        // Empty wishlist: the name is still shown.
        await expect(u.page.getByText(EMPTY_OTHER_WISHLIST)).toBeVisible();
      }
    }
  });

  test("revisiting an assignment after signing out", async () => {
    const expected = await receiverOf(ev1.id, b);
    await b.page.context().clearCookies();
    await b.page.goto(`/events/${ev1.id}`);
    await b.page.waitForURL(/\/sign-in/);
    await fillSignIn(b);
    await b.page.waitForURL(new RegExp(`/events/${ev1.id}$`));
    await expect(b.page.getByTestId("recipient-name")).toHaveText(expected);
  });

  test("host cannot read another giver's assignment", async () => {
    await host.page.goto(`/events/${ev1.id}`);
    const html = await host.page.content();
    const own = await receiverOf(ev1.id, host);
    await expect(host.page.getByTestId("recipient-name")).toHaveText(own);
    // Only one recipient card on the page, and no pairing data in the payload.
    await expect(host.page.getByTestId("recipient-name")).toHaveCount(1);
    expect(html).not.toMatch(/receiver_?[iI]d|giver_?[iI]d/);
    // There is no route that takes a giver id. An event the host is not a member of shows the
    // not-found screen (streamed pages keep HTTP 200) and no recipient.
    const other = await createEvent(b, `სხვისი ${RUN}`, 5);
    // ... and not for signed-in non-members.
    expect((await host.page.request.get(`/events/${other.id}/qr`)).status()).toBe(404);
    for (const path of [`/events/${other.id}`, `/events/00000000-0000-4000-8000-000000000000`]) {
      await host.page.goto(path);
      await expect(host.page.getByText("გვერდი ვერ მოიძებნა")).toBeVisible();
      await expect(host.page.getByTestId("recipient-name")).toHaveCount(0);
    }
  });

  test("two events show their own recipients", async ({ browser }) => {
    d = await newUser(browser, "Dato");
    await d.page.goto("/sign-up");
    await fillSignUp(d);
    await d.page.waitForURL(/\/events$/);
    const ev2 = await createEvent(host, `მეორე ${RUN}`, 10);
    for (const u of [b, c, d]) await joinViaInvite(u, ev2.code, ev2.id);
    await drawNow(host, ev2.id);
    for (const [ev, u] of [[ev1, b], [ev2, b], [ev1, c], [ev2, c]] as const) {
      await u.page.goto(`/events/${ev.id}`);
      await expect(u.page.getByTestId("recipient-name")).toHaveText(await receiverOf(ev.id, u));
    }
    await b.page.goto("/events");
    await expect(b.page.getByText(await receiverOf(ev1.id, b)).first()).toBeVisible();
    await expect(b.page.getByText(await receiverOf(ev2.id, b)).first()).toBeVisible();
  });

  test("two users claiming the last seat", async ({ browser }) => {
    const ev3 = await createEvent(host, `ბოლო ადგილი ${RUN}`, 3);
    await joinViaInvite(b, ev3.code, ev3.id); // 2 of 3
    const e = await newUser(browser, "Eka");
    await e.page.goto("/sign-up");
    await fillSignUp(e);
    await e.page.waitForURL(/\/events$/);
    await Promise.all([c.page.goto(`/j/${ev3.code}`), e.page.goto(`/j/${ev3.code}`)]);
    await Promise.all([
      c.page.getByRole("button", { name: JOIN_BUTTON }).click(),
      e.page.getByRole("button", { name: JOIN_BUTTON }).click(),
    ]);
    await expect
      .poll(async () => {
        const urls = [c.page.url(), e.page.url()];
        return urls.filter((u) => u.includes(`/events/${ev3.id}`)).length;
      })
      .toBe(1);
    expect(await memberCount(ev3.id)).toBe(3);
    const loser = c.page.url().includes(`/events/${ev3.id}`) ? e : c;
    await expect(loser.page.getByText(/დაკავებულია|შევსებულია/)).toBeVisible();
  });

  test("a late join before the delayed worker runs is rejected", async ({ browser }) => {
    const ev4 = await createEvent(host, `დაგვიანებული ${RUN}`, 10);
    await joinViaInvite(b, ev4.code, ev4.id);
    await joinViaInvite(c, ev4.code, ev4.id);
    // The cutoff passes; no scheduled run and no page load has drawn yet.
    await sql("update events set draw_at = now() - interval '1 minute' where id = $1", [ev4.id]);
    const f = await newUser(browser, "Fikria");
    // Signed out: the invite says joining is over and offers no sign-up-and-join path.
    await f.page.goto(`/j/${ev4.code}`);
    await expect(f.page.getByText(/შეერთება აღარ შეიძლება|ვადა გავიდა/).first()).toBeVisible();
    await expect(f.page.locator('a[href^="/sign-up?next="]')).toHaveCount(0);
    // Signed in, even with auto-join requested: still rejected, no seat taken.
    await f.page.goto("/sign-up");
    await fillSignUp(f);
    await f.page.waitForURL(/\/events$/);
    await f.page.goto(`/j/${ev4.code}?auto=1`);
    await expect(f.page.getByText(/შეერთება აღარ შეიძლება|ვადა გავიდა/).first()).toBeVisible();
    await expect(f.page.getByRole("button", { name: JOIN_BUTTON })).toHaveCount(0);
    expect(await memberCount(ev4.id)).toBe(3);
    // The next member page load performs the overdue draw (lazy trigger).
    await b.page.goto(`/events/${ev4.id}`);
    await expect(b.page.getByTestId("recipient-name")).toHaveText(await receiverOf(ev4.id, b));
  });

  test("manual and scheduled draws firing together keep one result", async ({ request }) => {
    test.skip(!CRON_SECRET, "CRON_SECRET not set");
    const ev5 = await createEvent(host, `ერთდროული ${RUN}`, 10);
    for (const u of [b, c, d]) await joinViaInvite(u, ev5.code, ev5.id);
    await host.page.goto(`/events/${ev5.id}`); // open before the cutoff passes
    await host.page.getByRole("button", { name: "წილისყრა ახლავე" }).click();
    await sql("update events set draw_at = now() - interval '1 second' where id = $1", [ev5.id]);
    const cron = () =>
      request.post("/api/internal/draw-due", { headers: { authorization: `Bearer ${CRON_SECRET}` } });
    const [, r1, r2] = await Promise.all([
      host.page.getByRole("button", { name: "დიახ, ჩავატაროთ" }).click(),
      cron(),
      cron(),
    ]);
    expect(r1.status()).toBe(200);
    expect(r2.status()).toBe(200);
    const before = await sql("select giver_id, receiver_id from assignments where event_id = $1 order by giver_id", [ev5.id]);
    expect(before).toHaveLength(4);
    await cron(); // a retried schedule
    const after = await sql("select giver_id, receiver_id from assignments where event_id = $1 order by giver_id", [ev5.id]);
    expect(after).toEqual(before);
    const unauth = await request.post("/api/internal/draw-due");
    expect(unauth.status()).toBe(401);
  });
});
