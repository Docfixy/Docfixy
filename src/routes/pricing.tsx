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
      <section className="mx-auto mt-16 max-w-4xl">
        <h2 className="mb-6 text-center font-display text-2xl font-bold">Day Pass or Monthly?</h2>
        <div className="overflow-hidden rounded-2xl border bg-card">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted">
              <tr><th className="p-4"></th><th className="p-4">Day Pass · $1.99</th><th className="p-4">Monthly · $5.99</th></tr>
            </thead>
            <tbody className="divide-y">
              {[
                ["Best for", "One urgent job application, tax filing or email attachment", "Job seekers, freelancers and anyone compressing PDFs every week"],
                ["Access", "All Premium features for 24 hours", "All Premium features, every day"],
                ["Includes", "200 MB files, batch + ZIP, strong & custom settings", "200 MB files, batch + ZIP, strong & custom settings"],
                ["Billing", "One-time payment, no renewal", "Renews monthly, cancel anytime"],
                ["Ends", "Exactly 24 hours after purchase", "When you cancel"],
              ].map(([k, a, b]) => (
                <tr key={k}><th className="p-4 font-semibold">{k}</th><td className="p-4">{a}</td><td className="p-4">{b}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  ),
});
