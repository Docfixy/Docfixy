import { batchLimit, BATCH_PREMIUM, compressionAllowanceMessage, maxFileBytes } from "@/lib/plans";
import { useAccount } from "@/hooks/useAccount";
import { AdSlot } from "@/components/AccountBits";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CloudImport, SaveToDrive } from "@/components/CloudButtons";
import { UploadCloud, FileText, Download, X, CheckCircle2, Loader2, RotateCcw } from "lucide-react";
import { compressPdf, formatBytes, PRESETS, LEVEL_LABEL, targetBytes } from "@/lib/compress";
import { seoHead } from "@/components/Site";
import { CompressionChoices, PDF_TARGETS, RasterizationOption } from "@/components/CompressionSettings";
import { buildBatchZip } from "@/lib/batchZip";

export const Route = createFileRoute("/batch")({
  staticData: { sitemap: true },
  head: () => seoHead("/batch", "Batch PDF Compression — DocFixy", "Batch-compress PDFs (3 free, 20 with Premium), compress them all in your browser and download everything as one ZIP."),
  component: Batch,
});

type Item = { id: string; file: File; status: "queued" | "working" | "done" | "failed"; progress: number; out?: Uint8Array | undefined; note?: string | undefined };
type Mode = "target" | "best" | "balanced" | "smallest";
const MODES: [Mode, string][] = [["best", LEVEL_LABEL.best], ["balanced", LEVEL_LABEL.balanced], ["smallest", LEVEL_LABEL.smallest], ["target", "Target size"]];
const TARGET_CHOICES = PDF_TARGETS.map((size): [string, string] => [String(size), `Under ${size} MB`]);

function Batch() {
  const { premium: IS_PREMIUM, consume } = useAccount();
  const MAX_FILES = batchLimit(IS_PREMIUM);
  const [{ items, msg }, setQueue] = useState<{ items: Item[]; msg: string }>({ items: [], msg: "" });
  const [mode, setMode] = useState<Mode>("target");
  const [target, setTarget] = useState(2);
  const [allowRasterization, setAllowRasterization] = useState(false);
  const [running, setRunning] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const operation = useRef<AbortController | null>(null);
  useEffect(() => () => operation.current?.abort(), []);

  const patch = (id: string, p: Partial<Item>) => setQueue((current) => ({
    ...current, items: current.items.map((item) => item.id === id ? { ...item, ...p } : item),
  }));

  function add(list: FileList | File[] | null) {
    if (!list?.length || operation.current) return;
    const pdfs = [...list].filter((f) =>
      (f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")) &&
      f.size <= maxFileBytes(IS_PREMIUM),
    );
    const added = pdfs.map((file) => ({ id: crypto.randomUUID(), file, status: "queued" as const, progress: 0 }));
    const skipped = list.length - pdfs.length;
    setQueue((current) => {
      const room = Math.max(0, MAX_FILES - current.items.length);
      const messages: string[] = [];
      if (skipped) messages.push(`Skipped ${skipped} ${skipped === 1 ? "file" : "files"}. Choose PDFs up to ${IS_PREMIUM ? 200 : 20} MB each.`);
      if (added.length > room) messages.push(`This batch can hold up to ${MAX_FILES} PDFs.`);
      return { items: [...current.items, ...added.slice(0, room)], msg: messages.join(" ") };
    });
  }

  // One file at a time limits memory use. A bad PDF won't stop the rest.
  async function runFiles(queue: Item[]) {
    if (operation.current || !queue.length) return;
    const controller = new AbortController();
    operation.current = controller;
    setRunning(true);
    const bytesLimit = targetBytes(target);
    try {
      for (const item of queue) {
        if (controller.signal.aborted) break;
        patch(item.id, { status: "working", progress: 0, note: undefined, out: undefined });
        try {
          const result = await compressPdf(
            item.file,
            mode === "target" ? { kind: "target", bytes: bytesLimit } : { kind: "preset", preset: PRESETS[mode] },
            (progress) => patch(item.id, { progress }),
            { allowRasterization, signal: controller.signal },
          );
          if (!result.ok) {
            patch(item.id, { status: "failed", note: result.reason === "no-gain" ? "Already optimized" : `Couldn't meet the ${target} MB limit` });
            continue;
          }
          if (result.size < item.file.size) {
            const allowance = await consume();
            if (allowance !== "allowed") {
              patch(item.id, { status: "failed", note: compressionAllowanceMessage(allowance) });
              break;
            }
          }
          if (controller.signal.aborted) break;
          const targetNote = result.hitTarget === null ? undefined
            : `${result.hitTarget ? "Meets" : "Exceeds"} the ${target} MB limit (${result.size.toLocaleString()} bytes).`;
          const originalNote = result.size === item.file.size ? "Original kept." : undefined;
          patch(item.id, {
            status: "done", progress: 1, out: result.bytes,
            note: [targetNote, originalNote].filter(Boolean).join(" ") || undefined,
          });
        } catch {
          if (!controller.signal.aborted) {
            patch(item.id, { status: "failed", note: "Couldn't read this PDF (encrypted or damaged)" });
          }
        }
      }
    } finally {
      operation.current = null;
      if (!controller.signal.aborted) setRunning(false);
    }
  }

  function buildZip() {
    return buildBatchZip(items.flatMap((item) => item.out ? [{ name: item.file.name, bytes: item.out }] : []));
  }
  async function downloadZip() {
    const blob = await buildZip();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "docfixy-compressed.zip"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  const done = items.filter((x) => x.status === "done");
  const before = done.reduce((s, x) => s + x.file.size, 0);
  const after = done.reduce((s, x) => s + (x.out?.length ?? 0), 0);

  return (
    <main className="mx-auto max-w-5xl px-5 py-14">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 inline-block rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary">{IS_PREMIUM ? "Premium" : `Free plan · ${MAX_FILES} files per batch`}</p>
          <h1 className="font-display text-4xl font-bold">Batch compression</h1>
          <p className="mt-2 text-muted-foreground">Queue up to {MAX_FILES} PDFs. Everything is processed on your device.{!IS_PREMIUM && <> <Link to="/" hash="pricing" className="font-semibold text-primary underline">Upgrade</Link> to batch up to {BATCH_PREMIUM} at once.</>}</p>
        </div>
        <button disabled={!done.length || running} onClick={downloadZip}
          className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-40">
          <Download className="h-5 w-5" /> Download All as .ZIP
        </button>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card label="Files queued" value={`${items.length} / ${MAX_FILES}`} />
        <Card label="Completed" value={`${done.length}`} />
        <Card label="Total saved" value={before ? `${formatBytes(before - after)} (${Math.round((1 - after / before) * 100)}%)` : "—"} />
      </div>

      <div className="rounded-xl border bg-card p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="mb-5 space-y-3">
          <CompressionChoices label="Compression mode" value={mode} choices={MODES}
            disabled={running} onChange={setMode} />
          {mode === "target" && <CompressionChoices label="Target size" value={String(target)}
            choices={TARGET_CHOICES} disabled={running} onChange={(value) => setTarget(Number(value))} />}
          <RasterizationOption checked={allowRasterization} disabled={running} onChange={setAllowRasterization} />
        </div>

        <button type="button" onClick={() => input.current?.click()} disabled={running || items.length >= MAX_FILES}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}
          className="flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-primary/40 bg-accent/60 py-8 hover:border-primary disabled:opacity-50">
          <UploadCloud className="h-9 w-9 text-primary" />
          <span className="font-semibold">Add PDFs</span>
          <span className="text-xs text-muted-foreground">Drop several files or click to choose</span>
        </button>
        <CloudImport multi disabled={running || items.length >= MAX_FILES} onFiles={add} />
        {done.length > 0 && !running && <div className="mt-3"><SaveToDrive getBlob={buildZip} name="docfixy-compressed.zip" label="Save ZIP to Google Drive" /></div>}
        {msg && <p role="status" className="mt-3 text-sm text-destructive">{msg}</p>}

        {items.length > 0 && (
          <ul className="mt-5 divide-y">
            {items.map((it) => (
              <li key={it.id} className="flex items-center gap-3 py-3">
                <FileText className="h-6 w-6 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="truncate font-medium">{it.file.name}</span>
                    <span className="shrink-0 text-muted-foreground">
                      {formatBytes(it.file.size)}{it.out ? ` → ${formatBytes(it.out.length)} (−${Math.max(0, Math.round((1 - it.out.length / it.file.size) * 100))}%)` : it.status === "working" ? ` · ${Math.round(it.progress * 100)}%` : ""}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                    <div className={`h-full transition-all ${it.status === "failed" ? "bg-warning" : it.status === "done" ? "bg-success" : "bg-primary"}`} style={{ width: `${Math.round((it.status === "failed" ? 1 : it.progress) * 100)}%` }} />
                  </div>
                  {it.note && <p className="mt-1 text-xs text-muted-foreground">{it.note}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {it.status === "working" && <Loader2 aria-label="Compressing" className="h-5 w-5 animate-spin text-primary" />}
                  {it.status === "done" && <CheckCircle2 aria-label="Completed" className="h-5 w-5 text-success" />}
                  {it.status === "failed" && <button type="button" disabled={running} onClick={() => runFiles([it])} aria-label={`Retry ${it.file.name}`} title="Retry this file" className="tactile text-warning disabled:opacity-40"><RotateCcw className="h-5 w-5" /></button>}
                  {!running && <button type="button" aria-label={`Remove ${it.file.name}`} onClick={() => setQueue((current) => ({ items: current.items.filter((item) => item.id !== it.id), msg: "" }))}><X className="h-5 w-5 text-muted-foreground" /></button>}
                </div>
              </li>
            ))}
          </ul>
        )}

        <button onClick={() => runFiles(items.filter((item) => item.status === "queued" || item.status === "failed"))} disabled={running || !items.some((x) => x.status === "queued" || x.status === "failed")}
          className="mt-5 w-full rounded-xl bg-primary py-3.5 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-40">
          {running ? "Compressing…" : "Compress all"}
        </button>
      </div>
      <input ref={input} type="file" aria-label="Add PDFs to the batch" accept="application/pdf,.pdf" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      <AdSlot className="mt-6" />
    </main>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-card p-5 shadow-[var(--shadow-card)]">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}
