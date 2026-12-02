// @vitest-environment node
import {
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRawStream,
  PDFString,
  StandardFonts,
  decodePDFRawStream,
} from "pdf-lib";
import { describe, expect, it } from "vitest";
import { compressPdf, targetBytes } from "@/lib/compress";

function makeFile(bytes: Uint8Array, name = "synthetic.pdf") {
  return new File([bytes.slice() as Uint8Array<ArrayBuffer>], name, { type: "application/pdf" });
}

async function documentWithForm() {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText("Synthetic form");
  const field = doc.getForm().createTextField("Applicant name");
  field.setText("Example");
  field.addToPage(page, { x: 50, y: 50, font });
  const link = doc.context.obj({
    Type: "Annot",
    Subtype: "Link",
    Rect: [50, 100, 100, 125],
    A: { Type: "Action", S: "URI", URI: PDFString.of("https://example.com") },
  });
  page.node.addAnnot(doc.context.register(link));
  return doc;
}

const ignoreProgress = () => {};

describe("PDF compression", () => {
  it("uses exact decimal caps for upload targets", () => {
    expect(targetBytes(0.2)).toBe(200_000);
    expect(targetBytes(0.5)).toBe(500_000);
    expect(targetBytes(1)).toBe(1_000_000);
  });

  it("reports a missed target and preserves forms and annotation streams by default", async () => {
    const doc = await documentWithForm();
    const original = await doc.save({ useObjectStreams: false });
    const result = await compressPdf(
      makeFile(original),
      { kind: "target", bytes: 20 },
      ignoreProgress,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.hitTarget).toBe(false);
    const output = await PDFDocument.load(result.bytes);
    expect(output.getPageCount()).toBe(1);
    expect(output.getForm().getTextField("Applicant name").getText()).toBe("Example");
    const annotations = output.getPage(0).node.Annots();
    expect(annotations?.size()).toBe(2);
    const link = annotations?.lookup(1, PDFDict);
    expect(link?.lookup(PDFName.of("Subtype"), PDFName).toString()).toBe("/Link");
    expect(
      link?.lookup(PDFName.of("A"), PDFDict).lookup(PDFName.of("URI"), PDFString).decodeText(),
    ).toBe("https://example.com");
  });

  it("keeps the Unicode map of a normal PDF when a target cannot be reached", async () => {
    const document = await PDFDocument.create();
    const font = await document.embedFont(StandardFonts.Helvetica);
    const mapping = `
      /CIDInit /ProcSet findresource begin
      12 dict begin begincmap
      /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def
      /CMapName /SyntheticUnicode def /CMapType 2 def
      1 begincodespacerange <00> <FF> endcodespacerange
      2 beginbfchar <41> <0410> <42> <03B2> endbfchar
      endcmap CMapName currentdict /CMap defineresource pop end end
    `;
    document.addPage().drawText("AB", { font });
    await font.embed();
    const fontDict = document.context.lookup(font.ref, PDFDict);
    fontDict.set(
      PDFName.of("ToUnicode"),
      document.context.register(document.context.flateStream(mapping)),
    );
    const original = await document.save({ useObjectStreams: false });
    const output = await compressPdf(
      makeFile(original),
      { kind: "target", bytes: 20 },
      ignoreProgress,
    );
    expect(output).toMatchObject({ ok: true, hitTarget: false, note: "lossless" });
    if (!output.ok) throw new Error("Expected a PDF result");
    const revised = await PDFDocument.load(output.bytes);
    const revisedFont = revised.context.lookup(font.ref, PDFDict);
    const unicode = revisedFont.lookup(PDFName.of("ToUnicode"));
    if (!(unicode instanceof PDFRawStream)) throw new Error("Missing the original Unicode map");
    expect(new TextDecoder().decode(decodePDFRawStream(unicode).decode())).toBe(mapping);
  });

  it("returns the protected original byte-for-byte even when the user permits rasterization", async () => {
    const doc = await documentWithForm();
    doc
      .getForm()
      .acroForm.dict.set(PDFName.of("XFA"), PDFString.of("Synthetic unsupported form data"));
    const original = await doc.save({ updateFieldAppearances: false });
    const result = await compressPdf(
      makeFile(original),
      { kind: "target", bytes: 20 },
      ignoreProgress,
      { allowRasterization: true },
    );
    expect(result).toMatchObject({
      ok: true,
      note: "protected",
      hitTarget: false,
      bytes: original,
    });
  });

  it("returns an already-compliant target without rewriting the PDF", async () => {
    const doc = await documentWithForm();
    const original = await doc.save();
    const result = await compressPdf(
      makeFile(original),
      { kind: "target", bytes: original.length },
      ignoreProgress,
    );
    expect(result).toMatchObject({ ok: true, hitTarget: true, bytes: original });
  });

  it("stops before any processing when canceled", async () => {
    const signal = AbortSignal.abort();
    const file = makeFile(new Uint8Array(0));
    await expect(
      compressPdf(file, { kind: "target", bytes: 20 }, ignoreProgress, { signal }),
    ).rejects.toMatchObject({ name: "AbortError" });
  });
});
