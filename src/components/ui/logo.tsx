/* eslint-disable @next/next/no-img-element -- brand SVGs are static files; next/image adds nothing for vectors */

/**
 * Skillwill Santa artwork. The SVGs ship as paths (no font needed).
 * Rules from the brandbook: clear space of 1/4 of the parcel's rendered width on every side; stacked signature
 * at 128 px wide or more; inline lockup at 160 px wide or more; decorative parcels use alt="".
 */

// Parcel width as a share of each signature's width (viewBox 570 wide inside 1418 / 2383).
const PARCEL_SHARE = { stacked: 570 / 1418, inline: 570 / 2383 } as const;
const ASPECT = { stacked: 617 / 1418, inline: 599 / 2383, parcel: 599 / 570 } as const;

export const MIN_STACKED_WIDTH = 128;
export const MIN_INLINE_WIDTH = 160;

type Tone = "light" | "dark";

/** Clear space in px for a signature rendered `width` px wide. */
export function clearSpace(kind: "stacked" | "inline", width: number): number {
  return Math.ceil((width * PARCEL_SHARE[kind]) / 4);
}

/** Stacked campaign signature (sign-in, invitations, hero). Never smaller than 128 px wide. */
export function LogoStacked({
  width = 224,
  tone = "light",
  decorative = false,
  className = "",
}: {
  width?: number;
  tone?: Tone;
  /** True when the surrounding text already names the product (e.g. a heading next to it). */
  decorative?: boolean;
  className?: string;
}) {
  const w = Math.max(width, MIN_STACKED_WIDTH);
  const pad = clearSpace("stacked", w);
  return (
    <span className={`inline-block ${className}`} style={{ padding: pad }}>
      <img
        src={tone === "dark" ? "/brand/logo-dark.svg" : "/brand/logo-light.svg"}
        alt={decorative ? "" : "Skillwill Santa"}
        width={w}
        height={Math.round(w * ASPECT.stacked)}
        style={{ width: w, height: "auto", display: "block" }}
      />
    </span>
  );
}

/** Inline lockup for narrow headers. Never smaller than 160 px wide. The link gets an accessible name. */
export function LogoInline({
  width = 176,
  tone = "light",
  decorative = false,
  className = "",
}: {
  width?: number;
  tone?: Tone;
  decorative?: boolean;
  className?: string;
}) {
  const w = Math.max(width, MIN_INLINE_WIDTH);
  const pad = clearSpace("inline", w);
  return (
    <span className={`inline-block ${className}`} style={{ padding: pad }}>
      <img
        src={tone === "dark" ? "/brand/logo-inline-dark.svg" : "/brand/logo-inline-light.svg"}
        alt={decorative ? "" : "Skillwill Santa"}
        width={w}
        height={Math.round(w * ASPECT.inline)}
        style={{ width: w, height: "auto", display: "block" }}
      />
    </span>
  );
}

/** Parcel-only mark (32 px and up). Decorative by default (alt=""); the full parcel is for illustrations. */
export function Parcel({
  size = 40,
  alt = "",
  className = "",
}: {
  size?: number;
  alt?: string;
  className?: string;
}) {
  const w = Math.max(size, 32);
  return (
    <img
      src="/brand/parcel.svg"
      alt={alt}
      width={w}
      height={Math.round(w * ASPECT.parcel)}
      className={`shrink-0 ${className}`}
      style={{ width: w, height: "auto" }}
      aria-hidden={alt === "" ? true : undefined}
    />
  );
}

