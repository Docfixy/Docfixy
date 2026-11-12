import { Link } from "@tanstack/react-router";
import { ShieldCheck, TextCursor } from "lucide-react";
import { Compressor } from "@/components/Compressor";
import { Faq } from "@/components/Sections";
import { seoHead, SITE_URL } from "@/components/Site";
import { CHECKED, USE_PAGES, usePage, type UsePath } from "@/lib/usePages";

export const useHead = (path: UsePath) => {
  const p = usePage(path);
  return seoHead(path, p.title, p.description, [{ "@context": "https://schema.org", "@type": "WebApplication", name: p.h1, url: SITE_URL + path, applicationCategory: "UtilitiesApplication", operatingSystem: "Any (web browser)", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } }]);
};

export function UseLanding({ path }: { path: UsePath }) {
  const p = usePage(path);
  return (
    <main>
      <section className="mx-auto max-w-6xl px-5 pt-14 pb-4 sm:pt-20">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <div className="mb-4 flex flex-wrap justify-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-2 rounded-md border bg-card px-2.5 py-1"><ShieldCheck className="h-3.5 w-3.5 text-success" /> Never uploaded</span>
            <span className="inline-flex items-center gap-2 rounded-md border bg-card px-2.5 py-1"><TextCursor className="h-3.5 w-3.5 text-success" /> Selectable-text check</span>
          </div>
          <h1 className="text-[2.25rem] font-bold leading-[1.1] tracking-[-0.035em] text-balance sm:text-5xl">{p.h1}</h1>
          <p className="mx-auto mt-4 max-w-xl text-[17px] leading-relaxed text-muted-foreground text-pretty">{p.lead}</p>
        </div>
        <div className="mx-auto max-w-3xl"><Compressor initialTargetMb={p.targetMb} /></div>
      </section>
      <section className="mx-auto mt-16 max-w-3xl px-5">
        <h2 className="text-2xl font-bold">Official upload limits</h2>
        <div className="mt-4 overflow-hidden rounded-lg border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-muted/40 text-muted-foreground"><tr><th className="px-4 py-2.5 font-medium">Portal</th><th className="px-4 py-2.5 font-medium">Limit</th><th className="px-4 py-2.5 font-medium">Source</th></tr></thead>
            <tbody>
              {p.limits.map((l) => (
                <tr key={l.portal} className="border-b last:border-0 align-top">
                  <td className="px-4 py-3 font-medium">{l.portal}</td>
                  <td className="px-4 py-3">{l.limit}{l.note && <span className="mt-1 block text-xs text-muted-foreground">{l.note}</span>}</td>
                  <td className="px-4 py-3"><a href={l.source} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{l.sourceLabel}</a><span className="block text-xs text-muted-foreground">Checked {CHECKED}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Portals change their rules — check the official page before an important deadline.</p>
        <h2 className="mt-10 text-xl font-bold">Why it matters</h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">{p.why}</p>
        <h2 className="mt-10 text-xl font-bold">Related</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {p.related.map((r) => <Link key={r} to={r} className="rounded-md border bg-card px-3 py-1.5 text-sm font-medium hover:bg-accent">{USE_PAGES.find((u) => u.path === r)!.h1}</Link>)}
        </div>
      </section>
      <section className="mx-auto mt-16 max-w-6xl px-5">
        <h2 className="mb-6 text-center text-2xl font-bold">Common questions</h2>
        <Faq />
      </section>
    </main>
  );
}
