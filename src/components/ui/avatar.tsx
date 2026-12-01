/* eslint-disable @next/next/no-img-element -- static webp icons with fixed sizes */
import { AVATARS, type AvatarSlug } from "@/contracts";

const KNOWN = new Set<string>(AVATARS.map((a) => a.slug));

/** The icon file for an avatar: the 96 px file up to 48 px on screen (2x density), the 256 px file above. */
export function avatarSrc(slug: AvatarSlug, size: number): string {
  const safe = KNOWN.has(slug) ? slug : "gift";
  return size <= 48 ? `/avatars/${safe}-96.webp` : `/avatars/${safe}.webp`;
}

/**
 * A person's icon. People appear only as a generated name plus one of the 20 icons: real names, Google photos
 * and initials are never shown. The name is always written next to the icon, so the image is decorative.
 */
export function Avatar({ avatar, size = 40, className = "" }: { avatar: AvatarSlug; size?: number; className?: string }) {
  return (
    <img
      src={avatarSrc(avatar, size)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={`shrink-0 rounded-xl border-2 border-plum bg-snow object-contain ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
