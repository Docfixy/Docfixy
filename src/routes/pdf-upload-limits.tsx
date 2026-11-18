import { createFileRoute, Link } from "@tanstack/react-router";
import { seoHead } from "@/components/Site";
import { CHECKED, LIMITS, type Limit, type UsePath } from "@/lib/usePages";

const TITLE = "US portal PDF upload limits (2026) — Common App, USCIS, IRS | DocFixy";
const DESC = "PDF file size limits for Common App, Handshake, USCIS, IRS, USAJOBS and LinkedIn, each checked on the official site with a link to the source.";

export const ROWS: { limit: Limit; page?: UsePath; pageLabel?: string; size?: "/compress-pdf-to-1mb" | "/compress-pdf-to-5mb" }[] = [
  { limit: LIMITS.commonApp, page: "/compress-pdf-for-common-app", pageLabel: "Compress for Common App" },
  { limit: LIMITS.handshake, size: "/compress-pdf-to-1mb", pageLabel: "Compress to under 1 MB" },
  { limit: LIMITS.uscis, page: "/compress-pdf-for-uscis", pageLabel: "Compress for USCIS" },
  { limit: LIMITS.irs, page: "/compress-pdf-for-irs", pageLabel: "Compress for the IRS" },
  { limit: LIMITS.usajobs, size: "/compress-pdf-to-5mb", pageLabel: "Compress to under 5 MB" },
  { limit: LIMITS.linkedin, page: "/compress-pdf-for-job-applications", pageLabel: "Compress a resume" },
];

export const Route = createFileRoute("/pdf-upload-limits")({
  staticData: { sitemap: true },
  head: () => seoHead("/pdf-upload-limits", TITLE, DESC),
  component: LimitsPage,
});

function LimitsPage() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-16">
      <h1 className="text-[2.25rem] font-bold leading-[1.1] tracking-[-0.035em] sm:text-5xl">US portal PDF upload limits</h1>
      <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-muted-foreground">Each limit below comes from the portal's own help page, checked on {CHECKED}. Aim a little under the limit — portals count 1 MB differently, and a file at 1.98 MB can still be rejected for 2,000 KB.</p>
      <div className="mt-8 overflow-x-auto rounded-lg border bg-card">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b bg-muted/40 text-muted-foreground"><tr><th className="px-4 py-2.5 font-medium">Portal</th><th className="px-4 py-2.5 font-medium">Limit</th><th className="px-4 py-2.5 font-medium">Official source</th><th className="px-4 py-2.5 font-medium">Fix it</th></tr></thead>
          <tbody>
            {ROWS.map(({ limit: l, page, size, pageLabel }) => (
              <tr key={l.portal} className="border-b align-top last:border-0">
                <td className="px-4 py-3 font-medium">{l.portal}</td>
                <td className="px-4 py-3">{l.limit}{l.note && <span className="mt-1 block text-xs text-muted-foreground">{l.note}</span>}</td>
                <td className="px-4 py-3"><a href={l.source} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{l.sourceLabel}</a><span className="block text-xs text-muted-foreground">Checked {CHECKED}</span></td>
                <td className="px-4 py-3"><Link to={page ?? size!} className="font-medium text-primary hover:underline">{pageLabel}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Portals change their rules. Check the official page before an important deadline.</p>
      <h2 className="mt-12 text-xl font-bold">Your file never leaves your device</h2>
      <p className="mt-3 leading-relaxed text-muted-foreground">DocFixy compresses in your browser, keeps text selectable for applicant tracking systems, and tells you honestly when a limit can't be reached without visible quality loss.</p>
    </main>
  );
}
