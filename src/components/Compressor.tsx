import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { FileText, UploadCloud, Download, Lock, AlertTriangle, X } from "lucide-react";
import { compressPdf, formatBytes, PRESETS, inspectPdf, judgeIntegrity, type Check, estimateSizes, judgeFeasibility, PORTAL_PRESETS, type Result, targetBytes } from "@/lib/compress";
import { useAccount } from "@/hooks/useAccount";
import { FREE_DAILY, compressionAllowanceMessage, maxFileBytes } from "@/lib/plans";
import { AdSlot } from "@/components/AccountBits";
import { QualityPreview } from "@/components/QualityPreview";
import { CloudImport } from "@/components/CloudButtons";
import { Button } from "@/components/ui/button";

import { CompressionChoices, PDF_TARGETS, RasterizationOption } from "@/components/CompressionSettings";

const TARGETS: readonly number[] = PDF_TARGETS;
const MODES = [["best", "Best quality"], ["balanced", "Balanced"], ["smallest", "Smallest file"], ["target", "Target size"]] as const;
const TARGET_CHOICES: [string, string][] = [...TARGETS.map((size): [string, string] => [String(size), `Under ${size} MB`]), ["custom", "Custom"]];
type Mode = "best" | "balanced" | "smallest" | "target";

export function Compressor({ initialTargetMb }: { initialTargetMb?: number } = {}) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<Mode>("target");
  const [target, setTarget] = useState<number | "custom">(initialTargetMb === undefined ? 2 : TARGETS.includes(initialTargetMb) ? initialTargetMb : "custom");
  const [custom, setCustom] = useState(initialTargetMb !== undefined && !TARGETS.includes(initialTargetMb) ? String(initialTargetMb) : "3");
  const [allowRasterization, setAllowRasterization] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ f: 0, label: "" });
  const [result, setResult] = useState<Result | null>(null);
  const [url, setUrl] = useState("");
  const { used, premium, consume } = useAccount();
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const operation = useRef<AbortController | null>(null);
  const [estimates, setEstimates] = useState<number[] | null>(null);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => () => operation.current?.abort(), []);

  function reset() {
    setFile(null); setResult(null); setError(""); setUrl(""); setAllowRasterization(false);
  }

  function pick(f?: File) {
    setResult(null); setError("");
    if (!f) return;
    if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) return setError("Please choose a PDF file.");
    if (f.size > maxFileBytes(premium)) return setError(premium ? "PDFs up to 200 MB are supported." : "Free plan supports PDFs up to 20 MB. Premium allows up to 200 MB.");
    setFile(f);
  }

  const targetMb = target === "custom" ? Number(custom) : target;
  const bytesLimit = targetBytes(targetMb);
  const targetLabel = targetMb >= 1 ? `${targetMb} MB` : `${bytesLimit / 1_000} KB`;
  const limitReached = !premium && used >= FREE_DAILY;
  const needsEstimate = mode === "target" && allowRasterization && !busy && !result && !!file &&
    Number.isSafeInteger(bytesLimit) && bytesLimit > 0 && bytesLimit < file.size;

  useEffect(() => {
    setEstimates(null);
    if (!file || !needsEstimate) return;
    const controller = new AbortController();
    estimateSizes(file, controller.signal).then((e) => {
      if (!controller.signal.aborted) setEstimates(e);
    }).catch(() => {});
    return () => controller.abort();
  }, [file, needsEstimate]);
  const feas = needsEstimate && estimates ? judgeFeasibility(estimates, bytesLimit) : null;

  async function run() {
    if (!file || operation.current) return;
    if (mode === "target" && (!Number.isSafeInteger(bytesLimit) || bytesLimit <= 0)) {
      setError("Enter a valid target size.");
      return;
    }
    const controller = new AbortController();
    operation.current = controller;
    setBusy(true); setError(""); setResult(null); setUrl("");
    setProgress({ f: 0, label: "Opening PDF" });
    try {
      const r = await compressPdf(
        file,
        mode === "target" ? { kind: "target", bytes: bytesLimit } : { kind: "preset", preset: PRESETS[mode] },
        (f, label) => setProgress({ f, label }),
        { allowRasterization, signal: controller.signal },
      );
      if (r.ok && r.size < file.size) {
        const allowance = await consume();
        if (allowance !== "allowed") {
          setError(compressionAllowanceMessage(allowance));
          return;
        }
      }
      if (controller.signal.aborted) return;
      if (r.ok) setUrl(URL.createObjectURL(new Blob([r.bytes as BlobPart], { type: "application/pdf" })));
      setResult(r);
    } catch (e) {
      if (!controller.signal.aborted) {
        console.error(e);
        setError("We couldn't process this PDF. It may be encrypted or damaged. Nothing was compressed.");
      }
    } finally {
      operation.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <div id="compress" tabIndex={-1} className="scroll-mt-24 rounded-xl border bg-card p-4 shadow-[var(--shadow-float)] sm:p-6">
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
          <Button id="choose-pdf" type="button" size="lg" onClick={() => input.current?.click()} className="mt-6 h-11 gap-2 rounded-md px-6">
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
              <button aria-label="Remove file" onClick={reset} className="rounded-md p-1 hover:bg-background">
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          {!result?.ok && (
            <>
              <div>
                <p className="mb-2 text-sm font-semibold">Compression</p>
                <CompressionChoices label="Compression mode" value={mode} choices={MODES} disabled={busy}
                  onChange={setMode} className="grid grid-cols-2 sm:grid-cols-4" />
                <p className="mt-2 text-xs text-muted-foreground">
                  {mode === "best" && "Preserves the most image detail."}
                  {mode === "balanced" && "Balances image detail and file size."}
                  {mode === "smallest" && "Reduces image quality for a smaller file."}
                  {mode === "target" && "Pick the upload limit you need. We show whether the result fits."}
                </p>
              </div>
              <div>
                <p className="mb-2 text-sm font-semibold">Upload portal presets</p>
                <div className="flex flex-wrap gap-2">
                  {PORTAL_PRESETS.map((p) => {
                    const on = mode === "target" && target === p.mb;
                    return (
                      <button key={p.label} aria-pressed={on} disabled={busy} onClick={() => { setMode("target"); setTarget(p.mb); }}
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
                    <CompressionChoices label="Target size" value={String(target)} choices={TARGET_CHOICES}
                      disabled={busy} onChange={(value) => setTarget(value === "custom" ? value : Number(value))} />
                    {target === "custom" && (
                      <label className="flex items-center gap-1 text-sm">
                        <input type="number" aria-label="Custom target in megabytes" min="0.000001" step="any" disabled={busy} value={custom} onChange={(e) => setCustom(e.target.value)}
                          className="w-20 rounded-md border bg-background px-2 py-1.5" /> MB
                      </label>
                    )}
                  </div>
                </div>
              )}
              <RasterizationOption checked={allowRasterization} disabled={busy} onChange={setAllowRasterization} />
              {feas && feas.level !== "ok" && (
                <div className="flex gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-warning" />
                  <p>
                    {feas.level === "heavy"
                      ? `Target requires heavy downsampling (~${feas.quality}% quality)`
                      : `This PDF likely can't get under ${targetLabel} while staying readable (smallest estimate ≈ ${formatBytes(feas.minBytes)})`}
                    {feas.suggest && feas.suggest !== targetMb ? <> — recommend{" "}
                      <button className="font-semibold text-primary underline" onClick={() => setTarget(feas.suggest!)}>Under {feas.suggest} MB</button> instead.</> : "."}
                  </p>
                </div>
              )}
              {busy ? (
                <div>
                  <div role="progressbar" aria-label="Compression progress" aria-valuenow={Math.round(progress.f * 100)} className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full bg-primary transition-all" style={{ width: `${Math.round(progress.f * 100)}%` }} />
                  </div>
                  <p className="mt-2 flex justify-between text-sm text-muted-foreground"><span className="flex items-center gap-2"><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary border-t-transparent" />{progress.label}…</span><span className="font-medium tabular-nums text-foreground">{Math.round(progress.f * 100)}%</span></p>
                </div>
              ) : limitReached && !(mode === "target" && file.size <= bytesLimit) ? (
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
                  : `We couldn't get this PDF under ${targetLabel} while keeping it readable${result.bestSize ? ` (the smallest readable version was ${formatBytes(result.bestSize)})` : ""}. Try a larger target, or split the document.`}
              </p>
            </div>
          )}

          {result?.ok && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2 text-center">
                <Stat label="Original" value={formatBytes(file.size)} />
                <Stat label={result.size < file.size ? "Compressed" : "Result"} value={formatBytes(result.size)} highlight />
                <Stat label="Saved" value={`${Math.round((1 - result.size / file.size) * 100)}%`} />
              </div>
              {result.hitTarget !== null && (
                <p role="status" className={`text-center text-sm font-medium ${result.hitTarget ? "text-success" : "text-warning"}`}>
                  {result.hitTarget ? `Meets the ${targetLabel} limit` : `Exceeds the ${targetLabel} limit`}
                  {` (${result.size.toLocaleString()} bytes of ${bytesLimit.toLocaleString()} allowed).`}
                </p>
              )}
              {result.note && result.note !== "best-effort" && (
                <p className="rounded-xl bg-accent p-3 text-center text-sm">
                  {result.note === "lossless" && "Reduced the internal file size without changing image quality."}
                  {result.note === "already-optimized" && (result.hitTarget
                    ? "The original already meets your target."
                    : "The original is ready to download. The selected options did not produce a smaller PDF.")}
                  {result.note === "forms-kept" && "Kept the PDF’s fillable form structure."}
                  {result.note === "structure-kept" && "Reduced image sizes while preserving the PDF’s structure."}
                  {result.note === "protected" && "Kept the original PDF to preserve protected features such as signatures or dynamic forms."}
                </p>
              )}
              <IntegrityReport original={file} compressed={result.bytes} />
              <QualityPreview original={file} compressed={result.bytes} />
              <a href={url} download={result.size < file.size ? file.name.replace(/\.pdf$/i, "") + "-compressed.pdf" : file.name}
                className="flex h-12 w-full items-center justify-center gap-2 tactile rounded-md bg-primary font-semibold text-primary-foreground hover:bg-primary/90">
                <Download className="h-5 w-5" /> {result.size < file.size ? "Download compressed PDF" : "Download original PDF"}
              </a>
              {result.hitTarget === false && (
                <button type="button" onClick={() => { setResult(null); setUrl(""); }} className="tactile h-11 w-full rounded-md border text-sm font-medium hover:bg-muted">
                  Try different settings
                </button>
              )}
              <button onClick={reset} className="tactile h-11 w-full rounded-md border text-sm font-medium hover:bg-muted">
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
  const [checks, setChecks] = useState<Check[] | "unavailable" | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      const a = await inspectPdf(await original.arrayBuffer(), controller.signal);
      const b = await inspectPdf(compressed, controller.signal);
      if (!controller.signal.aborted) setChecks(judgeIntegrity(a, b));
    })().catch(() => {
      if (!controller.signal.aborted) setChecks("unavailable");
    });
    return () => controller.abort();
  }, [original, compressed]);
  if (!checks) return <p className="text-center text-xs text-muted-foreground">Checking extracted text and PDF structure…</p>;
  if (checks === "unavailable") return <p role="status" className="text-center text-sm text-warning">Couldn’t verify the contents of this PDF. Check the output before submitting it.</p>;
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
