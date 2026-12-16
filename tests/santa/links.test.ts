import { describe, expect, it } from "vitest";
import { splitLinks } from "@/lib/links";

const links = (text: string) => splitLinks(text).filter((p) => p.type === "link").map((p) => p.value);
const joined = (text: string) => splitLinks(text).map((p) => p.value).join("");

describe("splitLinks", () => {
  it("leaves plain text whole", () => {
    expect(splitLinks("წიგნი ან ჩაი")).toEqual([{ type: "text", value: "წიგნი ან ჩაი" }]);
    expect(splitLinks("")).toEqual([]);
  });

  it("links http and https only, without trailing punctuation", () => {
    expect(links("აი (https://a.ge/x).")).toEqual(["https://a.ge/x"]);
    expect(links("ნახე http://a.ge/b?c=1&d=2, ან\nhttps://b.ge/")).toEqual(["http://a.ge/b?c=1&d=2", "https://b.ge/"]);
    expect(links("javascript:alert(1) www.a.ge https:// data:text/html,x")).toEqual([]);
  });

  it("loses no characters", () => {
    for (const text of ["აი (https://a.ge/x).", "https://a.ge\nშემდეგი", "„https://a.ge/y“!"]) {
      expect(joined(text)).toBe(text);
    }
  });
});
