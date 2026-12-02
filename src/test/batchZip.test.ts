// @vitest-environment node
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { buildBatchZip } from "@/lib/batchZip";

describe("batch ZIP downloads", () => {
  it("contains every completed file even when their names collide", async () => {
    const files = [
      { name: "same.pdf", bytes: Uint8Array.of(1, 2) },
      { name: "SAME.PDF", bytes: Uint8Array.of(3, 4) },
      { name: "same.pdf", bytes: Uint8Array.of(5, 6) },
    ];
    const download = await buildBatchZip(files);
    const zip = await JSZip.loadAsync(await download.arrayBuffer());
    const entries = Object.keys(zip.files);
    expect(entries).toEqual([
      "same-compressed.pdf",
      "SAME-compressed (2).pdf",
      "same-compressed (3).pdf",
    ]);
    for (const [index, name] of entries.entries()) {
      expect(await zip.file(name)?.async("uint8array")).toEqual(files[index]?.bytes);
    }
  });
});
