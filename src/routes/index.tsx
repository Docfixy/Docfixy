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
      <div aria-hidden className="hero-glow pointer-events-none absolute inset-x-0 -top-20 -z-10 h-[52rem]" />
      <div aria-hidden className="grain pointer-events-none fixed inset-0 -z-10" />
      <div aria-hidden className="dot-grid pointer-events-none absolute inset-x-0 -top-20 -z-10 h-[44rem]" />
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-12 pb-8 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        <div>
          <p className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <span className="relative flex h-2 w-2"><span className="absolute inset-0 animate-ping rounded-full bg-success/60" /><span className="relative h-2 w-2 rounded-full bg-success" /></span>
            Private by design — files never leave your device
          </p>
          <h1 className="text-[2.6rem] font-bold leading-[1.05] tracking-[-0.035em] sm:text-6xl">
            Compress your PDF to <span className="text-primary">the exact size</span> you need.
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
            Choose 1, 2, 5 or 10 MB and get a sharp, readable file that meets the limit — processed privately in your browser.
          </p>
          <dl className="mt-10 grid max-w-md grid-cols-3 divide-x border-y py-4">
            {([["100% private", "Nothing is uploaded"], ["Exact targets", "1 to 10 MB or custom"], ["Text preserved", "Stays selectable"]] as const).map(([v, l]) => (
              <div key={l} className="px-4 first:pl-0">
                <dt className="text-sm font-semibold tracking-tight">{v}</dt>
                <dd className="mt-0.5 text-xs text-muted-foreground">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="relative">
          <div aria-hidden className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-b from-card/70 to-transparent" />
          <Compressor />
        </div>
      </section>

      <section className="mx-auto mt-20 max-w-6xl px-5">
        <SectionLabel n="01" title="Built for real-world uploads" />
        <div className="grid gap-4 sm:grid-cols-3">
        {([[Briefcase, "Job applications", "Resumes & cover letters", "bg-tint-blue text-primary"], [Landmark, "Government forms", "IRS, visas & benefits", "bg-tint-mint text-tint-mint-foreground"], [GraduationCap, "School submissions", "Assignments & transcripts", "bg-tint-amber text-tint-amber-foreground"]] as const).map(([I, t, d, tint]) => (
          <div key={t} className="glass-card lift flex items-center gap-4 rounded-2xl px-5 py-4">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tint}`}><I className="h-5 w-5" /></span>
            <span><span className="block font-semibold tracking-tight">{t}</span><span className="block text-sm text-muted-foreground">{d}</span></span>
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
      <h2 className="text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">{title}</h2>
      <span className="font-mono text-sm text-muted-foreground">{n}</span>
    </div>
  );
}
