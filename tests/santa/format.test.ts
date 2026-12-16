import { describe, expect, it } from "vitest";
import { formatTbilisi } from "@/lib/format";

describe("formatTbilisi", () => {
  it("shows the Tbilisi day and clock, not UTC", () => {
    expect(formatTbilisi("2026-12-20T21:05:00.000Z")).toBe("21 დეკემბერი, 01:05");
  });
});
