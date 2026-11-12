import { batchLimit, BATCH_PREMIUM, FREE_DAILY, maxFileBytes } from "@/lib/plans";
import { useAccount } from "@/hooks/useAccount";
import { AdSlot } from "@/components/AccountBits";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { CloudImport, SaveToDrive } from "@/components/CloudButtons";
import { UploadCloud, FileText, Download, X, CheckCircle2, Loader2, RotateCcw } from "lucide-react";
import { compressPdf, formatBytes, PRESETS, LEVEL_LABEL } from "@/lib/compress";
import { seoHead } from "@/components/Site";

export const Route = createFileRoute("/batch")({
  staticData: { sitemap: true },
  head: () => seoHead("/batch", "Batch PDF Compression — DocFixy", "Batch-compress PDFs (3 free, 20 with Premium), compress them all in your browser and download everything as one ZIP."),
  component: Batch,
});

const MB = 1024 * 1024;
type Item = { id: string; file: File; status: "queued" | "working" | "done" | "failed"; progress: number; out?: Uint8Array | undefined; note?: string | undefined };
type Mode = "target" | "best" | "balanced" | "smallest";

function Batch() {
  const { premium: IS_PREMIUM, consume } = useAccount();
  const MAX_FILES = batchLimit(IS_PREMIUM);
  const [items, setItems] = useState<Item[]>([]);
  const [mode, setMode] = useState<Mode>("target");
  const [target, setTarget] = useState(2);
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const patch = (id: string, p: Partial<Item>) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));

  function add(list: FileList | File[] | null) {
    if (!list) return;
    const pdfs = [...list].filter((f) => f.name.toLowerCase().endsWith(".pdf") && f.size <= maxFileBytes(IS_PREMIUM));
    setItems((xs) => {
      const room = MAX_FILES - xs.length;
      setMsg(pdfs.length > room ? (IS_PREMIUM ? `You can queue up to ${MAX_FILES} PDFs at once.` : `Free plan batches up to ${MAX_FILES} PDFs. Upgrade to batch up to ${BATCH_PREMIUM}.`) : "");
      return [...xs, ...pdfs.slice(0, Math.max(0, room)).map((file) => ({ id: crypto.randomUUID(), file, status: "queued" as const, progress: 0 }))];
    });
  }

  // One file at a time keeps memory steady on big jobs; a failure never stops the rest.
  async function runOne(it: Item) {
    patch(it.id, { status: "working", progress: 0, note: undefined, out: undefined });
    try {
      const r = await compressPdf(it.file,
        mode === "target" ? { kind: "target", bytes: target * MB } : { kind: "preset", preset: PRESETS[mode] },
        (f) => patch(it.id, { progress: f }));
      if (r.ok && !(await consume())) { patch(it.id, { status: "failed", note: `Free daily limit of ${FREE_DAILY} reached — upgrade to keep going` }); return; }
      if (r.ok) patch(it.id, { status: "done", progress: 1, out: r.bytes, note: r.note === "best-effort" ? `Couldn't reach ${target} MB readably — smallest readable version` : r.note === "forms-kept" ? "Form fields kept working" : r.note === "already-optimized" ? "Already optimized" : undefined });
      else patch(it.id, { status: "failed", note: r.reason === "no-gain" ? "Already optimized" : `Can't reach ${target} MB readably` });
    } catch {
      patch(it.id, { status: "failed", note: "Couldn't read this PDF (encrypted or damaged)" });
    }
  }

  async function runAll() {
    setRunning(true);
    for (const it of items.filter((x) => x.status === "queued" || x.status === "failed")) await runOne(it);
    setRunning(false);
  }

  async function retry(it: Item) {
    setRunning(true);
    await runOne(it);
    setRunning(false);
  }

  async function buildZip() {
    const { default: JSZip } = await import("jszip");
    const zip = new JSZip();
    for (const it of items) if (it.out) zip.file(it.file.name.replace(/\.pdf$/i, "") + "-compressed.pdf", it.out);
    return zip.generateAsync({ type: "blob", mimeType: "application/zip" });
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
        <div className="mb-5 flex flex-wrap items-center gap-2">
          {(["best", "balanced", "smallest", "target"] as const).map((k) => (
            <button key={k} disabled={running} onClick={() => setMode(k)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium ${mode === k ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
              {k === "target" ? "Target size" : LEVEL_LABEL[k]}
            </button>
          ))}
          {mode === "target" && [10, 5, 2, 1].map((t) => (
            <button key={t} disabled={running} onClick={() => setTarget(t)}
              className={`rounded-full border px-3 py-1.5 text-sm ${target === t ? "border-primary bg-accent font-semibold text-primary" : "hover:bg-accent"}`}>Under {t} MB</button>
          ))}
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
        {msg && <p className="mt-3 text-sm text-destructive">{msg}</p>}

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
                <span className="w-6 shrink-0" aria-live="polite">
                  {it.status === "working" ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> :
                    it.status === "done" ? <CheckCircle2 className="h-5 w-5 text-success" /> :
                    it.status === "failed" ? <button disabled={running} onClick={() => retry(it)} aria-label={`Retry ${it.file.name}`} title="Retry this file" className="tactile text-warning disabled:opacity-40"><RotateCcw className="h-5 w-5" /></button> :
                    !running && <button aria-label={`Remove ${it.file.name}`} onClick={() => setItems((xs) => xs.filter((x) => x.id !== it.id))}><X className="h-5 w-5 text-muted-foreground" /></button>}
                </span>
              </li>
            ))}
          </ul>
        )}

        <button onClick={runAll} disabled={running || !items.some((x) => x.status === "queued" || x.status === "failed")}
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
