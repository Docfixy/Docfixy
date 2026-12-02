import { Check, Upload, SlidersHorizontal, Download } from "lucide-react";
import { BuyButton } from "@/components/Checkout";
import { BATCH_FREE, BATCH_PREMIUM } from "@/lib/plans";

export function Steps() {
  const s = [
    [Upload, "Choose your PDF", "Drag it in or tap to select. It stays on your device."],
    [SlidersHorizontal, "Pick a target size", "Under 10, 5, 2 or 1 MB — or set your own limit."],
    [Download, "Download", "See exactly how much you saved, then download."],
  ] as const;
  return (
    <div className="grid gap-6 sm:grid-cols-3">
      {s.map(([Icon, t, d], i) => (
        <div key={t} className="rounded-xl border bg-card p-6">
          <div className="mb-6 flex items-start justify-between">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-accent text-primary"><Icon className="h-5 w-5" /></span>
            <span className="font-mono text-sm text-muted-foreground">0{i + 1}</span>
          </div>
          <h3 className="text-lg font-semibold tracking-tight">{t}</h3>
          <p className="mt-1.5 text-muted-foreground">{d}</p>
        </div>
      ))}
    </div>
  );
}

export function Plans({ onStart }: { onStart: () => void }) {
  const free = ["3 compressions per day", "Up to 20 MB per PDF", `Up to ${BATCH_FREE} PDFs per batch`, "Target-size compression", "No account needed"];
  const pro = ["Up to 200 MB per PDF", `Up to ${BATCH_PREMIUM} PDFs per batch`, "No daily compression limit", "No ads"];
  return (
    <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-3">
      <div className="rounded-xl border bg-card p-8">
        <h3 className="text-lg font-semibold">Free</h3>
        <p className="mt-2 font-display text-4xl font-bold">$0</p>
        <ul className="mt-6 space-y-3">{free.map((f) => <li key={f} className="flex gap-2"><Check className="h-5 w-5 text-primary" />{f}</li>)}</ul>
        <button type="button" onClick={onStart} className="mt-8 w-full rounded-xl border py-3 font-semibold hover:bg-accent">Start compressing</button>
      </div>
      <div className="rounded-xl border bg-card p-8">
        <h3 className="text-lg font-semibold">24-hour pass</h3>
        <p className="mt-2 font-display text-4xl font-bold">$1.99<span className="text-base font-normal text-muted-foreground"> once</span></p>
        <ul className="mt-6 space-y-3">{["All Premium features for 24 hours", "One-time payment", "No subscription to cancel"].map((f) => <li key={f} className="flex gap-2"><Check className="h-5 w-5 text-primary" />{f}</li>)}</ul>
        <p className="mt-6 text-xs text-muted-foreground">A pass gives you 24 hours of access. Buying another adds 24 hours to an active pass.</p>
        <BuyButton priceId="day_pass_once" className="mt-3 w-full rounded-xl border py-3 font-semibold hover:bg-accent disabled:opacity-60">Get 24-hour pass</BuyButton>
      </div>
      <div className="relative rounded-xl border-2 border-primary bg-card p-8 shadow-[var(--shadow-card)]">
        <span className="absolute -top-3 right-6 rounded-md bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">Premium</span>
        <h3 className="text-lg font-semibold">Premium</h3>
        <p className="mt-2 font-display text-4xl font-bold">$5.99<span className="text-base font-normal text-muted-foreground">/month</span></p>
        <ul className="mt-6 space-y-3">{pro.map((f) => <li key={f} className="flex gap-2"><Check className="h-5 w-5 text-primary" />{f}</li>)}</ul>
        <BuyButton priceId="premium_monthly" className="mt-8 w-full rounded-xl bg-primary py-3 font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">Go Premium</BuyButton>
      </div>
    </div>
  );
}

export const FAQS: [string, string][] = [
  ["Is my PDF uploaded to your servers?", "No. Your PDF is read and compressed entirely inside your browser. It never leaves your device."],
  ["Can you guarantee my file will reach the target size?", "Results depend on the original PDF and the settings you choose. If the result is still over your limit, DocFixy shows its actual size so you can choose whether to try stronger compression."],
  ["Why didn't my PDF shrink much?", "Some PDFs — especially already-compressed scans or text-only documents — are already small for their content. In that case we let you know instead of giving you a worse file."],
  ["Will the text still be selectable?", "By default, DocFixy keeps the original PDF structure, including existing text. Optional stronger compression turns pages into images and can affect selectable text, links and form fields. Review the result before submitting it."],
  ["How many free compressions do I get?", `Three successful compressions per day, up to 20 MB each. You can queue up to ${BATCH_FREE} PDFs in one batch. No account needed.`],
  ["What does Premium include?", `Files up to 200 MB, up to ${BATCH_PREMIUM} PDFs per batch, advanced settings and higher limits for $5.99/month. Cancel anytime.`],
];

export function Faq() {
  return (
    <div className="mx-auto max-w-3xl divide-y rounded-xl border bg-card">
      {FAQS.map(([q, a]) => (
        <details key={q} className="group p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold marker:hidden">{q}<span className="text-muted-foreground transition-transform group-open:rotate-45">+</span></summary>
          <p className="mt-2 text-muted-foreground">{a}</p>
        </details>
      ))}
    </div>
  );
}

export function DayPassCompare() {
  return (
      <section className="mx-auto mt-12 max-w-4xl">
        <h2 className="mb-6 text-center font-display text-2xl font-bold">Day Pass or Monthly?</h2>
        <div className="glass-card overflow-x-auto rounded-xl">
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
                ["Ends", "24 hours after purchase or when an extended pass expires", "At the end of your paid period after cancellation"],
              ].map(([k, a, b]) => (
                <tr key={k}><th className="p-4 font-semibold">{k}</th><td className="p-4">{a}</td><td className="p-4">{b}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
  );
}
