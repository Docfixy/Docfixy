export type SizeSlug = "200kb" | "500kb" | "1mb" | "2mb" | "5mb" | "10mb";
export type SizePath = `/compress-pdf-to-${SizeSlug}`;
export type SizePage = { path: SizePath; label: string; mb: number; title: string; description: string; intro: string; uses: string };
const mk = (slug: SizeSlug, label: string, mb: number, uses: string, intro: string): SizePage => ({
  path: `/compress-pdf-to-${slug}` as SizePath, label, mb, uses, intro,
  title: `Compress PDF to ${label} — Free, private | DocFixy`,
  description: `Aim for a PDF under ${label} in your browser. ${uses} Your file stays on your device.`,
});
export const SIZE_PAGES: SizePage[] = [
  mk("200kb", "200 KB", 0.2, "Fits tight upload fields on exam, ID and government forms.", "Very small limits like 200 KB usually suit short documents such as a one-page form or ID scan. Longer or photo-heavy PDFs may still be over the limit. Check the result size and the preview before you download."),
  mk("500kb", "500 KB", 0.5, "Good for application portals and form uploads with strict caps.", "A 500 KB limit works well for resumes, certificates and short forms. DocFixy preserves existing text by default and shows the result size before you download."),
  mk("1mb", "1 MB", 1, "Common for job applications and school portals.", "Many job and school portals cap uploads at 1 MB. Choose your PDF to try the 1 MB target with its existing text and layout preserved by default."),
  mk("2mb", "2 MB", 2, "Useful for resume uploads and college application portals.", "A 2 MB target is useful for resumes and applications. DocFixy shows the size of the result so you can see whether it fits your portal's limit."),
  mk("5mb", "5 MB", 5, "Fits many job boards, tax portals and form uploads.", "Use this for multi-page scans, tax documents and longer applications that need to fit a 5 MB limit."),
  mk("10mb", "10 MB", 10, "Useful for email attachments and portal uploads.", "Choose this target for large scanned packets and image-heavy PDFs that need to fit a 10 MB limit. Preview the result before sending it."),
];
export const sizePage = (path: SizePath) => SIZE_PAGES.find((p) => p.path === path)!;
