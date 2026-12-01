import { describe, expect, it } from "vitest";
import { foldSearchText, normalizeQuery, toSearchKey } from "@/server/people/search-key";

describe("toSearchKey", () => {
  it("contains the lower-cased name, a Latin form and a c-variant for Georgian names", () => {
    const key = toSearchKey("ნუცა ბერიძე");
    expect(key).toContain("ნუცა ბერიძე");
    expect(key).toContain("nutsa beridze");
    expect(key).toContain("nuca beridze");
  });

  it("folds Mtavruli to Mkhedruli", () => {
    expect(toSearchKey("ᲜᲣᲪᲐ")).toContain("ნუცა");
  });

  it("collapses whitespace and normalises NFC", () => {
    expect(toSearchKey("  Nutsa   Beridze ")).toContain("nutsa beridze");
    expect(toSearchKey("  Nutsa   Beridze ")).not.toContain("  ");
  });

  it("gives Latin names a Georgian-comparable fold", () => {
    expect(foldSearchText("Nuca")).toBe(foldSearchText("ნუცა"));
    expect(foldSearchText("Nutsa")).toBe(foldSearchText("ნუცა"));
  });
});

describe("normalizeQuery", () => {
  it("trims, lowercases and collapses spaces", () => {
    expect(normalizeQuery("  NuCa   BER ")).toBe("nuca ber");
    expect(normalizeQuery("   ")).toBe("");
  });
});
