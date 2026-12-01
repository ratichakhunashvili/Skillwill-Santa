/**
 * Decorative pixel motif taken from the Skillwill logo: a stepped arrangement of square pixels.
 * Purely decorative (aria-hidden); uses currentColor so callers set the colour.
 */

// 4 x 4 grid copied from the logo mark (1 = filled): top-right block, then a stepped staircase.
const MARK: readonly (readonly number[])[] = [
  [0, 0, 1, 1],
  [1, 0, 0, 1],
  [1, 1, 0, 0],
  [1, 1, 1, 0],
];

export function PixelMark({ size = 24, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 4 4"
      shapeRendering="crispEdges"
      className={`text-brand ${className}`}
      fill="currentColor"
    >
      {MARK.flatMap((row, y) =>
        row.map((on, x) => (on ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} /> : null)),
      )}
    </svg>
  );
}

/** A thin row of stepped red squares used as a section divider. */
export function PixelDivider({ className = "" }: { className?: string }) {
  const steps = [0.9, 0.55, 0.3, 0.15];
  return (
    <div aria-hidden="true" className={`flex items-center gap-1.5 ${className}`}>
      {steps.map((o, i) => (
        <span key={i} className="block size-1.5 bg-brand" style={{ opacity: o }} />
      ))}
      <span className="ml-1 block h-px flex-1 bg-line" />
    </div>
  );
}

/** Scattered pixel "snowflakes" for hero / highlight cards. Fixed layout, no randomness (safe to prerender). */
export function PixelSnow({ className = "" }: { className?: string }) {
  const dots: { x: number; y: number; s: number; o: number }[] = [
    { x: 6, y: 12, s: 6, o: 0.9 },
    { x: 22, y: 4, s: 4, o: 0.45 },
    { x: 38, y: 20, s: 8, o: 0.7 },
    { x: 58, y: 8, s: 4, o: 0.3 },
    { x: 74, y: 26, s: 6, o: 0.55 },
    { x: 90, y: 6, s: 8, o: 0.85 },
  ];
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {dots.map((d, i) => (
        <span
          key={i}
          className="absolute block bg-brand"
          style={{ left: `${d.x}%`, top: `${d.y}px`, width: d.s, height: d.s, opacity: d.o }}
        />
      ))}
    </div>
  );
}
