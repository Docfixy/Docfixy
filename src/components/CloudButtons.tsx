import { useState } from "react";
import { pickFromDrive, pickFromDropbox, saveToDrive } from "@/lib/cloud";

const btn = "flex items-center justify-center gap-2 tactile rounded-xl border bg-card px-4 py-2.5 text-sm font-medium hover:bg-accent disabled:opacity-50";

export function CloudImport({ multi, onFiles, disabled }: { multi: boolean; onFiles: (f: File[]) => void; disabled?: boolean }) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  async function go(which: "drive" | "dropbox") {
    setErr(""); setBusy(which);
    try {
      const files = await (which === "drive" ? pickFromDrive(multi) : pickFromDropbox(multi));
      if (files.length) onFiles(files);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  }
  return (
    <div className="mt-3">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={btn} disabled={disabled || !!busy} onClick={() => go("drive")}>
          {busy === "drive" ? "Opening…" : "From Google Drive"}
        </button>
        <button type="button" className={btn} disabled={disabled || !!busy} onClick={() => go("dropbox")}>
          {busy === "dropbox" ? "Opening…" : "From Dropbox"}
        </button>
      </div>
      {err && <p className="mt-2 text-xs text-destructive">{err}</p>}
    </div>
  );
}

export function SaveToDrive({ getBlob, name, label = "Save to Google Drive" }: { getBlob: () => Promise<Blob> | Blob; name: string; label?: string }) {
  const [state, setState] = useState<"" | "saving" | "saved" | string>("");
  async function go() {
    setState("saving");
    try { await saveToDrive(await getBlob(), name); setState("saved"); } catch (e) { setState((e as Error).message); }
  }
  return (
    <div>
      <button type="button" className={`w-full ${btn}`} disabled={state === "saving"} onClick={go}>
        {state === "saving" ? "Saving…" : state === "saved" ? "✓ Saved to Google Drive" : label}
      </button>
      {state && !["saving", "saved"].includes(state) && <p className="mt-1 text-xs text-destructive">{state}</p>}
    </div>
  );
}
