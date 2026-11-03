// Browser-only PDF compression: pages are re-rendered locally and re-encoded as JPEG.
// The file never leaves the device.

export type Preset = { scale: number; quality: number };

export const BEST: Preset = { scale: 2, quality: 0.85 };
export const BALANCED: Preset = { scale: 1.5, quality: 0.72 };
export const SMALLEST: Preset = { scale: 1.1, quality: 0.5 };
export type Level = "best" | "balanced" | "smallest";
export const PRESETS: Record<Level, Preset> = { best: BEST, balanced: BALANCED, smallest: SMALLEST };
export const LEVEL_LABEL: Record<Level, string> = { best: "Best quality", balanced: "Balanced", smallest: "Smallest file" };

// Ladder from best to lowest acceptable quality, used for target-size mode.
export const TARGET_LADDER: Preset[] = [
  { scale: 2, quality: 0.8 },
  { scale: 1.6, quality: 0.72 },
  { scale: 1.4, quality: 0.62 },
  { scale: 1.2, quality: 0.55 },
  { scale: 1.0, quality: 0.48 },
  { scale: 0.85, quality: 0.4 }, // floor: below this text gets hard to read
];

export function formatBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1024 / 1024).toFixed(2)} MB`;
}

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

async function render(data: ArrayBuffer, p: Preset, onProgress: (f: number) => void) {
  const pdfjs = await loadPdfJs();
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) }).promise;
  const out = await PDFDocument.create();
  let font: import("pdf-lib").PDFFont | undefined;
  const links: { page: number; rect: number[]; url?: string; dest?: number }[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: p.scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(vp.width);
    canvas.height = Math.ceil(vp.height);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    const blob: Blob = await new Promise((r) => canvas.toBlob((b) => r(b!), "image/jpeg", p.quality));
    const img = await out.embedJpg(await blob.arrayBuffer());
    // Keep original page dimensions and orientation.
    const outPage = out.addPage([base.width, base.height]);
    outPage.drawImage(img, { x: 0, y: 0, width: base.width, height: base.height });
    // Invisible text layer so text stays selectable/searchable (ATS-safe).
    font ??= await out.embedFont(StandardFonts.Helvetica);
    const [vx, vy] = [page.view[0] ?? 0, page.view[1] ?? 0];
    const tc = await page.getTextContent();
    for (const it of tc.items as { str?: string; transform?: number[] }[]) {
      const s = (it.str ?? "").replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
      if (!s.trim() || !it.transform) continue;
      const [, , c, d, e, f] = it.transform as [number, number, number, number, number, number];
      const size = Math.hypot(c, d) || 10;
      try { outPage.drawText(s, { x: e - vx, y: f - vy, size, font, opacity: 0 }); } catch { /* skip unencodable */ }
    }
    // Remember links so they can be re-attached after rendering.
    try {
      for (const a of (await page.getAnnotations()) as { subtype?: string; rect?: number[]; url?: string; dest?: unknown }[]) {
        if (a.subtype !== "Link" || !a.rect) continue;
        const rect = [a.rect[0]! - vx, a.rect[1]! - vy, a.rect[2]! - vx, a.rect[3]! - vy];
        if (a.url) links.push({ page: i - 1, rect, url: a.url });
        else if (a.dest) {
          const d = typeof a.dest === "string" ? await doc.getDestination(a.dest) : (a.dest as unknown[]);
          if (d?.[0] && typeof d[0] === "object") links.push({ page: i - 1, rect, dest: await doc.getPageIndex(d[0] as never) });
          else if (typeof d?.[0] === "number") links.push({ page: i - 1, rect, dest: d[0] as number });
        }
      }
    } catch { /* annotations unreadable: skip */ }
    canvas.width = canvas.height = 0;
    onProgress(i / doc.numPages);
  }
  await doc.cleanup?.();
  const { PDFName, PDFString } = await import("pdf-lib");
  const pages = out.getPages();
  for (const l of links) {
    const pg = pages[l.page];
    if (!pg) continue;
    const target = l.dest !== undefined ? pages[l.dest] : undefined;
    if (l.dest !== undefined && !target) continue;
    const annot = out.context.obj({
      Type: "Annot", Subtype: "Link", Rect: l.rect, Border: [0, 0, 0],
      ...(l.url ? { A: { Type: "Action", S: "URI", URI: PDFString.of(l.url) } } : { Dest: [target!.ref, PDFName.of("Fit")] }),
    });
    pg.node.addAnnot(out.context.register(annot));
  }
  return out.save();
}

export type Note = "lossless" | "already-optimized" | "best-effort" | "forms-kept";
export type Result =
  | { ok: true; bytes: Uint8Array; size: number; hitTarget: boolean | null; note?: Note }
  | { ok: false; reason: "no-gain" | "target-unreachable"; bestSize?: number | undefined };

// Lossless fallback: rewrite the PDF structure without touching image quality.
async function lossless(data: ArrayBuffer, original: number, forms = false): Promise<Result> {
  try {
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.load(data.slice(0), { ignoreEncryption: true });
    const bytes = await doc.save({ useObjectStreams: true });
    if (bytes.length < original) return { ok: true, bytes, size: bytes.length, hitTarget: null, note: forms ? "forms-kept" : "lossless" };
  } catch { /* fall through to original */ }
  const bytes = new Uint8Array(data.slice(0));
  return { ok: true, bytes, size: bytes.length, hitTarget: null, note: forms ? "forms-kept" : "already-optimized" };
}

// Keep the PDF structure (forms, links, bookmarks) and only re-encode large embedded photos as JPEG.
export async function recompressImages(data: ArrayBuffer, p: Preset): Promise<Uint8Array | null> {
  const { PDFDocument, PDFName, PDFRawStream, PDFNumber } = await import("pdf-lib");
  const doc = await PDFDocument.load(data.slice(0), { ignoreEncryption: true });
  const maxSide = Math.round(1100 * p.scale);
  let changed = 0;
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    const d = obj.dict;
    if (d.get(PDFName.of("Subtype"))?.toString() !== "/Image") continue;
    const filter = d.get(PDFName.of("Filter"))?.toString();
    const cs = d.get(PDFName.of("ColorSpace"))?.toString();
    const w = (d.get(PDFName.of("Width")) as unknown as { asNumber?: () => number })?.asNumber?.() ?? 0;
    const h = (d.get(PDFName.of("Height")) as unknown as { asNumber?: () => number })?.asNumber?.() ?? 0;
    const bpc = (d.get(PDFName.of("BitsPerComponent")) as unknown as { asNumber?: () => number })?.asNumber?.() ?? 8;
    if (w * h < 250_000 || obj.contents.length < 60_000 || d.get(PDFName.of("ImageMask")) || d.get(PDFName.of("DecodeParms")) || bpc !== 8) continue;
    let bmp: ImageBitmap | null = null;
    try {
      if (filter === "/DCTDecode" && (cs === "/DeviceRGB" || cs === "/DeviceGray")) {
        bmp = await createImageBitmap(new Blob([obj.contents as BlobPart], { type: "image/jpeg" }));
      } else if (filter === "/FlateDecode" && (cs === "/DeviceRGB" || cs === "/DeviceGray")) {
        const raw = new Uint8Array(await new Response(new Blob([obj.contents as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
        const ch = cs === "/DeviceRGB" ? 3 : 1;
        if (raw.length < w * h * ch) continue;
        const px = new Uint8ClampedArray(w * h * 4);
        for (let i = 0, j = 0; i < w * h; i++, j += ch) { px[i * 4] = raw[j]!; px[i * 4 + 1] = raw[j + (ch - 1 ? 1 : 0)]!; px[i * 4 + 2] = raw[j + (ch - 1 ? 2 : 0)]!; px[i * 4 + 3] = 255; }
        bmp = await createImageBitmap(new ImageData(px, w, h));
      }
    } catch { bmp = null; }
    if (!bmp) continue;
    const k = Math.min(1, maxSide / Math.max(w, h));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const jpg = new Uint8Array(await (await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", p.quality))).arrayBuffer());
    c.width = c.height = 0;
    if (jpg.length >= obj.contents.length) continue;
    const nd = d.clone(doc.context);
    nd.set(PDFName.of("Filter"), PDFName.of("DCTDecode"));
    nd.set(PDFName.of("Width"), PDFNumber.of(Math.round(w * k)));
    nd.set(PDFName.of("Height"), PDFNumber.of(Math.round(h * k)));
    nd.set(PDFName.of("ColorSpace"), PDFName.of("DeviceRGB"));
    nd.set(PDFName.of("Length"), PDFNumber.of(jpg.length));
    doc.context.assign(ref, PDFRawStream.of(nd, jpg));
    changed++;
  }
  if (!changed) return null;
  return doc.save({ useObjectStreams: true });
}

async function formFieldCount(data: ArrayBuffer) {
  try {
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.load(data.slice(0), { ignoreEncryption: true });
    return doc.getForm().getFields().length;
  } catch { return 0; }
}

export async function compressPdf(
  file: File,
  mode: { kind: "preset"; preset: Preset } | { kind: "target"; bytes: number },
  onProgress: (f: number, label: string) => void,
): Promise<Result> {
  const data = await file.arrayBuffer();
  // Fillable forms would be flattened by re-rendering, so keep them intact with lossless-only compression.
  if ((await formFieldCount(data)) > 0) {
    const preset = mode.kind === "preset" ? mode.preset : BALANCED;
    try {
      const bytes = await recompressImages(data, preset);
      onProgress(1, "Compressing images");
      if (bytes && bytes.length < file.size) {
        const hit = mode.kind === "target" ? bytes.length <= mode.bytes : null;
        return { ok: true, bytes, size: bytes.length, hitTarget: hit, note: "forms-kept" };
      }
    } catch { /* fall back to lossless */ }
    return lossless(data, file.size, true);
  }
  if (mode.kind === "preset" && mode.preset === BEST) {
    const l = await lossless(data, file.size);
    if (l.ok && l.size <= file.size * 0.85) return l; // big structural win with zero quality change
  }
  if (mode.kind === "preset") {
    const bytes = await render(data, mode.preset, (f) => onProgress(f, "Compressing pages"));
    if (bytes.length >= file.size) return lossless(data, file.size);
    return { ok: true, bytes, size: bytes.length, hitTarget: null };
  }
  let best: Uint8Array | null = null;
  for (let s = 0; s < TARGET_LADDER.length; s++) {
    const bytes = await render(data, TARGET_LADDER[s]!, (f) =>
      onProgress((s + f) / TARGET_LADDER.length, `Attempt ${s + 1} of ${TARGET_LADDER.length}`),
    );
    if (!best || bytes.length < best.length) best = bytes;
    if (bytes.length <= mode.bytes) {
      if (bytes.length >= file.size) return lossless(data, file.size);
      return { ok: true, bytes, size: bytes.length, hitTarget: true };
    }
  }
  // Target not reachable readably: hand back the smallest readable version, clearly labeled — never claim the target.
  if (!best || best.length >= file.size) return lossless(data, file.size);
  return { ok: true, bytes: best, size: best.length, hitTarget: false, note: "best-effort" };
}

// Free usage counter (local for now; server-side enforcement comes with accounts).
export const FREE_DAILY = 3;
const KEY = "shrinkpdf-usage";
export function getUsage(): number {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}");
    return v.d === new Date().toDateString() ? v.n : 0;
  } catch {
    return 0;
  }
}
export function addUsage() {
  const n = getUsage() + 1;
  localStorage.setItem(KEY, JSON.stringify({ d: new Date().toDateString(), n }));
  return n;
}

// Render one page of a PDF (original or compressed) to an image URL for previews.
export async function renderPreview(data: ArrayBuffer | Uint8Array, pageNo: number, scale = 2) {
  const pdfjs = await loadPdfJs();
  const bytes = data instanceof Uint8Array ? data.slice() : new Uint8Array(data.slice(0));
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  const n = Math.min(Math.max(1, pageNo), doc.numPages);
  const page = await doc.getPage(n);
  const vp = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
  const url = canvas.toDataURL("image/png");
  const pages = doc.numPages;
  await doc.cleanup?.();
  return { url, pages };
}

export type Feasibility =
  | { level: "ok" }
  | { level: "heavy"; quality: number; suggest: number | null }
  | { level: "impossible"; minBytes: number; suggest: number | null };

// Pure decision rule (tested): given estimated output size per ladder step, judge the target.
export function judgeFeasibility(estimates: number[], target: number, options = [10, 5, 2, 1]): Feasibility {
  const MB = 1024 * 1024;
  const idx = estimates.findIndex((e) => e <= target);
  const min = Math.min(...estimates);
  const suggestFor = (need: number) => [...options].sort((a, b) => a - b).find((o) => o * MB >= need) ?? null;
  if (idx === -1) return { level: "impossible", minBytes: min, suggest: suggestFor(min * 1.1) };
  if (idx >= TARGET_LADDER.length - 2) {
    return { level: "heavy", quality: Math.round(TARGET_LADDER[idx]!.quality * 100), suggest: suggestFor(estimates[2]! * 1.1) };
  }
  return { level: "ok" };
}

// Estimate output sizes by sampling up to 2 pages at each ladder step, scaled to page count.
export async function estimateSizes(file: File): Promise<number[]> {
  const pdfjs = await loadPdfJs();
  const { PDFDocument } = await import("pdf-lib");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const samples = [...new Set([1, Math.ceil(doc.numPages / 2)])];
  const out: number[] = [];
  for (const p of TARGET_LADDER) {
    let total = 0;
    for (const n of samples) {
      const page = await doc.getPage(n);
      const vp = page.getViewport({ scale: p.scale });
      const c = document.createElement("canvas");
      c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise;
      const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), "image/jpeg", p.quality));
      total += blob.size;
      c.width = c.height = 0;
    }
    out.push((total / samples.length) * doc.numPages + 2000);
  }
  await doc.cleanup?.();
  void PDFDocument;
  return out;
}

// ATS check: count extractable characters on the first pages.
export async function selectableTextChars(data: ArrayBuffer | Uint8Array, maxPages = 3): Promise<number> {
  const pdfjs = await loadPdfJs();
  const bytes = data instanceof Uint8Array ? data.slice() : new Uint8Array(data.slice(0));
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  let n = 0;
  for (let i = 1; i <= Math.min(maxPages, doc.numPages); i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    for (const it of tc.items as { str?: string }[]) n += (it.str ?? "").trim().length;
  }
  await doc.cleanup?.();
  return n;
}

// Upload-portal presets (target size in MB).
export const PORTAL_PRESETS = [
  { label: "Job Board", mb: 2 },
  { label: "IRS / Tax", mb: 5 },
  { label: "Email", mb: 10 },
] as const;

// ---------- Integrity checks (what matters survives) ----------
export type PdfFacts = { pages: number; textChars: number; links: number; formFields: number; pageSigs: string[] };

export async function inspectPdf(data: ArrayBuffer | Uint8Array): Promise<PdfFacts> {
  const pdfjs = await loadPdfJs();
  const bytes = data instanceof Uint8Array ? data.slice() : new Uint8Array(data.slice(0));
  const formFields = await formFieldCount(bytes.buffer.slice(0) as ArrayBuffer);
  const doc = await pdfjs.getDocument({ data: bytes }).promise;
  let textChars = 0, links = 0;
  const pageSigs: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    const txt = (tc.items as { str?: string }[]).map((t) => t.str ?? "").join("");
    textChars += txt.replace(/\s/g, "").length;
    if (i <= 50) pageSigs.push(txt.replace(/\s+/g, "").slice(0, 40));
    try { links += ((await page.getAnnotations()) as { subtype?: string }[]).filter((a) => a.subtype === "Link").length; } catch { /* ignore */ }
  }
  await doc.cleanup?.();
  return { pages: doc.numPages, textChars, links, formFields, pageSigs };
}

export type Check = { key: "text" | "links" | "forms" | "order"; ok: boolean | null; label: string };

// Pure rule (tested): compare original vs compressed facts.
export function judgeIntegrity(a: PdfFacts, b: PdfFacts): Check[] {
  const sameOrder = a.pages === b.pages && a.pageSigs.every((sig, i) => !sig || sig === b.pageSigs[i]);
  return [
    a.textChars === 0
      ? { key: "text", ok: null, label: "No selectable text in the original (likely a scan)" }
      : b.textChars >= a.textChars * 0.8
        ? { key: "text", ok: true, label: "Text is still selectable and searchable" }
        : { key: "text", ok: false, label: "Some text is no longer selectable" },
    a.links === 0
      ? { key: "links", ok: null, label: "No links in this PDF" }
      : { key: "links", ok: b.links >= a.links, label: b.links >= a.links ? `All ${a.links} links still work` : `${b.links} of ${a.links} links kept` },
    a.formFields === 0
      ? { key: "forms", ok: null, label: "No fillable form fields" }
      : { key: "forms", ok: b.formFields >= a.formFields, label: b.formFields >= a.formFields ? `All ${a.formFields} form fields still fillable` : `${b.formFields} of ${a.formFields} form fields kept` },
    { key: "order", ok: sameOrder, label: sameOrder ? a.pages === 1 ? "Page kept intact" : `All ${a.pages} pages, in the original order` : `Page count or order changed (${a.pages} → ${b.pages})` },
  ];
}
