import { useEffect, useState } from "react";
import { ZoomIn, ChevronLeft, ChevronRight } from "lucide-react";
import { renderPreview } from "@/lib/compress";

export function QualityPreview({ original, compressed }: { original: File; compressed: Uint8Array }) {
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [zoom, setZoom] = useState(1.5);
  const [imgs, setImgs] = useState<{ a: string; b: string } | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setImgs(null);
    setPreviewFailed(false);
    (async () => {
      const originalBytes = await original.arrayBuffer();
      const [a, b] = await Promise.all([
        renderPreview(originalBytes, page, undefined, signal),
        renderPreview(compressed, page, undefined, signal),
      ]);
      if (!signal.aborted) {
        setImgs({ a: a.url, b: b.url });
        setPages(a.pages);
      }
    })().catch(() => {
      if (!signal.aborted) setPreviewFailed(true);
    });
    return () => controller.abort();
  }, [original, compressed, page]);

  const style = { transform: `scale(${zoom})`, transformOrigin: `${pos.x}% ${pos.y}%` };
  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setPos({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };

  return (
    <div className="rounded-xl border bg-muted/50 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold">Check quality before downloading</p>
        <div className="flex items-center gap-2 text-sm">
          <button aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-md border bg-card p-1 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
          <span>Page {page} of {pages}</span>
          <button aria-label="Next page" disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-md border bg-card p-1 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </div>
      <label className="mb-3 flex items-center gap-3 text-sm text-muted-foreground">
        <ZoomIn className="h-4 w-4" /> Zoom
        <input type="range" min={1} max={4} step={0.1} value={zoom} onChange={(e) => setZoom(+e.target.value)} className="flex-1 accent-[var(--primary)]" aria-label="Zoom" />
        <span className="w-10 text-right">{zoom.toFixed(1)}×</span>
      </label>
      <div className="grid grid-cols-2 gap-3">
        {(["Original", "Compressed"] as const).map((l, i) => (
          <div key={l}>
            <p className="mb-1 text-xs font-medium text-muted-foreground">{l}</p>
            <div onMouseMove={onMove} className="aspect-[3/4] overflow-hidden rounded-lg border bg-card">
              {imgs ? <img src={i ? imgs.b : imgs.a} alt={`${l} page ${page}`} style={style} className="h-full w-full object-contain" /> :
                <div className="grid h-full place-items-center text-xs text-muted-foreground">{previewFailed ? "Preview unavailable" : "Rendering…"}</div>}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Move your mouse over a page to zoom into that spot on both sides.</p>
    </div>
  );
}
