import { createFileRoute } from "@tanstack/react-router";
import { Steps } from "@/components/Sections";
import { meta } from "@/components/Site";

export const Route = createFileRoute("/how-it-works")({
  head: () => ({ meta: meta("How It Works — ShrinkPDF", "Choose a PDF, pick a target size, download. Everything happens privately in your browser.") }),
  component: () => (
    <main className="mx-auto max-w-6xl px-5 py-16">
      <h1 className="mb-3 text-center font-display text-4xl font-bold">How it works</h1>
      <p className="mx-auto mb-10 max-w-xl text-center text-muted-foreground">Your PDF is processed on your own device. We never see your document.</p>
      <Steps />
    </main>
  ),
});
