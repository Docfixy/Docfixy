export async function buildBatchZip(files: readonly { name: string; bytes: Uint8Array }[]) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const usedNames = new Set<string>();

  for (const { name, bytes } of files) {
    const basename =
      name
        .split(/[\\/]/)
        .pop()
        ?.replace(/\.pdf$/i, "")
        .trim() || "document";
    const stem = `${basename}-compressed`;
    let entry = `${stem}.pdf`;
    for (let suffix = 2; usedNames.has(entry.normalize("NFC").toLowerCase()); suffix++) {
      entry = `${stem} (${suffix}).pdf`;
    }
    usedNames.add(entry.normalize("NFC").toLowerCase());
    zip.file(entry, bytes);
  }

  return new Blob([await zip.generateAsync({ type: "arraybuffer" })], { type: "application/zip" });
}
