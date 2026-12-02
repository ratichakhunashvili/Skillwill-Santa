// End-to-end acceptance journeys (v2) on a 375x812 phone viewport.
// Test accounts are generated per run (random emails at example.com, random password) on the
// Neon "dev" branch auth; nothing here is a real credential. The test admin is granted via SQL on dev.
import { test, expect, type Browser, type Page } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { Client } from "pg";

const RUN = randomBytes(3).toString("hex");
const PASSWORD = `e2e-${randomBytes(9).toString("base64url")}`;
const CRON_SECRET = process.env.CRON_SECRET ?? "";
const JOIN_BUTTON = /^შეუერთდი/;
const EMPTY_OTHER_WISHLIST = "ჯერ სურვილები არ დაუმატებია.";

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

async function signUpDirect(u: User) {
  await u.page.goto("/sign-up");
  await fillSignUp(u);
  await u.page.waitForURL(/\/events$/);
}

async function userId(u: User): Promise<string> {
  if (u.id) return u.id;
  const rows = await sql<{ id: string }>(`select id from neon_auth."user" where email = $1`, [u.email]);
  u.id = rows[0].id;
  return u.id;
}

async function aliasOf(u: User): Promise<string> {
  const [{ alias }] = await sql<{ alias: string }>("select alias from profiles where user_id = $1", [await userId(u)]);
  return alias;
}

function tbilisiLocal(msFromNow: number): string {
  return new Date(Date.now() + msFromNow + 4 * 3600_000).toISOString().slice(0, 16);
}

async function createEvent(admin: User, name: string, capacity: number, pickup = ""): Promise<{ id: string; code: string }> {
  await admin.page.goto("/events/new");
  await admin.page.locator("#ev-name").fill(name);
  await admin.page.locator("#ev-budget").fill("50");
  await admin.page.locator("#ev-capacity").fill(String(capacity));
  await admin.page.locator("#ev-draw").fill(tbilisiLocal(2 * 86400_000));
  await admin.page.locator("#ev-exchange").fill(tbilisiLocal(3 * 86400_000).slice(0, 10));
  if (pickup) await admin.page.locator("#ev-pickup").fill(pickup);
  await admin.page.locator('button[type="submit"]').click();
  await admin.page.waitForURL(/\/events\/[0-9a-f-]{36}$/);
  const id = admin.page.url().split("/").pop()!;
  const [{ join_code }] = await sql<{ join_code: string }>("select join_code from events where id = $1", [id]);
  return { id, code: join_code };
}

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

/** The alias of the person `giver` must gift in `eventId` (read straight from the DB for comparison). */
async function receiverAliasOf(eventId: string, giver: User): Promise<string> {
  const rows = await sql<{ alias: string }>(
    `select p.alias from assignments a join profiles p on p.user_id = a.receiver_id
      where a.event_id = $1 and a.giver_id = $2`,
    [eventId, await userId(giver)],
  );
  return rows[0]?.alias;
}

async function drawNow(admin: User, eventId: string) {
  await admin.page.goto(`/events/${eventId}`);
  await admin.page.getByRole("button", { name: "წილისყრის ჩატარება ახლავე" }).click();
  await admin.page.getByRole("button", { name: "დიახ, ჩავატაროთ" }).click();
  await expect(admin.page.getByText("წილისყრა დასრულდა").first()).toBeVisible();
}

async function decodeQr(page: Page, svg: string): Promise<string | null> {
  await page.addScriptTag({ path: "node_modules/jsqr/dist/jsQR.js" });
  return page.evaluate(async (s) => {
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
    await img.decode();
    const c = document.createElement("canvas");
    c.width = c.height = 240;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0, 240, 240);
    const d = ctx.getImageData(0, 0, 240, 240);
    const jsQR = (window as unknown as { jsQR: (a: Uint8ClampedArray, w: number, h: number) => { data: string } | null }).jsQR;
    return jsQR(d.data, 240, 240)?.data ?? null;
  }, svg);
}

test.describe.serial("Skillwill Santa v2 acceptance", () => {
  let admin: User, b: User, c: User, d: User;
  let ev1: { id: string; code: string };

  test("phone journey: admin creates, members join via invite (sign-up and sign-in), anonymous names, wishlist, draw", async ({ browser }) => {
    admin = await newUser(browser, "Admin");
    b = await newUser(browser, "Bela");
    c = await newUser(browser, "Ciala");

    // A normal user cannot create events.
    await signUpDirect(admin);
    await admin.page.goto("/events/new");
    await expect(admin.page.getByText("გვერდი ვერ მოიძებნა")).toBeVisible();

    // Grant admin by user id (never by email), then create an event with a pickup note.
    await sql("insert into admins (user_id) values ($1) on conflict do nothing", [await userId(admin)]);
    ev1 = await createEvent(admin, `საახალწლო ${RUN}`, 10, "მე-2 სართული, ოთახი 204");
    expect(await memberCount(ev1.id)).toBe(0); // the admin host is not auto-joined

    // The event's QR invite decodes to this event's /j/{code} link, for the admin.
    const qr = await admin.page.request.get(`/events/${ev1.id}/qr`);
    expect(qr.status()).toBe(200);
    expect(await decodeQr(admin.page, await qr.text())).toBe(new URL(`/j/${ev1.code}`, admin.page.url()).toString());

    // B opens the invite signed out, registers and lands back in the same event, joined.
    await b.page.goto(`/j/${ev1.code}`);
    await expect(b.page.getByText(`საახალწლო ${RUN}`)).toBeVisible();
    await b.page.locator('a[href^="/sign-up?next="]').click();
    await fillSignUp(b);
    await b.page.waitForURL(new RegExp(`/events/${ev1.id}$`));
    expect(await memberCount(ev1.id)).toBe(1);
    // Every new person gets a generated name and one of the 20 icons.
    expect(await aliasOf(b)).toMatch(/\S+ \S+/);

    // Re-opening the invite never takes a second seat.
    await b.page.goto(`/j/${ev1.code}?auto=1`);
    await expect(b.page).toHaveURL(new RegExp(`/events/${ev1.id}$`));
    expect(await memberCount(ev1.id)).toBe(1);

    // B adds a gift idea with a product link; the editor says only the Santa sees it.
    await b.page.goto("/wishlist");
    await expect(b.page.getByText("შენს სურვილების სიას მხოლოდ შენი საიდუმლო სანტა ხედავს.")).toBeVisible();
    await b.page.locator("#new-item-name").fill("სათამაშო მატარებელი");
    await b.page.locator("#new-item-url").fill("https://example.com/train");
    await b.page.locator("#new-item-price").fill("45");
    await b.page.getByRole("button", { name: "დამატება" }).click();
    await expect(b.page.getByText("სათამაშო მატარებელი")).toBeVisible();

    // C already has an account: signs up elsewhere, signs out, returns through the invite + sign-in.
    await signUpDirect(c);
    await c.page.context().clearCookies();
    await c.page.goto(`/j/${ev1.code}`);
    await c.page.locator('a[href^="/sign-in?next="]').click();
    await fillSignIn(c);
    await c.page.waitForURL(new RegExp(`/events/${ev1.id}$`));

    // D joins with the button (an already signed-in person opening a shared link).
    d = await newUser(browser, "Dato");
    await signUpDirect(d);
    await joinViaInvite(d, ev1.code, ev1.id);
    expect(await memberCount(ev1.id)).toBe(3);

    // Before the draw: waiting badge, exchange day; members appear only by generated names.
    await c.page.goto(`/events/${ev1.id}`);
    await expect(c.page.getByText("ველოდებით წილისყრას").first()).toBeVisible();
    await expect(c.page.getByText("გაცვლის დღე").first()).toBeVisible();
    await expect(c.page.getByText(await aliasOf(b)).first()).toBeVisible();
    await c.page.screenshot({ path: "test-results/screens/1-open-event.png", fullPage: false });
    const html = await c.page.content();
    for (const other of [b, d, admin]) {
      expect(html).not.toContain(other.name);
      expect(html).not.toContain(other.email);
    }

    // Admin draws; each member sees exactly their stored recipient, by generated name only.
    await drawNow(admin, ev1.id);
    for (const u of [b, c, d]) {
      await u.page.goto(`/events/${ev1.id}`);
      const shown = (await u.page.getByTestId("recipient-name").innerText()).trim();
      expect(shown).toBe(await receiverAliasOf(ev1.id, u));
      expect(shown).not.toBe(await aliasOf(u));
      const page = await u.page.content();
      for (const other of [b, c, d]) if (other !== u) expect(page).not.toContain(other.name);
      const box = await u.page.getByTestId("recipient-name").boundingBox();
      expect(box!.y + box!.height).toBeLessThan(812);
      if (shown === (await aliasOf(b))) {
        await expect(u.page.getByRole("link", { name: /სათამაშო მატარებელი|პროდუქტის ნახვა/ }).first()).toHaveAttribute(
          "href",
          "https://example.com/train",
        );
      } else {
        await expect(u.page.getByText(EMPTY_OTHER_WISHLIST)).toBeVisible();
      }
    }
  });

  test("gift ready → admin approves → recipient notified (email queued) and sees the banner", async () => {
    // B marks their gift ready.
    await b.page.goto(`/events/${ev1.id}`);
    await b.page.getByTestId("gift-ready-button").click();
    await expect(b.page.getByTestId("gift-status-ready")).toBeVisible();
    await b.page.screenshot({ path: "test-results/screens/2-santa-ready.png", fullPage: false });

    // The recipient sees nothing yet.
    const recipientAlias = await receiverAliasOf(ev1.id, b);
    let recipient: User | null = null;
    for (const u of [c, d]) if ((await aliasOf(u)) === recipientAlias) recipient = u;
    expect(recipient).not.toBeNull();
    const r = recipient!;
    await r.page.goto(`/events/${ev1.id}`);
    await expect(r.page.getByTestId("incoming-gift-banner")).toHaveCount(0);

    // Members cannot open the admin dashboard.
    await b.page.goto("/admin");
    await expect(b.page.getByText("გვერდი ვერ მოიძებნა")).toBeVisible();

    // Admin approves on the dashboard.
    const giverId = await userId(b);
    await admin.page.goto("/admin");
    await expect(admin.page.getByTestId(`admin-event-${ev1.id}`)).toBeVisible(); // overview: counts only
    await expect(admin.page.getByTestId(`admin-row-${giverId}`)).toHaveCount(0);
    await admin.page.getByTestId(`admin-open-${ev1.id}`).click();
    await expect(admin.page).toHaveURL(new RegExp(`/admin/events/${ev1.id}$`));
    await expect(admin.page.getByTestId("admin-stat-ready")).toHaveText("1");
    await admin.page.getByTestId(`admin-approve-${giverId}`).click();
    await expect(admin.page.getByTestId(`admin-row-${giverId}`).getByText("დადასტურებულია").first()).toBeVisible();
    await admin.page.screenshot({ path: "test-results/screens/3-admin.png", fullPage: true });

    // Exactly one email to the recipient's real address; without a provider key it is recorded as skipped.
    const mails = await sql<{ to_email: string; status: string; subject: string }>(
      "select to_email, status, subject from email_outbox where event_id = $1 and giver_id = $2",
      [ev1.id, giverId],
    );
    expect(mails).toHaveLength(1);
    expect(mails[0].to_email).toBe(r.email);
    expect(mails[0].subject).toContain("შენი საჩუქარი მზადაა");
    expect(["skipped_no_provider", "sent"]).toContain(mails[0].status);

    // The recipient now sees the banner with the pickup note, and never who the Santa is.
    await r.page.goto(`/events/${ev1.id}`);
    await expect(r.page.getByTestId("incoming-gift-banner")).toBeVisible();
    await expect(r.page.getByTestId("incoming-gift-banner")).toContainText("მე-2 სართული, ოთახი 204");
    await r.page.screenshot({ path: "test-results/screens/4-recipient-banner.png", fullPage: false });
    await r.page.goto("/profile"); await r.page.screenshot({ path: "test-results/screens/5-profile.png", fullPage: true }); await r.page.goto(`/events/${ev1.id}`);
    expect(await r.page.content()).not.toContain(b.name);

    // The Santa can no longer undo it.
    await b.page.goto(`/events/${ev1.id}`);
    await expect(b.page.getByTestId("gift-status-approved")).toBeVisible();
    await expect(b.page.getByTestId("gift-undo-button")).toHaveCount(0);
  });

  test("revisiting an assignment after signing out", async () => {
    const expected = await receiverAliasOf(ev1.id, b);
    await b.page.context().clearCookies();
    await b.page.goto(`/events/${ev1.id}`);
    await b.page.waitForURL(/\/sign-in/);
    await fillSignIn(b);
    await b.page.waitForURL(new RegExp(`/events/${ev1.id}$`));
    await expect(b.page.getByTestId("recipient-name")).toHaveText(expected);
  });

  test("a member cannot read another giver's assignment, another event, or the admin data", async () => {
    await c.page.goto(`/events/${ev1.id}`);
    await expect(c.page.getByTestId("recipient-name")).toHaveCount(1);
    await expect(c.page.getByTestId("recipient-name")).toHaveText(await receiverAliasOf(ev1.id, c));
    const other = await createEvent(admin, `სხვისი ${RUN}`, 5);
    for (const path of [`/events/${other.id}`, `/events/00000000-0000-4000-8000-000000000000`]) {
      await c.page.goto(path);
      await expect(c.page.getByText("გვერდი ვერ მოიძებნა")).toBeVisible();
    }
    expect((await c.page.request.get(`/events/${other.id}/qr`)).status()).toBe(404);
    for (const path of ["/people", "/admin"]) {
      await c.page.goto(path);
      await expect(c.page.getByText("გვერდი ვერ მოიძებნა")).toBeVisible();
    }
  });

  test("two events show their own recipients", async () => {
    const ev2 = await createEvent(admin, `მეორე ${RUN}`, 10);
    for (const u of [b, c, d]) await joinViaInvite(u, ev2.code, ev2.id);
    await drawNow(admin, ev2.id);
    for (const [ev, u] of [[ev1, b], [ev2, b], [ev1, c], [ev2, c]] as const) {
      await u.page.goto(`/events/${ev.id}`);
      await expect(u.page.getByTestId("recipient-name")).toHaveText(await receiverAliasOf(ev.id, u));
    }
  });

  test("two users claiming the last seat", async ({ browser }) => {
    const ev3 = await createEvent(admin, `ბოლო ადგილი ${RUN}`, 3);
    await joinViaInvite(b, ev3.code, ev3.id);
    await joinViaInvite(c, ev3.code, ev3.id); // 2 of 3
    const e = await newUser(browser, "Eka");
    await signUpDirect(e);
    await Promise.all([d.page.goto(`/j/${ev3.code}`), e.page.goto(`/j/${ev3.code}`)]);
    await Promise.all([
      d.page.getByRole("button", { name: JOIN_BUTTON }).click(),
      e.page.getByRole("button", { name: JOIN_BUTTON }).click(),
    ]);
    await expect
      .poll(async () => [d.page.url(), e.page.url()].filter((u) => u.includes(`/events/${ev3.id}`)).length)
      .toBe(1);
    expect(await memberCount(ev3.id)).toBe(3);
    const loser = d.page.url().includes(`/events/${ev3.id}`) ? e : d;
    await expect(loser.page.getByText(/დაკავებულია/)).toBeVisible();
  });

  test("a late join before the delayed worker runs is rejected", async ({ browser }) => {
    const ev4 = await createEvent(admin, `დაგვიანებული ${RUN}`, 10);
    for (const u of [b, c, d]) await joinViaInvite(u, ev4.code, ev4.id);
    await sql("update events set draw_at = now() - interval '1 minute' where id = $1", [ev4.id]);
    const f = await newUser(browser, "Fikria");
    await f.page.goto(`/j/${ev4.code}`);
    await expect(f.page.getByText(/შეერთება აღარ შეიძლება/).first()).toBeVisible();
    await expect(f.page.locator('a[href^="/sign-up?next="]')).toHaveCount(0);
    await signUpDirect(f);
    await f.page.goto(`/j/${ev4.code}?auto=1`);
    await expect(f.page.getByText(/შეერთება აღარ შეიძლება/).first()).toBeVisible();
    await expect(f.page.getByRole("button", { name: JOIN_BUTTON })).toHaveCount(0);
    expect(await memberCount(ev4.id)).toBe(3);
    await b.page.goto(`/events/${ev4.id}`); // the next member page load performs the overdue draw
    await expect(b.page.getByTestId("recipient-name")).toHaveText(await receiverAliasOf(ev4.id, b));
  });

  test("manual and scheduled draws firing together keep one result", async ({ request }) => {
    test.skip(!CRON_SECRET, "CRON_SECRET not set");
    const ev5 = await createEvent(admin, `ერთდროული ${RUN}`, 10);
    for (const u of [b, c, d]) await joinViaInvite(u, ev5.code, ev5.id);
    await admin.page.goto(`/events/${ev5.id}`);
    await admin.page.getByRole("button", { name: "წილისყრის ჩატარება ახლავე" }).click();
    await sql("update events set draw_at = now() - interval '1 second' where id = $1", [ev5.id]);
    const cron = () => request.post("/api/internal/draw-due", { headers: { authorization: `Bearer ${CRON_SECRET}` } });
    const [, r1, r2] = await Promise.all([admin.page.getByRole("button", { name: "დიახ, ჩავატაროთ" }).click(), cron(), cron()]);
    expect(r1.status()).toBe(200);
    expect(r2.status()).toBe(200);
    const before = await sql("select giver_id, receiver_id from assignments where event_id = $1 order by giver_id", [ev5.id]);
    expect(before).toHaveLength(3);
    await cron();
    const after = await sql("select giver_id, receiver_id from assignments where event_id = $1 order by giver_id", [ev5.id]);
    expect(after).toEqual(before);
    expect((await request.post("/api/internal/draw-due")).status()).toBe(401);
  });
});
