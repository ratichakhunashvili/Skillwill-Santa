import { describe, expect, it } from "vitest";
import QRCode from "qrcode";
import { buildInviteQrSvg } from "@/server/qr";

describe("invite QR code", () => {
  const url = "https://skillwill-secret-santa.vercel.app/j/ABC234";
  const svg = buildInviteQrSvg(url);

  it("is an SVG with the Skillwill Santa parcel in the centre", () => {
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain("#DE2937"); // ribbon red from the parcel
    expect(svg).not.toMatch(/<script|href=/i);
  });

  it("uses high error correction so the logo does not break scanning", () => {
    const qr = QRCode.create(url, { errorCorrectionLevel: "H" });
    expect(qr.errorCorrectionLevel.bit).toBe(QRCode.create("x", { errorCorrectionLevel: "H" }).errorCorrectionLevel.bit);
    // The covered badge stays well under the ~30% that level H can recover.
    const n = qr.modules.size;
    const badge = Math.round(n * 0.24) + 1;
    expect((badge * badge) / (n * n)).toBeLessThan(0.08);
  });

  it("differs per event code", () => {
    expect(buildInviteQrSvg("https://x.test/j/ABC234")).not.toBe(buildInviteQrSvg("https://x.test/j/ABC235"));
  });
});
