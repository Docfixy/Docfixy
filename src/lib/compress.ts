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
  const { PDFDocument } = await import("pdf-lib");
  const doc = await pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) }).promise;
  const out = await PDFDocument.create();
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
    out.addPage([base.width, base.height]).drawImage(img, { x: 0, y: 0, width: base.width, height: base.height });
    canvas.width = canvas.height = 0;
    onProgress(i / doc.numPages);
  }
  await doc.cleanup?.();
  return out.save();
}

export type Result =
  | { ok: true; bytes: Uint8Array; size: number; hitTarget: boolean | null }
  | { ok: false; reason: "no-gain" | "target-unreachable"; bestSize?: number | undefined };

export async function compressPdf(
  file: File,
  mode: { kind: "preset"; preset: Preset } | { kind: "target"; bytes: number },
  onProgress: (f: number, label: string) => void,
): Promise<Result> {
  const data = await file.arrayBuffer();
  if (mode.kind === "preset") {
    const bytes = await render(data, mode.preset, (f) => onProgress(f, "Compressing pages"));
    if (bytes.length >= file.size) return { ok: false, reason: "no-gain" };
    return { ok: true, bytes, size: bytes.length, hitTarget: null };
  }
  let best: Uint8Array | null = null;
  for (let s = 0; s < TARGET_LADDER.length; s++) {
    const bytes = await render(data, TARGET_LADDER[s]!, (f) =>
      onProgress((s + f) / TARGET_LADDER.length, `Attempt ${s + 1} of ${TARGET_LADDER.length}`),
    );
    if (!best || bytes.length < best.length) best = bytes;
    if (bytes.length <= mode.bytes) {
      if (bytes.length >= file.size) return { ok: false, reason: "no-gain" };
      return { ok: true, bytes, size: bytes.length, hitTarget: true };
    }
  }
  // Never promise a target we couldn't reach at readable quality.
  return { ok: false, reason: "target-unreachable", bestSize: best?.length };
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
