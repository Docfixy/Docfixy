// Browser-only PDF compression: pages are re-rendered locally and re-encoded as JPEG.
// The file never leaves the device.

export type Preset = { scale: number; quality: number };

export const STANDARD: Preset = { scale: 1.5, quality: 0.72 };
export const STRONG: Preset = { scale: 1.1, quality: 0.5 };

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
    canvas.width = canvas.height = 0;
    onProgress(i / doc.numPages);
  }
  await doc.cleanup?.();
  return out.save();
}

export type Note = "lossless" | "already-optimized" | "best-effort";
export type Result =
  | { ok: true; bytes: Uint8Array; size: number; hitTarget: boolean | null; note?: Note }
  | { ok: false; reason: "no-gain" | "target-unreachable"; bestSize?: number | undefined };

// Lossless fallback: rewrite the PDF structure without touching image quality.
async function lossless(data: ArrayBuffer, original: number): Promise<Result> {
  try {
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.load(data.slice(0), { ignoreEncryption: true });
    const bytes = await doc.save({ useObjectStreams: true });
    if (bytes.length < original) return { ok: true, bytes, size: bytes.length, hitTarget: null, note: "lossless" };
  } catch { /* fall through to original */ }
  const bytes = new Uint8Array(data.slice(0));
  return { ok: true, bytes, size: bytes.length, hitTarget: null, note: "already-optimized" };
}

export async function compressPdf(
  file: File,
  mode: { kind: "preset"; preset: Preset } | { kind: "target"; bytes: number },
  onProgress: (f: number, label: string) => void,
): Promise<Result> {
  const data = await file.arrayBuffer();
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
