import { initialsOf } from "@/lib/format";

/** Avatar with an initials fallback. Remote images are plain <img> (arbitrary Google hosts), decorative alt. */
export function Avatar({ name, image, size = 40 }: { name: string; image?: string | null; size?: number }) {
  const style = { width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.38)) };
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        className="shrink-0 rounded-full border border-line bg-surface-2 object-cover"
        style={style}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 font-bold text-white"
      style={style}
    >
      {initialsOf(name)}
    </span>
  );
}
