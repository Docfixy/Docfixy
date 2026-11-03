import { createFileRoute } from "@tanstack/react-router";
import { Faq } from "@/components/Sections";
import { meta } from "@/components/Site";

export const Route = createFileRoute("/faq")({
  head: () => ({ meta: meta("FAQ — ShrinkPDF", "Answers about privacy, target sizes, file limits and Premium for ShrinkPDF.") }),
  component: () => (
    <main className="mx-auto max-w-6xl px-5 py-16">
      <h1 className="mb-10 text-center font-display text-4xl font-bold">Frequently asked questions</h1>
      <Faq />
    </main>
  ),
});
