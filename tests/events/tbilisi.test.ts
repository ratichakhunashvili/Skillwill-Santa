import { describe, expect, it } from "vitest";
import { parseTbilisiLocal, toTbilisiLocalInput } from "@/lib/tbilisi";

describe("parseTbilisiLocal", () => {
  it("treats the input as Asia/Tbilisi wall-clock time (UTC+4)", () => {
    expect(parseTbilisiLocal("2026-12-24T20:00").toISOString()).toBe("2026-12-24T16:00:00.000Z");
  });

  it("crosses the UTC date boundary correctly", () => {
    expect(parseTbilisiLocal("2027-01-01T02:30").toISOString()).toBe("2026-12-31T22:30:00.000Z");
    expect(parseTbilisiLocal("2026-12-25T00:00").toISOString()).toBe("2026-12-24T20:00:00.000Z");
  });

  it("accepts an explicit :00 seconds suffix from datetime-local inputs", () => {
    expect(parseTbilisiLocal("2026-12-24T20:00:00").toISOString()).toBe("2026-12-24T16:00:00.000Z");
  });

  it("round-trips with toTbilisiLocalInput", () => {
    for (const s of ["2026-12-24T20:00", "2027-01-01T02:30", "2026-06-30T23:59", "2028-02-29T00:00"]) {
      expect(toTbilisiLocalInput(parseTbilisiLocal(s))).toBe(s);
    }
  });

  it.each([
    "",
    "abc",
    "2026-12-24",
    "2026-12-24 20:00",
    "2026-12-24T20",
    "2026-12-24T20:00Z",
    "2026-12-24T20:00+04:00",
    "2026-12-24T20:00:30",
    "2026-12-24T20:00:00.000",
    "2026-13-01T10:00",
    "2026-00-10T10:00",
    "2026-02-30T10:00",
    "2027-02-29T10:00",
    "2026-12-32T10:00",
    "2026-12-24T24:00",
    "2026-12-24T20:60",
    " 2026-12-24T20:00",
  ])("throws on invalid input %j", (s) => {
    expect(() => parseTbilisiLocal(s)).toThrow();
  });
});

describe("toTbilisiLocalInput", () => {
  it("formats a UTC instant as Tbilisi wall-clock time", () => {
    expect(toTbilisiLocalInput("2026-12-24T16:00:00.000Z")).toBe("2026-12-24T20:00");
    expect(toTbilisiLocalInput(new Date("2026-12-31T22:30:00Z"))).toBe("2027-01-01T02:30");
  });

  it("drops seconds", () => {
    expect(toTbilisiLocalInput("2026-12-24T16:00:59.999Z")).toBe("2026-12-24T20:00");
  });

  it("throws on an invalid date", () => {
    expect(() => toTbilisiLocalInput("not a date")).toThrow();
    expect(() => toTbilisiLocalInput(new Date(Number.NaN))).toThrow();
  });
});
