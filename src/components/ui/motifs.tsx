/** Checkerboard border strip (campaign cover motif). Decorative. */
export function CheckerStrip({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`checker ${className}`} />;
}

/**
 * Draw-ticket perforation. Place it inside a `.ticket` card to separate the shared event facts (above)
 * from the giver's private result (below).
 */
export function TicketRule() {
  return <div aria-hidden="true" className="ticket-rule" />;
}
