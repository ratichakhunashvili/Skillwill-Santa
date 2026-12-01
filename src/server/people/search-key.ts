// Search keys for finding people by name in Georgian or Latin letters.
// Pure module (no database), shared by the profile writer and the search query.

const GEO_TO_LATIN: Record<string, string> = {
  ა: "a", ბ: "b", გ: "g", დ: "d", ე: "e", ვ: "v", ზ: "z", თ: "t", ი: "i", კ: "k", ლ: "l", მ: "m",
  ნ: "n", ო: "o", პ: "p", ჟ: "zh", რ: "r", ს: "s", ტ: "t", უ: "u", ფ: "p", ქ: "k", ღ: "gh", ყ: "q",
  შ: "sh", ჩ: "ch", ც: "ts", ძ: "dz", წ: "ts", ჭ: "ch", ხ: "kh", ჯ: "j", ჰ: "h",
};

/** NFC, lower-case (Mtavruli "ᲜᲣᲪᲐ" becomes "ნუცა"), whitespace collapsed and trimmed. */
export function normalizeQuery(text: string): string {
  return text.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Latin spellings that mean the same Georgian sound are folded onto one form:
 * ck -> k, q -> k (so "Nick" ~ "ნიკ", "kipiani" ~ "ყიფიანი"), c -> ts, x -> kh, w -> v.
 */
function foldLatin(lower: string): string {
  return lower
    .replace(/ck/g, "k")
    .replace(/q/g, "k")
    .replace(/c(?!h)/g, "ts")
    .replace(/x/g, "kh")
    .replace(/w/g, "v");
}

/**
 * Lossy comparable form: Georgian letters become Latin (ambiguous pairs such as კ/ქ, ტ/თ, ც/წ collapse), and Latin
 * spellings are folded, so "ნუცა", "nutsa" and "nuca" all give "nutsa".
 */
export function foldSearchText(text: string): string {
  const lower = normalizeQuery(text);
  let out = "";
  for (const ch of lower) out += GEO_TO_LATIN[ch] ?? ch;
  return foldLatin(out);
}

/** Georgian -> Latin with ც/წ written as "c": the spelling people often type ("nuca"). */
function cVariant(lower: string): string {
  let out = "";
  for (const ch of lower) out += ch === "ც" || ch === "წ" ? "c" : (GEO_TO_LATIN[ch] ?? ch);
  return out;
}

/**
 * Value stored in profiles.search_key: the normalised name, its folded Latin form and the "c" spelling,
 * space separated without duplicates. Queries are matched against it with ILIKE (see people/service.ts).
 */
export function toSearchKey(name: string): string {
  const lower = normalizeQuery(name);
  const parts = [lower, foldSearchText(lower), cVariant(lower)];
  return Array.from(new Set(parts.filter(Boolean))).join(" ");
}

/** Escape LIKE wildcards so user input is always matched literally (backslash is the default escape). */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}
