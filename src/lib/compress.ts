// PDFs stay in the browser. Preserve their structure unless the user opts into rasterizing.
import type { PDFDocument as PdfLibDocument, PDFRawStream, PDFRef as ImageRef } from "pdf-lib";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

export type Preset = { scale: number; quality: number };

export const BEST: Preset = { scale: 2, quality: 0.85 };
export const BALANCED: Preset = { scale: 1.5, quality: 0.72 };
export const SMALLEST: Preset = { scale: 1.1, quality: 0.5 };
export type Level = "best" | "balanced" | "smallest";
export const PRESETS: Record<Level, Preset> = {
  best: BEST,
  balanced: BALANCED,
  smallest: SMALLEST,
};
export const LEVEL_LABEL: Record<Level, string> = {
  best: "Best quality",
  balanced: "Balanced",
  smallest: "Smallest file",
};

// Ladder from best to lowest acceptable quality, used for target-size mode.
export const TARGET_LADDER: Preset[] = [
  { scale: 2, quality: 0.8 },
  { scale: 1.6, quality: 0.72 },
  { scale: 1.4, quality: 0.62 },
  { scale: 1.2, quality: 0.55 },
  { scale: 1.0, quality: 0.48 },
  { scale: 0.85, quality: 0.4 }, // floor: below this text gets hard to read
];

const BYTES_PER_MB = 1_000_000;

export function targetBytes(mb: number) {
  return Math.round(mb * BYTES_PER_MB);
}

export function formatBytes(bytes: number) {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < BYTES_PER_MB) return `${(bytes / 1000).toFixed(1)} KB`;
  return `${(bytes / BYTES_PER_MB).toFixed(2)} MB`;
}

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

// A PDF.js loading task owns its worker and all page resources.
async function withPdf<T>(
  data: Uint8Array,
  signal: AbortSignal | undefined,
  processPdf: (doc: PDFDocumentProxy) => Promise<T>,
): Promise<T> {
  signal?.throwIfAborted();
  const pdfjs = await loadPdfJs();
  signal?.throwIfAborted();
  const task = pdfjs.getDocument({ data });
  let destroying: Promise<void> | undefined;
  const destroy = () => (destroying ??= task.destroy().catch(() => {}));
  const onAbort = () => {
    void destroy();
  };
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    const doc = await task.promise;
    signal?.throwIfAborted();
    return await processPdf(doc);
  } catch (error) {
    signal?.throwIfAborted();
    throw error;
  } finally {
    signal?.removeEventListener("abort", onAbort);
    await destroy();
  }
}

const MAX_CANVAS_SIDE = 8192;
const MAX_CANVAS_PIXELS = 12_000_000;

async function renderPage<T>(
  page: PDFPageProxy,
  scale: number,
  process: (canvas: HTMLCanvasElement) => T | Promise<T>,
  signal?: AbortSignal,
) {
  signal?.throwIfAborted();
  const { width, height } = page.getViewport({ scale: 1 });
  const boundedScale = Math.min(
    scale,
    MAX_CANVAS_SIDE / width,
    MAX_CANVAS_SIDE / height,
    Math.sqrt(MAX_CANVAS_PIXELS / (width * height)),
  );
  const viewport = page.getViewport({ scale: boundedScale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const canvasContext = canvas.getContext("2d");
  if (!canvasContext) throw new Error("Could not create a PDF rendering canvas.");
  const task = page.render({ canvasContext, viewport, canvas, background: "#fff" });
  const onAbort = () => task.cancel();
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    await task.promise;
    signal?.throwIfAborted();
    return await process(canvas);
  } finally {
    signal?.removeEventListener("abort", onAbort);
    canvas.width = canvas.height = 0;
    page.cleanup();
  }
}

function jpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not encode a PDF page as JPEG."));
      },
      "image/jpeg",
      quality,
    ),
  );
}

async function render(
  doc: PDFDocumentProxy,
  preset: Preset,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
) {
  const { PDFDocument, StandardFonts, PDFName, PDFString, degrees } = await import("pdf-lib");
  const out = await PDFDocument.create();
  const font = await out.embedFont(StandardFonts.Helvetica);
  const links: { page: number; rect: number[]; url?: string; dest?: number }[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    signal?.throwIfAborted();
    const page = await doc.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const toOutput = (x: number, y: number) => {
      const [left = 0, top = 0] = base.convertToViewportPoint(x, y);
      return [left, base.height - top] as const;
    };
    const blob = await renderPage(
      page,
      preset.scale,
      (canvas) => jpeg(canvas, preset.quality),
      signal,
    );
    const img = await out.embedJpg(await blob.arrayBuffer());
    const outPage = out.addPage([base.width, base.height]);
    outPage.drawImage(img, { x: 0, y: 0, width: base.width, height: base.height });
    // This is a best-effort text layer for opt-in rasterization.
    for (const item of (await page.getTextContent()).items) {
      if (!("str" in item)) continue;
      const text = [...item.str]
        .map((character) => {
          try {
            font.encodeText(character);
            return character;
          } catch {
            return " ";
          }
        })
        .join("");
      if (!text.trim()) continue;
      const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = item.transform;
      const [x, y] = toOutput(e, f);
      const [nextX, nextY] = toOutput(e + a, f + b);
      const angle = (Math.atan2(nextY - y, nextX - x) * 180) / Math.PI;
      outPage.drawText(text, {
        x,
        y,
        size: Math.hypot(c, d) || 10,
        font,
        opacity: 0,
        rotate: degrees(angle),
      });
    }
    try {
      for (const annotation of await page.getAnnotations()) {
        if (annotation.subtype !== "Link" || !annotation.rect) continue;
        const rect = [
          ...toOutput(annotation.rect[0], annotation.rect[1]),
          ...toOutput(annotation.rect[2], annotation.rect[3]),
        ];
        const bounds = [
          Math.min(rect[0], rect[2]),
          Math.min(rect[1], rect[3]),
          Math.max(rect[0], rect[2]),
          Math.max(rect[1], rect[3]),
        ];
        if (annotation.url) links.push({ page: i - 1, rect: bounds, url: annotation.url });
        else {
          const destination = await linkDestination(doc, annotation.dest);
          if (destination) links.push({ page: i - 1, rect: bounds, dest: destination[0] });
        }
      }
    } catch {
      /* Some annotation formats cannot be represented in the rasterized output. */
    }
    onProgress(i / doc.numPages);
  }
  const pages = out.getPages();
  for (const link of links) {
    const page = pages[link.page];
    if (!page) continue;
    const target = link.dest === undefined ? undefined : pages[link.dest];
    if (!link.url && !target) continue;
    const annotation = out.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: link.rect,
      Border: [0, 0, 0],
      ...(link.url
        ? { A: { Type: "Action", S: "URI", URI: PDFString.of(link.url) } }
        : { Dest: [target!.ref, PDFName.of("Fit")] }),
    });
    page.node.addAnnot(out.context.register(annotation));
  }
  signal?.throwIfAborted();
  return out.save();
}

export type Note =
  "lossless" | "already-optimized" | "best-effort" | "forms-kept" | "structure-kept" | "protected";
export type Result =
  | { ok: true; bytes: Uint8Array; size: number; hitTarget: boolean | null; note?: Note }
  | { ok: false; reason: "no-gain" | "target-unreachable"; bestSize?: number | undefined };

type CompressionMode = { kind: "preset"; preset: Preset } | { kind: "target"; bytes: number };
type CompressionOptions = { allowRasterization?: boolean; signal?: AbortSignal };
type ImageStream = [ImageRef, PDFRawStream];
const SAVE_OPTIONS = {
  useObjectStreams: true,
  updateFieldAppearances: false,
  addDefaultPage: false,
};

async function formInfo(doc: PdfLibDocument) {
  const { PDFDict, PDFName, PDFSignature } = await import("pdf-lib");
  const form = doc.catalog.lookupMaybe(PDFName.of("AcroForm"), PDFDict);
  const hasXfa = Boolean(form?.has(PDFName.of("XFA")));
  const fields = form && !hasXfa ? doc.getForm().getFields() : [];
  const signed =
    doc.catalog.has(PDFName.of("Perms")) ||
    fields.some(
      (field) => field instanceof PDFSignature && field.acroField.dict.has(PDFName.of("V")),
    );
  return { fields, protected: hasXfa || signed };
}

// Work from the original image streams for each quality level, never a prior JPEG candidate.
async function recompressImages(
  doc: PdfLibDocument,
  streams: ImageStream[],
  preset: Preset,
  signal?: AbortSignal,
) {
  const { decodePDFRawStream, PDFArray, PDFName, PDFRawStream, PDFNumber } =
    await import("pdf-lib");
  const filterKey = PDFName.of("Filter");
  const jpegFilter = PDFName.of("DCTDecode");
  const asciiFilter = PDFName.of("ASCII85Decode");
  const maxSide = Math.round(1100 * preset.scale);
  const changed: ImageStream[] = [];
  try {
    for (const [ref, stream] of streams) {
      signal?.throwIfAborted();
      const dict = stream.dict;
      const colorSpace = dict.get(PDFName.of("ColorSpace"))?.toString();
      const width = dict.lookupMaybe(PDFName.of("Width"), PDFNumber)?.asNumber() ?? 0;
      const height = dict.lookupMaybe(PDFName.of("Height"), PDFNumber)?.asNumber() ?? 0;
      if (!width || !height || width * height < 250_000 || width * height > MAX_CANVAS_PIXELS)
        continue;
      if (colorSpace !== "/DeviceRGB" && colorSpace !== "/DeviceGray") continue;
      let bitmap: ImageBitmap;
      try {
        const filter = dict.lookup(filterKey);
        const wrappedJpeg =
          filter instanceof PDFArray &&
          filter.size() === 2 &&
          filter.lookup(0) === asciiFilter &&
          filter.lookup(1) === jpegFilter;
        if (filter === jpegFilter || wrappedJpeg) {
          let source = stream.contents;
          if (wrappedJpeg) {
            // ASCII85 can expand runs of zero bytes. Bound the input before decoding it.
            if (source.length > MAX_CANVAS_PIXELS) continue;
            const wrapper = dict.clone(doc.context);
            wrapper.set(filterKey, asciiFilter);
            source = decodePDFRawStream(PDFRawStream.of(wrapper, source)).decode();
          }
          bitmap = await createImageBitmap(
            new Blob([source.slice() as Uint8Array<ArrayBuffer>], { type: "image/jpeg" }),
            { imageOrientation: "none" },
          );
        } else if (filter === PDFName.of("FlateDecode")) {
          const source = new Blob([stream.contents.slice() as Uint8Array<ArrayBuffer>]);
          const reader = source
            .stream()
            .pipeThrough(new DecompressionStream("deflate"))
            .getReader();
          const channels = colorSpace === "/DeviceRGB" ? 3 : 1;
          const expected = width * height * channels;
          const raw = new Uint8Array(expected);
          let offset = 0;
          try {
            for (;;) {
              signal?.throwIfAborted();
              const { done, value } = await reader.read();
              if (done) break;
              raw.set(value, offset);
              offset += value.length;
            }
          } finally {
            await reader.cancel().catch(() => {});
          }
          if (offset !== expected) continue;
          const pixels = new Uint8ClampedArray(width * height * 4);
          for (let i = 0, j = 0; j < raw.length; i += 4, j += channels) {
            pixels[i] = raw[j]!;
            pixels[i + 1] = raw[j + (channels === 3 ? 1 : 0)]!;
            pixels[i + 2] = raw[j + (channels === 3 ? 2 : 0)]!;
            pixels[i + 3] = 255;
          }
          bitmap = await createImageBitmap(new ImageData(pixels, width, height));
        } else continue;
      } catch {
        signal?.throwIfAborted();
        continue;
      }
      const canvas = document.createElement("canvas");
      try {
        signal?.throwIfAborted();
        if (bitmap.width !== width || bitmap.height !== height) continue;
        const scale = Math.min(1, maxSide / Math.max(width, height));
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const context = canvas.getContext("2d");
        if (!context) continue;
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const bytes = new Uint8Array(await (await jpeg(canvas, preset.quality)).arrayBuffer());
        if (bytes.length >= stream.contents.length) continue;
        const updated = dict.clone(doc.context);
        updated.set(filterKey, jpegFilter);
        updated.set(PDFName.of("Width"), PDFNumber.of(canvas.width));
        updated.set(PDFName.of("Height"), PDFNumber.of(canvas.height));
        updated.set(PDFName.of("ColorSpace"), PDFName.of("DeviceRGB"));
        updated.set(PDFName.of("Length"), PDFNumber.of(bytes.length));
        doc.context.assign(ref, PDFRawStream.of(updated, bytes));
        changed.push([ref, stream]);
      } catch {
        signal?.throwIfAborted();
      } finally {
        bitmap.close();
        canvas.width = canvas.height = 0;
      }
    }
    signal?.throwIfAborted();
    return changed.length ? await doc.save(SAVE_OPTIONS) : null;
  } finally {
    for (const [ref, original] of changed) doc.context.assign(ref, original);
  }
}

export async function compressPdf(
  file: File,
  mode: CompressionMode,
  onProgress: (fraction: number, label: string) => void,
  { allowRasterization = false, signal }: CompressionOptions = {},
): Promise<Result> {
  const { PDFDocument, PDFName, PDFRawStream, PDFNumber, PDFRef } = await import("pdf-lib");
  signal?.throwIfAborted();
  onProgress(0, "Reading PDF");
  const original = new Uint8Array(await file.arrayBuffer());
  signal?.throwIfAborted();
  let best: { bytes: Uint8Array; note?: Note } = { bytes: original, note: "already-optimized" };
  const select = (bytes: Uint8Array | null, note?: Note) => {
    if (bytes && bytes.length < best.bytes.length) best = note ? { bytes, note } : { bytes };
  };
  const hitsTarget = () => mode.kind === "target" && best.bytes.length <= mode.bytes;
  const finish = (): Result => {
    signal?.throwIfAborted();
    onProgress(1, "PDF ready");
    return {
      ok: true,
      ...best,
      size: best.bytes.length,
      hitTarget: mode.kind === "target" ? hitsTarget() : null,
    };
  };
  const doc = await PDFDocument.load(original, { updateMetadata: false });
  const form = await formInfo(doc);
  if (form.protected) {
    best.note = "protected";
    return finish();
  }
  if (hitsTarget()) return finish();

  onProgress(0.05, "Optimizing PDF structure");
  select(await doc.save(SAVE_OPTIONS), "lossless");
  if (hitsTarget()) return finish();

  const excluded = [
    "ImageMask",
    "Decode",
    "DecodeParms",
    "Mask",
    "SMask",
    "SMaskInData",
    "Alternates",
    "OPI",
  ].map(PDFName.of);
  const objects = doc.context.enumerateIndirectObjects();
  const masks = new Set<ImageRef>();
  for (const [, object] of objects) {
    if (!(object instanceof PDFRawStream)) continue;
    for (const key of [PDFName.of("Mask"), PDFName.of("SMask")]) {
      const mask = object.dict.get(key);
      if (mask instanceof PDFRef) masks.add(mask);
    }
  }
  const streams = objects.filter((entry): entry is ImageStream => {
    const [ref, stream] = entry;
    if (!(stream instanceof PDFRawStream) || stream.contents.length < 60_000 || masks.has(ref))
      return false;
    const dict = stream.dict;
    return (
      dict.get(PDFName.of("Subtype"))?.toString() === "/Image" &&
      dict.lookupMaybe(PDFName.of("BitsPerComponent"), PDFNumber)?.asNumber() === 8 &&
      !excluded.some((key) => dict.has(key))
    );
  });
  const presets = mode.kind === "target" ? TARGET_LADDER : [mode.preset];
  const canRasterize = allowRasterization && !form.fields.length;
  if (streams.length) {
    for (const [index, preset] of presets.entries()) {
      signal?.throwIfAborted();
      onProgress(
        0.1 + ((canRasterize ? 0.3 : 0.85) * index) / presets.length,
        "Optimizing embedded images",
      );
      select(
        await recompressImages(doc, streams, preset, signal),
        form.fields.length ? "forms-kept" : "structure-kept",
      );
      if (hitsTarget()) return finish();
    }
  }
  if (!canRasterize) return finish();

  await withPdf(original.slice(), signal, async (pdf) => {
    for (const [index, preset] of presets.entries()) {
      const bytes = await render(
        pdf,
        preset,
        (fraction) =>
          onProgress(
            0.4 + (0.6 * (index + fraction)) / presets.length,
            `Rendering pages · attempt ${index + 1} of ${presets.length}`,
          ),
        signal,
      );
      select(
        bytes,
        mode.kind === "target" && bytes.length > mode.bytes ? "best-effort" : undefined,
      );
      if (hitsTarget()) break;
    }
  });
  return finish();
}

// Render one page of a PDF (original or compressed) to an image URL for previews.
export async function renderPreview(
  data: ArrayBuffer | Uint8Array,
  pageNo: number,
  scale = 2,
  signal?: AbortSignal,
) {
  const bytes = data instanceof Uint8Array ? data.slice() : new Uint8Array(data.slice(0));
  return withPdf(bytes, signal, async (doc) => {
    const page = await doc.getPage(Math.min(Math.max(1, pageNo), doc.numPages));
    const url = await renderPage(page, scale, (canvas) => canvas.toDataURL("image/png"), signal);
    return { url, pages: doc.numPages };
  });
}

export type Feasibility =
  | { level: "ok" }
  | { level: "heavy"; quality: number; suggest: number | null }
  | { level: "impossible"; minBytes: number; suggest: number | null };

// Pure decision rule (tested): given estimated output size per ladder step, judge the target.
export function judgeFeasibility(
  estimates: number[],
  target: number,
  options = [10, 5, 2, 1],
): Feasibility {
  const idx = estimates.findIndex((e) => e <= target);
  const min = Math.min(...estimates);
  const suggestFor = (need: number) =>
    [...options].sort((a, b) => a - b).find((o) => targetBytes(o) >= need) ?? null;
  if (idx === -1) return { level: "impossible", minBytes: min, suggest: suggestFor(min * 1.1) };
  if (idx >= TARGET_LADDER.length - 2) {
    return {
      level: "heavy",
      quality: Math.round(TARGET_LADDER[idx]!.quality * 100),
      suggest: suggestFor(estimates[2]! * 1.1),
    };
  }
  return { level: "ok" };
}

// Estimate rasterized output sizes from up to two representative pages.
export async function estimateSizes(file: File, signal?: AbortSignal): Promise<number[]> {
  signal?.throwIfAborted();
  return withPdf(new Uint8Array(await file.arrayBuffer()), signal, async (doc) => {
    const samples = [...new Set([1, Math.ceil(doc.numPages / 2)])];
    const estimates: number[] = [];
    for (const preset of TARGET_LADDER) {
      let total = 0;
      for (const number of samples) {
        signal?.throwIfAborted();
        const page = await doc.getPage(number);
        const image = await renderPage(
          page,
          preset.scale,
          (canvas) => jpeg(canvas, preset.quality),
          signal,
        );
        total += image.size;
      }
      estimates.push((total / samples.length) * doc.numPages + 2000);
    }
    return estimates;
  });
}

// Upload-portal presets (target size in MB).
export const PORTAL_PRESETS = [
  { label: "Job Board", mb: 2 },
  { label: "IRS / Tax", mb: 5 },
  { label: "Email", mb: 10 },
] as const;

// Integrity checks compare what can be observed from both PDFs.
export type PdfFacts = {
  pages: number;
  pageText: string[];
  pageLinks: (string | null)[][];
  formFields: string[] | null;
};

async function linkDestination(
  doc: PDFDocumentProxy,
  destination: unknown,
): Promise<[number, ...unknown[]] | null> {
  const explicit =
    typeof destination === "string" ? await doc.getDestination(destination) : destination;
  if (!Array.isArray(explicit) || explicit.length === 0) return null;
  const [ref, ...view] = explicit;
  if (typeof ref === "number") return [ref, ...view];
  if (ref && typeof ref === "object" && "num" in ref && "gen" in ref)
    return [await doc.getPageIndex(ref), ...view];
  return null;
}

export async function inspectPdf(
  data: ArrayBuffer | Uint8Array,
  signal?: AbortSignal,
): Promise<PdfFacts> {
  const { PDFDocument, PDFName } = await import("pdf-lib");
  signal?.throwIfAborted();
  const bytes = data instanceof Uint8Array ? data.slice() : new Uint8Array(data.slice(0));
  let formFields: string[] | null = null;
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    const { fields, protected: hasUnsupportedFields } = await formInfo(doc);
    if (!hasUnsupportedFields) {
      formFields = fields
        .map((field) =>
          JSON.stringify({
            name: field.getName(),
            type: field.constructor.name,
            value: doc.context.lookup(field.acroField.dict.get(PDFName.of("V")))?.toString(),
            readOnly: field.isReadOnly(),
            widgets: field.acroField.getWidgets().length,
          }),
        )
        .sort();
    }
  } catch {
    /* Form inspection is unavailable. */
  }
  return withPdf(bytes, signal, async (doc) => {
    const pageText: string[] = [];
    const pageLinks: PdfFacts["pageLinks"] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      signal?.throwIfAborted();
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join("")
        .normalize("NFC")
        .replace(/\s+/g, " ")
        .trim();
      // Hash the full extracted text so inspection does not retain its contents.
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
      pageText.push(
        text
          ? Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join(
              "",
            )
          : "",
      );
      const links: (string | null)[] = [];
      try {
        for (const annotation of (await page.getAnnotations()).filter(
          (item) => item.subtype === "Link",
        )) {
          const destination = annotation.url ?? (await linkDestination(doc, annotation.dest));
          links.push(destination ? JSON.stringify([destination, annotation.rect]) : null);
        }
      } catch {
        links.push(null);
      }
      pageLinks.push(links.sort());
      page.cleanup();
    }
    return { pages: doc.numPages, pageText, pageLinks, formFields };
  });
}

export type Check = {
  key: "text" | "links" | "forms" | "order";
  ok: boolean | null;
  label: string;
};

export function judgeIntegrity(original: PdfFacts, output: PdfFacts): Check[] {
  const samePages = original.pages === output.pages;
  const originalText = original.pageText.some(Boolean);
  const sameText = JSON.stringify(original.pageText) === JSON.stringify(output.pageText);
  const beforeLinks = original.pageLinks.flat();
  const afterLinks = output.pageLinks.flat();
  const unknownLinks = beforeLinks.includes(null) || afterLinks.includes(null);
  const sameLinks = JSON.stringify(original.pageLinks) === JSON.stringify(output.pageLinks);
  const sameForms = JSON.stringify(original.formFields) === JSON.stringify(output.formFields);
  const canCompareOrder =
    original.pageText.every(Boolean) &&
    JSON.stringify([...original.pageText].sort()) === JSON.stringify([...output.pageText].sort());
  return [
    !originalText
      ? { key: "text", ok: null, label: "No selectable text found in the original" }
      : {
          key: "text",
          ok: sameText,
          label: sameText
            ? "Extractable text matches on every page"
            : "Extractable text differs from the original",
        },
    unknownLinks
      ? { key: "links", ok: null, label: "Some link details could not be verified" }
      : beforeLinks.length === 0 && afterLinks.length === 0
        ? { key: "links", ok: null, label: "No links found in this PDF" }
        : {
            key: "links",
            ok: sameLinks,
            label: sameLinks
              ? "Link destinations and positions match"
              : "Link destinations or positions differ",
          },
    !original.formFields || !output.formFields
      ? { key: "forms", ok: null, label: "Form fields could not be verified" }
      : original.formFields.length === 0 && output.formFields.length === 0
        ? { key: "forms", ok: null, label: "No fillable form fields found" }
        : {
            key: "forms",
            ok: sameForms,
            label: sameForms
              ? "Form field names, types, and values match"
              : "Form field details differ",
          },
    !samePages
      ? {
          key: "order",
          ok: false,
          label: `Page count changed (${original.pages} → ${output.pages})`,
        }
      : original.pages <= 1
        ? { key: "order", ok: true, label: `Page count matches (${original.pages})` }
        : canCompareOrder
          ? {
              key: "order",
              ok: sameText,
              label: sameText
                ? `${original.pages} pages with matching text order`
                : "Page text order changed",
            }
          : {
              key: "order",
              ok: null,
              label: `${original.pages} pages retained. Page order could not be verified.`,
            },
  ];
}
