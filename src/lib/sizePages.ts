export type SizeSlug = "200kb" | "500kb" | "1mb" | "2mb" | "5mb" | "10mb";
export type SizePath = `/compress-pdf-to-${SizeSlug}`;
export type SizePage = { path: SizePath; label: string; mb: number; title: string; description: string; intro: string; uses: string };
const mk = (slug: SizeSlug, label: string, mb: number, uses: string, intro: string): SizePage => ({
  path: `/compress-pdf-to-${slug}` as SizePath, label, mb, uses, intro,
  title: `Compress PDF to ${label} — Free, private | DocFixy`,
  description: `Make a PDF under ${label} in your browser. ${uses} Text stays selectable and the file never leaves your device.`,
});
export const SIZE_PAGES: SizePage[] = [
  mk("200kb", "200 KB", 0.2, "Fits tight upload fields on exam, ID and government forms.", "Very small limits like 200 KB usually suit short documents such as a one-page form or ID scan. Longer or photo-heavy PDFs may not get this small while staying readable — DocFixy tells you when that happens and gives you the smallest readable file instead."),
  mk("500kb", "500 KB", 0.5, "Good for application portals and form uploads with strict caps.", "A 500 KB limit works well for resumes, certificates and short forms. DocFixy aims under your limit and checks that text is still selectable before you download."),
  mk("1mb", "1 MB", 1, "Common for job applications and school portals.", "Many job and school portals cap uploads at 1 MB. Drop your PDF below, and DocFixy shrinks it under 1 MB while keeping text sharp and selectable for applicant tracking systems."),
  mk("2mb", "2 MB", 2, "Fits most resume upload limits and college application portals.", "2 MB is one of the most common upload limits for resumes and applications. DocFixy compresses your PDF under 2 MB and shows exactly how much you saved."),
  mk("5mb", "5 MB", 5, "Fits many job boards, tax portals and form uploads.", "Use this for multi-page scans, tax documents and longer applications that need to fit a 5 MB limit."),
  mk("10mb", "10 MB", 10, "Fits most email attachment and portal limits.", "Large scanned packets and image-heavy PDFs often need to get under 10 MB for email or upload portals. DocFixy usually gets there with almost no visible change."),
];
export const sizePage = (path: SizePath) => SIZE_PAGES.find((p) => p.path === path)!;
