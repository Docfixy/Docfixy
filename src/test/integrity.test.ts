import { describe, expect, it } from "vitest";
import { judgeIntegrity, type PdfFacts } from "@/lib/compress";

const original: PdfFacts = {
  pages: 2,
  pageText: ["first page", "second page"],
  pageLinks: [["link to example.org"], []],
  formFields: ["First name: Ada"],
};

function check(output: Partial<PdfFacts>, key: "text" | "links" | "forms" | "order") {
  return judgeIntegrity(original, { ...original, ...output }).find((result) => result.key === key);
}

describe("integrity checks", () => {
  it("matches entire extracted text for each page", () => {
    expect(check({}, "text")?.ok).toBe(true);
    expect(check({ pageText: ["first pag", "second page"] }, "text")?.ok).toBe(false);
  });

  it("flags changed links even when the number remains the same", () => {
    expect(check({ pageLinks: [["link to example.com"], []] }, "links")?.ok).toBe(false);
    expect(check({ pageLinks: [[null], []] }, "links")?.ok).toBeNull();
  });

  it("flags changed form field details even when the count remains the same", () => {
    expect(check({ formFields: ["First name: Eve"] }, "forms")?.ok).toBe(false);
  });

  it("distinguishes different page order from text loss", () => {
    expect(check({ pageText: ["second page", "first page"] }, "order")?.ok).toBe(false);
    expect(check({ pageText: ["first page", ""] }, "order")?.ok).toBeNull();
    expect(check({ pages: 1, pageText: ["first page"] }, "order")?.label).toBe(
      "Page count changed (2 → 1)",
    );
  });
});
