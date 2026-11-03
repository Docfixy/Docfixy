import { createFileRoute } from "@tanstack/react-router";
import { Plans } from "@/components/Sections";
import { meta } from "@/components/Site";

export const Route = createFileRoute("/pricing")({
  head: () => ({ meta: meta("Pricing — ShrinkPDF", "Free: 3 PDF compressions a day up to 20 MB. 24-hour pass $1.99. Premium: $5.99/month for 200 MB files, batch compression and advanced settings.") }),
  component: () => (
    <main className="mx-auto max-w-6xl px-5 py-16">
      <h1 className="mb-3 text-center font-display text-4xl font-bold">Pricing</h1>
      <p className="mb-10 text-center text-muted-foreground">Start free with no signup. Upgrade when you need more.</p>
      <Plans />
    </main>
  ),
});
