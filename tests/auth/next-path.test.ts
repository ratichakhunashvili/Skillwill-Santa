import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/next-path";

describe("safeNextPath", () => {
  it("keeps same-site paths, including query strings", () => {
    expect(safeNextPath("/j/ABC234")).toBe("/j/ABC234");
    expect(safeNextPath("/j/ABC234?auto=1")).toBe("/j/ABC234?auto=1");
    expect(safeNextPath("/events/3f2b")).toBe("/events/3f2b");
  });

  it.each([
    "//evil.com",
    "https://evil.com",
    "http://evil.com/x",
    "/\\evil.com",
    "\\\\evil.com",
    "\\/evil.com",
    "javascript:alert(1)",
    "evil.com",
    "",
    "   ",
    "/\t/evil.com",
    "/\n/evil.com",
    "/\r/evil.com",
    " //evil.com",
    "/\u0000/evil.com",
  ])("rejects %j", (raw) => {
    expect(safeNextPath(raw)).toBe("/events");
  });

  it("falls back for null, undefined and absurdly long values", () => {
    expect(safeNextPath(null)).toBe("/events");
    expect(safeNextPath(undefined)).toBe("/events");
    expect(safeNextPath("/" + "a".repeat(3000))).toBe("/events");
  });

  it("does not send people back to the sign-in pages", () => {
    expect(safeNextPath("/sign-in?next=/events")).toBe("/events");
    expect(safeNextPath("/sign-up")).toBe("/events");
  });
});
