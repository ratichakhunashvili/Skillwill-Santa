import "server-only";
import QRCode from "qrcode";
import { PARCEL_PATHS, PARCEL_VIEWBOX } from "@/server/brand/parcel";

const INK = "#251B27"; // Skillwill Santa plum ink
const SNOW = "#FFFFFF";
const QUIET_ZONE = 4; // modules, as the QR spec requires
/** Logo badge width as a share of the code's module width. Error correction H tolerates ~30% damage. */
const LOGO_SHARE = 0.24;

/**
 * Invite QR code as an SVG string: plum-ink modules on white, with the Skillwill Santa parcel
 * on a white rounded badge in the centre. Error correction level H keeps it scannable.
 */
export function buildInviteQrSvg(url: string): string {
  const qr = QRCode.create(url, { errorCorrectionLevel: "H" });
  const n = qr.modules.size;
  const total = n + QUIET_ZONE * 2;

  // Badge area in module units, centred, kept odd-aligned so it covers whole modules.
  let badge = Math.round(n * LOGO_SHARE);
  if ((n - badge) % 2 !== 0) badge += 1;
  const start = (n - badge) / 2;
  const end = start + badge;

  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!qr.modules.get(x, y)) continue;
      if (x >= start && x < end && y >= start && y < end) continue; // under the logo
      d += `M${x + QUIET_ZONE} ${y + QUIET_ZONE}h1v1h-1z`;
    }
  }

  const bx = start + QUIET_ZONE;
  const pad = badge * 0.12;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img">`,
    `<title>Skillwill Santa — QR კოდი ღონისძიებაში შესაერთებლად</title>`,
    `<rect width="${total}" height="${total}" fill="${SNOW}"/>`,
    `<path fill="${INK}" d="${d}"/>`,
    `<rect x="${bx}" y="${bx}" width="${badge}" height="${badge}" rx="${badge * 0.18}" fill="${SNOW}" stroke="${INK}" stroke-width="0.35" shape-rendering="geometricPrecision"/>`,
    `<svg x="${bx + pad}" y="${bx + pad}" width="${badge - pad * 2}" height="${badge - pad * 2}" viewBox="${PARCEL_VIEWBOX}" shape-rendering="geometricPrecision">${PARCEL_PATHS}</svg>`,
    `</svg>`,
  ].join("");
}
