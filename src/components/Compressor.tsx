import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { FileText, UploadCloud, Download, Lock, AlertTriangle, X } from "lucide-react";
import { compressPdf, formatBytes, PRESETS, inspectPdf, judgeIntegrity, type Check, estimateSizes, judgeFeasibility, PORTAL_PRESETS, type Result } from "@/lib/compress";
import { useAccount } from "@/hooks/useAccount";
import { FREE_DAILY, maxFileBytes } from "@/lib/plans";
import { AdSlot } from "@/components/AccountBits";
import { QualityPreview } from "@/components/QualityPreview";
import { CloudImport, SaveToDrive } from "@/components/CloudButtons";
import { Button } from "@/components/ui/button";

const MB = 1024 * 1024;

const TARGETS = [10, 5, 2, 1];
type Mode = "best" | "balanced" | "smallest" | "target";

export function Compressor({ initialTargetMb }: { initialTargetMb?: number } = {}) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<Mode>("target");
  const [target, setTarget] = useState<number | "custom">(initialTargetMb === undefined ? 2 : TARGETS.includes(initialTargetMb) ? initialTargetMb : "custom");
  const [custom, setCustom] = useState(initialTargetMb !== undefined && !TARGETS.includes(initialTargetMb) ? String(initialTargetMb) : "3");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ f: 0, label: "" });
  const [result, setResult] = useState<Result | null>(null);
  const [url, setUrl] = useState("");
  const { used, premium, consume } = useAccount();
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [estimates, setEstimates] = useState<number[] | null>(null);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  function pick(f?: File) {
    setResult(null); setError("");
    if (!f) return;
    if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) return setError("Please choose a PDF file.");
    if (f.size > maxFileBytes(premium)) return setError(premium ? "PDFs up to 200 MB are supported." : "Free plan supports PDFs up to 20 MB. Premium allows up to 200 MB.");
    setFile(f);
  }

  const targetMb = target === "custom" ? parseFloat(custom) : target;
  const limitReached = !premium && used >= FREE_DAILY;

  useEffect(() => {
    setEstimates(null);
    if (!file) return;
    let live = true;
    estimateSizes(file).then((e) => live && setEstimates(e)).catch(() => {});
    return () => { live = false; };
  }, [file]);
  const feas = mode === "target" && estimates && targetMb > 0 && targetMb * MB < (file?.size ?? 0) ? judgeFeasibility(estimates, targetMb * MB) : null;

  async function run() {
    if (!file) return;
    if (mode === "target" && (!targetMb || targetMb <= 0)) return setError("Enter a valid target size.");
    if (mode === "target" && targetMb * MB >= file.size) return setError(`Your file is already under ${targetMb} MB.`);
    setBusy(true); setError(""); setResult(null);
    try {
      const r = await compressPdf(
        file,
        mode === "target" ? { kind: "target", bytes: targetMb * MB } : { kind: "preset", preset: PRESETS[mode] },
        (f, label) => setProgress({ f, label }),
      );
      setResult(r);
      if (r.ok) {
        if (!(await consume())) { setResult(null); setError(`You've used your ${FREE_DAILY} free compressions for today. Upgrade or come back tomorrow.`); return; }
        setUrl(URL.createObjectURL(new Blob([r.bytes as BlobPart], { type: "application/pdf" })));
      }
    } catch (e) {
      console.error(e);
      setError("We couldn't process this PDF. It may be encrypted or damaged. Nothing was compressed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border bg-card p-4 shadow-[var(--shadow-float)] sm:p-6">
      {!file ? (
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]); }}
          className={`flex min-h-64 w-full flex-col items-center justify-center rounded-lg border-[1.5px] border-dashed px-4 py-10 text-center transition-colors sm:min-h-72 ${drag ? "border-primary bg-accent" : "border-input bg-background hover:border-primary/50"}`}
        >
          <span className={`mb-5 grid h-12 w-12 place-items-center rounded-lg border bg-card text-primary shadow-[var(--shadow-card)] transition-transform ${drag ? "-translate-y-1" : ""}`}>
            <UploadCloud className="h-6 w-6" strokeWidth={1.75} />
          </span>
          <p className="text-base font-semibold sm:text-lg">{drag ? "Release to add your PDF" : "Drag and drop your PDF here"}</p>
          <p className="mt-1.5 text-sm text-muted-foreground">or choose a file · {premium ? "PDF up to 200 MB" : "PDF up to 20 MB on the free plan"}</p>
          <Button type="button" size="lg" onClick={() => input.current?.click()} className="mt-6 h-11 gap-2 rounded-md px-6">
            <FileText /> Choose PDF
          </Button>
        </div>
      ) : null}
      {!file && <CloudImport multi={false} onFiles={(fs) => pick(fs[0])} />}
      {!file ? null : (
        <div className="space-y-6">
          <div className="flex items-center gap-3 rounded-lg border bg-background p-3.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-accent text-primary"><FileText className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{file.name}</p>
              <p className="text-sm text-muted-foreground">Original size: {formatBytes(file.size)}</p>
            </div>
            {!busy && (
              <button aria-label="Remove file" onClick={() => { setFile(null); setResult(null); }} className="rounded-md p-1 hover:bg-background">
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          {!result?.ok && (
            <>
              <div>
                <p className="mb-2 text-sm font-semibold">Compression</p>
                <div className="grid grid-cols-2 gap-1 rounded-lg border bg-muted p-1 sm:grid-cols-4">
                  {([["best", "Best quality"], ["balanced", "Balanced"], ["smallest", "Smallest file"], ["target", "Target size"]] as const).map(([k, l]) => (
                    <button key={k} disabled={busy} onClick={() => setMode(k)}
                      className={`tactile rounded-md px-3 py-2 text-sm font-medium ${mode === k ? "bg-card text-primary shadow-[var(--shadow-card)]" : "text-muted-foreground hover:text-foreground"}`}>
                      {l}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {mode === "best" && "Sharpest pages, modest savings. Uses lossless tidy-up when that alone shrinks the file."}
                  {mode === "balanced" && "Good-looking pages at a much smaller size. Right for most documents."}
                  {mode === "smallest" && "Maximum savings. Photos soften; small print may look less crisp — check the preview."}
                  {mode === "target" && "Pick the limit you need. We warn you before quality drops noticeably."}
                </p>
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold">Upload portal presets</p>
                <div className="flex flex-wrap gap-2">
                  {PORTAL_PRESETS.map((p) => {
                    const on = mode === "target" && target === p.mb;
                    return (
                      <button key={p.label} disabled={busy} onClick={() => { setMode("target"); setTarget(p.mb); }}
                        className={`tactile rounded-md border px-3 py-1.5 text-sm ${on ? "border-primary bg-accent font-semibold text-primary" : "bg-card hover:border-primary/40"}`}>
                        {p.label} <span className="text-muted-foreground">· {p.mb} MB</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              {mode === "target" && (
                <div>
                  <p className="mb-2 text-sm font-semibold">Make it smaller than</p>
                  <div className="flex flex-wrap items-center gap-3">
                  <div role="radiogroup" className="inline-flex flex-wrap rounded-lg border bg-muted p-1">
                    {[...TARGETS].sort((a, b) => a - b).map((t) => (
                      <button key={t} role="radio" aria-checked={target === t} disabled={busy} onClick={() => setTarget(t)}
                        className={`tactile rounded-md px-4 py-1.5 text-sm font-medium ${target === t ? "bg-card text-primary shadow-[var(--shadow-card)]" : "text-muted-foreground hover:text-foreground"}`}>
                        Under {t} MB
                      </button>
                    ))}
                    <button role="radio" aria-checked={target === "custom"} disabled={busy} onClick={() => setTarget("custom")}
                      className={`tactile rounded-md px-4 py-1.5 text-sm font-medium ${target === "custom" ? "bg-card text-primary shadow-[var(--shadow-card)]" : "text-muted-foreground hover:text-foreground"}`}>
                      Custom
                    </button>
                  </div>
                    {target === "custom" && (
                      <label className="flex items-center gap-1 text-sm">
                        <input type="number" min="0.1" step="0.1" value={custom} onChange={(e) => setCustom(e.target.value)}
                          className="w-20 rounded-md border bg-background px-2 py-1.5" /> MB
                      </label>
                    )}
                  </div>
                </div>
              )}
              {mode === "target" && file && !estimates && <p className="text-xs text-muted-foreground">Checking whether this size is realistic…</p>}
              {feas && feas.level !== "ok" && (
                <div className="flex gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-warning" />
                  <p>
                    {feas.level === "heavy"
                      ? `Target requires heavy downsampling (~${feas.quality}% quality)`
                      : `This PDF likely can't get under ${targetMb} MB while staying readable (smallest estimate ≈ ${formatBytes(feas.minBytes)})`}
                    {feas.suggest && feas.suggest !== targetMb ? <> — recommend{" "}
                      <button className="font-semibold text-primary underline" onClick={() => setTarget(feas.suggest!)}>Under {feas.suggest} MB</button> instead.</> : "."}
                  </p>
                </div>
              )}
              {busy ? (
                <div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full bg-primary transition-all" style={{ width: `${Math.round(progress.f * 100)}%` }} />
                  </div>
                  <p className="mt-2 flex justify-between text-sm text-muted-foreground"><span className="flex items-center gap-2"><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary border-t-transparent" />{progress.label}…</span><span className="font-medium tabular-nums text-foreground">{Math.round(progress.f * 100)}%</span></p>
                </div>
              ) : limitReached ? (
                <div className="rounded-xl bg-accent p-4 text-sm">
                  You've used your {FREE_DAILY} free compressions for today.{" "}
                  <Link to="/" hash="pricing" className="font-semibold text-primary underline">Upgrade to Premium</Link> or come back tomorrow.
                </div>
              ) : (
                <button onClick={run} className="w-full tactile h-12 rounded-md bg-primary text-base font-semibold text-primary-foreground hover:bg-primary/90">
                  Compress PDF
                </button>
              )}
            </>
          )}

          {result && !result.ok && (
            <div className="flex gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">
              <AlertTriangle className="h-5 w-5 shrink-0 text-warning" />
              <p>
                {result.reason === "no-gain"
                  ? "This PDF is already well optimized and can't be reduced further without hurting readability. Your original file is fine to use."
                  : `We couldn't get this PDF under ${targetMb} MB while keeping it readable${result.bestSize ? ` (the smallest readable version was ${formatBytes(result.bestSize)})` : ""}. Try a larger target, or split the document.`}
              </p>
            </div>
          )}

          {result?.ok && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2 text-center">
                <Stat label="Original" value={formatBytes(file.size)} />
                <Stat label="Compressed" value={formatBytes(result.size)} highlight />
                <Stat label="Saved" value={`${Math.round((1 - result.size / file.size) * 100)}%`} />
              </div>
              {result.hitTarget === false && result.note === "forms-kept" && <p className="text-center text-sm text-warning">Couldn't reach {targetMb} MB without breaking the form fields — this is the smallest working version.</p>}
              {result.hitTarget && <p className="text-center text-sm font-medium text-success">✓ Under {targetMb} MB</p>}
              {result.note && (
                <p className="rounded-xl bg-accent p-3 text-center text-sm">
                  {result.note === "lossless" && "Already well optimized — we tidied its internal structure for a smaller file with zero quality loss."}
                  {result.note === "already-optimized" && "This PDF is already as small as it can be without losing quality. Your file is ready to download as-is."}
                  {result.note === "forms-kept" && "This PDF has fillable form fields, so we only shrank its images and kept every field working."}
                  {result.note === "best-effort" && `We couldn't reach ${targetMb} MB while keeping it readable, so here's the smallest readable version instead.`}
                </p>
              )}
              <IntegrityReport original={file} compressed={result.bytes} />
              <QualityPreview original={file} compressed={result.bytes} />
              <a href={url} download={file.name.replace(/\.pdf$/i, "") + "-compressed.pdf"}
                className="flex h-12 w-full items-center justify-center gap-2 tactile rounded-md bg-primary font-semibold text-primary-foreground hover:bg-primary/90">
                <Download className="h-5 w-5" /> Download compressed PDF
              </a>
              <button onClick={() => { setFile(null); setResult(null); }} className="tactile h-11 w-full rounded-md border text-sm font-medium hover:bg-muted">
                Compress another file
              </button>
            </div>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-4 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t pt-4 text-xs text-muted-foreground sm:justify-between">
        <span className="flex items-center gap-1"><Lock className="h-3.5 w-3.5" /> Your PDF never leaves your device</span>
        {premium ? <span>Premium · unlimited</span> : <span className="flex items-center gap-2"><span className="flex gap-1">{Array.from({ length: FREE_DAILY }, (_, i) => <span key={i} className={`h-1.5 w-4 rounded-full ${i < used ? "bg-primary" : "bg-border"}`} />)}</span>{Math.min(used, FREE_DAILY)} of {FREE_DAILY} free today</span>}
      </div>
      {result?.ok && <AdSlot className="mt-5" />}
      <input ref={input} type="file" aria-label="Choose a PDF to compress" accept="application/pdf,.pdf" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-lg border p-3 sm:p-4 ${highlight ? "border-primary/30 bg-accent" : "bg-background"}`}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={`mt-1 text-lg font-bold tabular-nums sm:text-xl ${highlight ? "text-primary" : ""}`}>{value}</p>
    </div>
  );
}

function IntegrityReport({ original, compressed }: { original: File; compressed: Uint8Array }) {
  const [checks, setChecks] = useState<Check[] | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const [a, b] = [await inspectPdf(await original.arrayBuffer()), await inspectPdf(compressed)];
      if (live) setChecks(judgeIntegrity(a, b));
    })().catch(() => {});
    return () => { live = false; };
  }, [original, compressed]);
  if (!checks) return <p className="text-center text-xs text-muted-foreground">Checking text, links, forms and page order…</p>;
  return (
    <ul className="grid gap-1.5 rounded-xl border bg-card p-3 text-sm sm:grid-cols-2">
      {checks.map((c) => (
        <li key={c.key} className="flex items-start gap-2">
          <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full text-[10px] font-bold ${c.ok === true ? "bg-success/15 text-success" : c.ok === false ? "bg-warning/20 text-warning" : "bg-muted text-muted-foreground"}`}>
            {c.ok === true ? "✓" : c.ok === false ? "!" : "–"}
          </span>
          <span className={c.ok === null ? "text-muted-foreground" : ""}>{c.label}</span>
        </li>
      ))}
    </ul>
  );
}
