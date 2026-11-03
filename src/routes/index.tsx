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
    <main>
      <section className="mx-auto max-w-3xl px-5 pt-14 pb-10 text-center sm:pt-20">
        <p className="mb-4 inline-block rounded-full bg-accent px-3 py-1 text-sm font-medium text-primary">Private · works in your browser</p>
        <h1 className="font-display text-4xl font-light tracking-tight sm:text-6xl">Make Your PDF Smaller. Keep It Clear.</h1>
        <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
          Got a 12 MB file and a 2 MB upload limit? Choose the size you need and get a PDF that fits — for applications, schools and online forms.
        </p>
      </section>
      <section className="mx-auto max-w-2xl px-5"><Compressor /></section>

      <section className="mx-auto mt-16 grid max-w-4xl gap-4 px-5 sm:grid-cols-3">
        {([[Briefcase, "Job applications"], [GraduationCap, "School submissions"], [Landmark, "Government forms"]] as const).map(([I, t]) => (
          <div key={t} className="flex items-center gap-3 rounded-2xl border bg-card px-5 py-4 font-medium shadow-[var(--shadow-card)]"><I className="h-5 w-5 text-primary" />{t}</div>
        ))}
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-5">
        <h2 className="mb-8 text-center font-display text-3xl font-bold">How it works</h2>
        <Steps />
      </section>
      <section className="mx-auto mt-24 max-w-6xl px-5">
        <h2 className="mb-8 text-center font-display text-3xl font-bold">Simple pricing</h2>
        <Plans />
      </section>
      <section className="mx-auto mt-24 max-w-6xl px-5">
        <h2 className="mb-8 text-center font-display text-3xl font-bold">Questions</h2>
        <Faq />
        <p className="mt-6 text-center"><Link to="/faq" className="text-primary underline">See all FAQs</Link></p>
      </section>
    </main>
  );
}
