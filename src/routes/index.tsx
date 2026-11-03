import { createFileRoute, Link } from "@tanstack/react-router";
import { Briefcase, GraduationCap, Landmark } from "lucide-react";
import { Compressor } from "@/components/Compressor";
import { Steps, Plans, Faq } from "@/components/Sections";
import { meta } from "@/components/Site";

export const Route = createFileRoute("/")({
  head: () => ({ meta: meta("ShrinkPDF — Compress a PDF to a target size", "Make your PDF smaller for job applications, school portals and government forms. Pick under 10, 5, 2 or 1 MB. Files never leave your device.") }),
  component: Index,
});

function Index() {
  return (
    <main className="relative">
      <div aria-hidden className="hero-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-[46rem]" />
      <section className="mx-auto max-w-3xl px-5 pt-14 pb-10 text-center sm:pt-20">
        <p className="mb-5 inline-flex items-center gap-2 rounded-full border bg-glass px-3.5 py-1.5 text-sm font-medium text-primary backdrop-blur"><span className="h-1.5 w-1.5 rounded-full bg-success" />Private · works in your browser</p>
        <h1 className="font-display text-4xl font-semibold tracking-[-0.035em] text-foreground sm:text-6xl">Make your PDF smaller.<br className="hidden sm:block" /> <span className="text-muted-foreground">Keep it clear.</span></h1>
        <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
          Got a 12 MB file and a 2 MB upload limit? Choose the size you need and get a PDF that fits — for applications, schools and online forms.
        </p>
      </section>
      <section className="mx-auto max-w-2xl px-5"><Compressor /></section>

      <section className="mx-auto mt-16 grid max-w-4xl gap-4 px-5 sm:grid-cols-3">
        {([[Briefcase, "Job applications", "Resumes under portal limits", "bg-tint-blue text-primary"], [Landmark, "Government forms", "IRS, visas & benefits", "bg-tint-mint text-tint-mint-foreground"], [GraduationCap, "School submissions", "Assignments & transcripts", "bg-tint-amber text-tint-amber-foreground"]] as const).map(([I, t, d, tint]) => (
          <div key={t} className="glass-card lift flex items-center gap-4 rounded-2xl px-5 py-4">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tint}`}><I className="h-5 w-5" /></span>
            <span><span className="block font-semibold tracking-tight">{t}</span><span className="block text-sm text-muted-foreground">{d}</span></span>
          </div>
        ))}
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-5">
        <h2 className="mb-8 text-center font-display text-3xl font-semibold tracking-[-0.03em]">How it works</h2>
        <Steps />
      </section>
      <section className="mx-auto mt-24 max-w-6xl px-5">
        <h2 className="mb-8 text-center font-display text-3xl font-semibold tracking-[-0.03em]">Simple pricing</h2>
        <Plans />
      </section>
      <section className="mx-auto mt-24 max-w-6xl px-5">
        <h2 className="mb-8 text-center font-display text-3xl font-semibold tracking-[-0.03em]">Questions</h2>
        <Faq />
        <p className="mt-6 text-center"><Link to="/faq" className="text-primary underline">See all FAQs</Link></p>
      </section>
    </main>
  );
}
