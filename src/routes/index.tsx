import { createFileRoute } from "@tanstack/react-router";
import { Briefcase, GraduationCap, Landmark } from "lucide-react";
import { Compressor } from "@/components/Compressor";
import { Steps, Plans, Faq, DayPassCompare } from "@/components/Sections";
import { meta } from "@/components/Site";

export const Route = createFileRoute("/")({
  head: () => ({ meta: meta("ShrinkPDF — Compress a PDF to a target size", "Make your PDF smaller for job applications, school portals and government forms. Pick under 10, 5, 2 or 1 MB. Files never leave your device.") }),
  component: Index,
});

function Index() {
  return (
    <main className="relative">
      <section className="mx-auto max-w-6xl px-5 pt-10 pb-4 sm:pt-12">
        <div className="mx-auto mb-7 max-w-2xl text-center">
          <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">
            Compress PDF
          </h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            A smaller file. The quality you need. Choose your size after adding a PDF.
          </p>
        </div>
        <div className="mx-auto max-w-3xl">
          <Compressor />
        </div>
      </section>

      <section className="mx-auto mt-10 max-w-5xl px-5 sm:mt-12">
        <div className="grid gap-4 sm:grid-cols-3">
        {([[Briefcase, "Job applications", "Resumes & cover letters", "bg-tint-blue text-primary"], [Landmark, "Government forms", "IRS, visas & benefits", "bg-tint-mint text-tint-mint-foreground"], [GraduationCap, "School submissions", "Assignments & transcripts", "bg-tint-amber text-tint-amber-foreground"]] as const).map(([I, t, d, tint]) => (
          <div key={t} className="flex items-center justify-center gap-3 py-4">
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${tint}`}><I className="h-5 w-5" /></span>
            <span><span className="block text-sm font-semibold">{t}</span><span className="mt-1 block text-xs text-muted-foreground">{d}</span></span>
          </div>
        ))}
        </div>
      </section>

      <section id="how-it-works" className="mx-auto mt-28 max-w-6xl scroll-mt-24 px-5">
        <SectionLabel n="02" title="How it works" />
        <Steps />
      </section>
      <section id="pricing" className="mx-auto mt-28 max-w-6xl scroll-mt-24 px-5">
        <SectionLabel n="03" title="Simple pricing" />
        <Plans />
        <DayPassCompare />
      </section>
      <section id="faq" className="mx-auto mt-28 max-w-6xl scroll-mt-24 px-5">
        <SectionLabel n="04" title="Questions" />
        <Faq />
      </section>
    </main>
  );
}

function SectionLabel({ n, title }: { n: string; title: string }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-6 border-b pb-4">
      <h2 className="text-3xl font-semibold sm:text-4xl">{title}</h2>
      <span className="font-mono text-sm text-muted-foreground">{n}</span>
    </div>
  );
}
