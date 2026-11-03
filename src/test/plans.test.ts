import { describe, it, expect } from "vitest";
import { batchLimit } from "@/lib/plans";
describe("batch limits", () => {
  it("free users can batch 3 PDFs", () => expect(batchLimit(false)).toBe(3));
  it("premium users can batch 10 PDFs", () => expect(batchLimit(true)).toBe(10));
});
