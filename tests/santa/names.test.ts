import { describe, expect, it } from "vitest";
import { parseName, splitName } from "@/lib/names";

describe("splitName", () => {
  it("splits a full name into first word and the rest", () => {
    expect(splitName("ნინო ბერიძე")).toEqual({ firstName: "ნინო", lastName: "ბერიძე" });
    expect(splitName("Ana Maria Lopez")).toEqual({ firstName: "Ana", lastName: "Maria Lopez" });
  });

  it("leaves the missing part empty", () => {
    expect(splitName("nika99")).toEqual({ firstName: "nika99", lastName: "" });
    expect(splitName(null)).toEqual({ firstName: "", lastName: "" });
    expect(splitName("   ")).toEqual({ firstName: "", lastName: "" });
  });
});

describe("parseName", () => {
  it("trims, collapses spaces and treats a blank group as none", () => {
    expect(parseName({ firstName: "  ნინო ", lastName: "ბერი   ძე", groupName: "  " })).toEqual({
      firstName: "ნინო",
      lastName: "ბერი ძე",
      groupName: null,
    });
  });

  it("refuses a missing or too long name", () => {
    expect(parseName({ firstName: "ნინო", lastName: "", groupName: "" })).toBeNull();
    expect(parseName({ firstName: "ა".repeat(41), lastName: "ბ", groupName: "" })).toBeNull();
    expect(parseName({ firstName: "ნინო", lastName: "ბ", groupName: "ა".repeat(41) })).toBeNull();
    expect(parseName(null)).toBeNull();
  });
});
