import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { CheckCircle2 } from "lucide-react";
import { meta } from "@/components/Site";
import { useAccount } from "@/hooks/useAccount";

export const Route = createFileRoute("/checkout/return")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { session_id?: string | undefined } => ({ session_id: typeof s["session_id"] === "string" ? s["session_id"] : undefined }),
  head: () => ({ meta: [...meta("Payment complete — DocFixy", "Thanks for upgrading DocFixy."), { name: "robots", content: "noindex" }] }),
  component: Return,
});

function Return() {
  const { refresh, plan } = useAccount();
  // The payment confirmation arrives a moment later; poll briefly until access unlocks.
  useEffect(() => {
    let n = 0;
    const t = setInterval(() => { n++; refresh(); if (n > 10) clearInterval(t); }, 2000);
    return () => clearInterval(t);
  }, [refresh]);
  return (
    <main className="mx-auto max-w-md px-5 py-20 text-center">
      <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
      <h1 className="mt-4 text-2xl font-bold">Payment complete</h1>
      <p className="mt-2 text-muted-foreground">{plan === "free" ? "Unlocking your access…" : plan === "pass" ? "Your 24-hour pass is active." : "Premium is active. Thank you!"}</p>
      <div className="mt-6 flex justify-center gap-2">
        <Link to="/" className="rounded-md bg-primary px-5 py-2.5 font-semibold text-primary-foreground">Compress a PDF</Link>
        <Link to="/account" className="rounded-md border px-5 py-2.5 font-semibold">View account</Link>
      </div>
    </main>
  );
}
