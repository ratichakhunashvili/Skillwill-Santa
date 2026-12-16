import { splitLinks } from "@/lib/links";

/** Someone else's wish: plain text, with http(s) addresses clickable. */
export function WishText({ text }: { text: string }) {
  return (
    <p className="whitespace-pre-wrap break-words text-base">
      {splitLinks(text).map((part, i) =>
        part.type === "link" ? (
          <a
            key={i}
            href={part.value}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="break-all font-bold underline decoration-2 underline-offset-4"
          >
            {part.value}
          </a>
        ) : (
          part.value
        ),
      )}
    </p>
  );
}
