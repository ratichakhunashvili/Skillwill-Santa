export type TextPart = { type: "text" | "link"; value: string };

const URL_RE = /https?:\/\/[^\s<>"„“”]+/gi;
/** Punctuation that usually ends a sentence or closes a bracket, not the address. */
const TRAILING = /[).,;:!?'\]}]+$/;

/** Splits a wish into plain text and http(s) links. Joining the parts gives the input back. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let done = 0;
  for (const match of text.matchAll(URL_RE)) {
    const url = match[0].replace(TRAILING, "");
    if (!URL.canParse(url)) continue;
    if (match.index > done) parts.push({ type: "text", value: text.slice(done, match.index) });
    parts.push({ type: "link", value: url });
    done = match.index + url.length;
  }
  if (done < text.length) parts.push({ type: "text", value: text.slice(done) });
  return parts;
}
