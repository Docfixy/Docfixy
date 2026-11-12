import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { Compressor } from "@/components/Compressor";
import { Faq } from "@/components/Sections";
import { seoHead, SITE_URL } from "@/components/Site";
import { SIZE_PAGES, sizePage, type SizePath } from "@/lib/sizePages";

export const sizeHead = (path: SizePath) => {
  const p = sizePage(path);
  return seoHead(path, p.title, p.description, [{ "@context": "https://schema.org", "@type": "WebApplication", name: `DocFixy — Compress PDF to ${p.label}`, url: SITE_URL + path, applicationCategory: "UtilitiesApplication", operatingSystem: "Any (web browser)", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } }]);
};

export function SizeLanding({ path }: { path: SizePath }) {
  const p = sizePage(path);
  return (
    <main>
      <section className="mx-auto max-w-6xl px-5 pt-14 pb-4 sm:pt-20">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <p className="mb-4 inline-flex items-center gap-2 rounded-md border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-success" /> Processed on your device — never uploaded
          </p>
          <h1 className="text-[2.25rem] font-bold leading-[1.1] tracking-[-0.035em] text-balance sm:text-5xl">Compress a PDF to {p.label}</h1>
          <p className="mx-auto mt-4 max-w-xl text-[17px] leading-relaxed text-muted-foreground text-pretty">{p.uses} The {p.label} target is already selected.</p>
        </div>
        <div className="mx-auto max-w-3xl"><Compressor initialTargetMb={p.mb} /></div>
      </section>
      <section className="mx-auto mt-16 max-w-3xl px-5">
        <h2 className="text-2xl font-bold">How to get a PDF under {p.label}</h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">{p.intro}</p>
        <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-muted-foreground">
          <li>Choose your PDF or drag it into the box above.</li>
          <li>Keep "Under {p.label}" selected, or pick another size.</li>
          <li>Compress, check the before-and-after preview, then download.</li>
        </ol>
        <h2 className="mt-10 text-xl font-bold">Other sizes</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {SIZE_PAGES.filter((s) => s.path !== path).map((s) => (
            <Link key={s.path} to={s.path} className="rounded-md border bg-card px-3 py-1.5 text-sm font-medium hover:bg-accent">PDF to {s.label}</Link>
          ))}
        </div>
      </section>
      <section className="mx-auto mt-16 max-w-6xl px-5">
        <h2 className="mb-6 text-center text-2xl font-bold">Common questions</h2>
        <Faq />
      </section>
    </main>
  );
}
