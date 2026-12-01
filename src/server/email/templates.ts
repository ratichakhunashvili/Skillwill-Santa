// Georgian email copy, all in one place so it can be polished without touching the sending code.
// Plain and short; no images, no tracking pixels, no tracked links. Every inserted value is HTML-escaped.

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

export interface GiftReadyEmailInput {
  /** The recipient's own (private) real name, used only in the greeting of their own email. */
  recipientName: string | null;
  eventName: string;
  pickupNote: string | null;
  /** Absolute link to the event page, or null when the site address is not configured. */
  eventUrl: string | null;
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** One line, no control characters (subjects must not carry line breaks). */
function oneLine(s: string): string {
  return s.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}

const COPY = {
  subject: (eventName: string) => `შენი საჩუქარი მზადაა — „${eventName}“`,
  greeting: (name: string | null) => (name ? `გამარჯობა, ${name}!` : "გამარჯობა!"),
  body: "შენმა საიდუმლო სანტამ საჩუქარი უკვე მოამზადა და ორგანიზატორს გადასცა. შეგიძლია მიაკითხო და წაიღო.",
  eventLabel: "ღონისძიება",
  pickupLabel: "აღების ადგილი",
  noPickupNote: "აღების ადგილსა და დროს ორგანიზატორი შეგატყობინებს.",
  linkLabel: "ღონისძიების გვერდი",
  closing: "გილოცავ შობა-ახალ წელს!",
  signature: "Skillwill Santa",
} as const;

/** "Your gift is ready": sent once to the recipient when an admin approves the gift. Never names the Santa. */
export function giftReadyEmail(input: GiftReadyEmailInput): RenderedEmail {
  const name = input.recipientName ? oneLine(input.recipientName) : null;
  const eventName = oneLine(input.eventName);
  const note = input.pickupNote?.trim() || null;
  const url = input.eventUrl && /^https?:\/\//i.test(input.eventUrl) ? input.eventUrl : null;

  const subject = oneLine(COPY.subject(eventName));

  const textLines = [
    COPY.greeting(name),
    "",
    COPY.body,
    "",
    `${COPY.eventLabel}: „${eventName}“`,
    note ? `${COPY.pickupLabel}: ${note}` : COPY.noPickupNote,
  ];
  if (url) textLines.push("", `${COPY.linkLabel}: ${url}`);
  textLines.push("", COPY.closing, COPY.signature);
  const text = textLines.join("\n");

  const p = 'style="margin:0 0 16px"';
  const htmlNote = note
    ? `<strong>${escapeHtml(COPY.pickupLabel)}:</strong> ${escapeHtml(note).replace(/\n/g, "<br>")}`
    : escapeHtml(COPY.noPickupNote);
  const html = [
    "<!doctype html>",
    '<html lang="ka"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
    `<title>${escapeHtml(subject)}</title></head>`,
    '<body style="margin:0;padding:24px;background:#ffffff;color:#251b27;font-family:\'Segoe UI\',\'Noto Sans Georgian\',Arial,sans-serif;font-size:16px;line-height:1.6">',
    `<p ${p}>${escapeHtml(COPY.greeting(name))}</p>`,
    `<p ${p}>${escapeHtml(COPY.body)}</p>`,
    `<p ${p}><strong>${escapeHtml(COPY.eventLabel)}:</strong> „${escapeHtml(eventName)}“<br>${htmlNote}</p>`,
    url ? `<p ${p}><a href="${escapeHtml(url)}" style="color:#ad1830">${escapeHtml(COPY.linkLabel)}</a></p>` : "",
    `<p style="margin:0">${escapeHtml(COPY.closing)}<br>${escapeHtml(COPY.signature)}</p>`,
    "</body></html>",
  ].join("");

  return { subject, text, html };
}
