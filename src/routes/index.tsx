import { createFileRoute } from "@tanstack/react-router";
import { Briefcase, GraduationCap, Landmark, ShieldCheck } from "lucide-react";
import { Compressor } from "@/components/Compressor";
import { AD_SLOTS, AdSlot } from "@/components/AccountBits";
import { Steps, Plans, Faq, DayPassCompare } from "@/components/Sections";
import { seoHead, SITE_URL } from "@/components/Site";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => seoHead("/", "DocFixy — Compress a PDF to a target size", "Make your PDF smaller for job applications, school portals and government forms. Pick under 10, 5, 2 or 1 MB. Files never leave your device.", [{ "@context": "https://schema.org", "@type": "WebApplication", name: "DocFixy", url: SITE_URL, applicationCategory: "UtilitiesApplication", operatingSystem: "Any (web browser)", description: "Compress a PDF to a target size in your browser. Files never leave your device.", offers: [{ "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" }, { "@type": "Offer", name: "24-hour Day Pass", price: "1.99", priceCurrency: "USD" }, { "@type": "Offer", name: "Premium monthly", price: "5.99", priceCurrency: "USD" }] }, { "@context": "https://schema.org", "@type": "Organization", name: "DocFixy", url: SITE_URL, email: "support@docfixy.com" }]),
  component: Index,
});

function Index() {
  function startCompressing() {
    const compressor = document.getElementById("compress");
    compressor?.scrollIntoView();
    (document.getElementById("choose-pdf") ?? compressor)?.focus({ preventScroll: true });
  }

  return (
    <main className="relative">
      <section className="mx-auto max-w-6xl px-5 pt-14 pb-4 sm:pt-20">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <p className="mb-4 inline-flex items-center gap-2 rounded-md border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-success" /> Processed on your device — never uploaded
          </p>
          <h1 className="text-[2.25rem] font-bold leading-[1.1] tracking-[-0.035em] text-balance sm:text-5xl">
            Compress a PDF to the size you need
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-[17px] leading-relaxed text-muted-foreground text-pretty">
            Set a limit like 2 MB for a job portal or 5 MB for a tax form. DocFixy keeps the original PDF structure by default and tells you when the result is still over your limit.
          </p>
        </div>
        <div className="mx-auto max-w-3xl">
          <Compressor />
        </div>
      </section>

      <section className="mx-auto mt-12 max-w-3xl px-5">
        <div className="grid divide-y rounded-xl border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {([[Briefcase, "Job applications", "Resumes & cover letters"], [Landmark, "Government forms", "IRS, visas & benefits"], [GraduationCap, "School submissions", "Assignments & transcripts"]] as const).map(([I, t, d]) => (
          <div key={t} className="flex items-center gap-3 px-5 py-4">
            <I className="h-5 w-5 shrink-0 text-primary" strokeWidth={1.75} />
            <span><span className="block text-sm font-semibold">{t}</span><span className="mt-0.5 block text-xs text-muted-foreground">{d}</span></span>
          </div>
        ))}
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-5">
        <AdSlot className="mt-14" slot={AD_SLOTS.display} />
      </div>

      <section id="how-it-works" className="mx-auto mt-28 max-w-6xl scroll-mt-24 px-5">
        <SectionLabel eyebrow="How it works" title="Three steps, all in your browser" />
        <Steps />
      </section>
      <section id="pricing" className="mx-auto mt-28 max-w-6xl scroll-mt-24 px-5">
        <SectionLabel eyebrow="Pricing" title="Free for occasional use. Premium when you need more." />
        <Plans onStart={startCompressing} />
        <DayPassCompare />
      </section>
      <section id="faq" className="mx-auto mt-28 max-w-6xl scroll-mt-24 px-5">
        <SectionLabel eyebrow="FAQ" title="Common questions" />
        <Faq />
      </section>
    </main>
  );
}

function SectionLabel({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center">
      <p className="text-sm font-semibold text-primary">{eyebrow}</p>
      <h2 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">{title}</h2>
    </div>
  );
}
