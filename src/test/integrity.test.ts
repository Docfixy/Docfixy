import { describe, it, expect } from "vitest";
import { judgeIntegrity, type PdfFacts } from "@/lib/compress";
const base: PdfFacts = { pages: 3, textChars: 1000, links: 2, formFields: 0, pageSigs: ["aaa", "bbb", "ccc"] };
const get = (b: Partial<PdfFacts>, k: string) => judgeIntegrity(base, { ...base, ...b }).find((c) => c.key === k)!.ok;
describe("integrity checks", () => {
  it("flags lost selectable text (below 80%)", () => expect(get({ textChars: 700 }, "text")).toBe(false));
  it("passes when text is kept", () => expect(get({ textChars: 990 }, "text")).toBe(true));
  it("flags a dropped link", () => expect(get({ links: 1 }, "links")).toBe(false));
  it("flags reordered pages", () => expect(get({ pageSigs: ["bbb", "aaa", "ccc"] }, "order")).toBe(false));
  it("flags a missing page", () => expect(get({ pages: 2 }, "order")).toBe(false));
  it("flags lost form fields", () => expect(judgeIntegrity({ ...base, formFields: 4 }, { ...base, formFields: 0 }).find((c) => c.key === "forms")!.ok).toBe(false));
});
