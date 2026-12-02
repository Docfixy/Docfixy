import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Crown, Clock, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { meta } from "@/components/Site";
import { useAccount } from "@/hooks/useAccount";
import { PassCountdown } from "@/components/PassCountdown";
import { BuyButton } from "@/components/Checkout";
import { createPortalSession } from "@/utils/payments.functions";
import { getStripeEnvironment } from "@/lib/stripe";
import { isExpiringSoon, BATCH_FREE, BATCH_PREMIUM, FREE_DAILY } from "@/lib/plans";

export const Route = createFileRoute("/account")({
  staticData: { sitemap: "exclude-subtree" },
  head: () => ({ meta: meta("Your account — DocFixy", "See your DocFixy plan, Day Pass time left and billing.") }),
  component: AccountPage,
});

function AccountPage() {
  const { ready, user, plan, passExpiresAt, sub, used } = useAccount();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [err, setErr] = useState("");

  if (!ready) return <main className="mx-auto max-w-2xl px-5 py-16 text-muted-foreground"><h1 className="sr-only">Your account</h1>Loading…</main>;
  if (!user) return (
    <main className="mx-auto max-w-md px-5 py-16 text-center">
      <h1 className="text-2xl font-bold">Your account</h1>
      <p className="mt-2 text-muted-foreground">Sign in to see your plan and Day Pass.</p>
      <Link to="/auth" className="mt-6 inline-flex h-11 items-center rounded-md bg-primary px-6 font-semibold text-primary-foreground">Sign in</Link>
    </main>
  );

  async function signOut() {
    await qc.cancelQueries(); qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  async function billing() {
    setErr("");
    try {
      const r = await createPortalSession({ data: { environment: getStripeEnvironment() } });
      if ("error" in r) return setErr(r.error);
      window.location.assign(r.url);
    } catch {
      setErr("Billing couldn’t load. Please try again or contact support@docfixy.com.");
    }
  }

  const label = plan === "premium" ? "Premium" : plan === "pass" ? "24-hour pass" : "Free";
  const soon = passExpiresAt && isExpiringSoon(passExpiresAt);
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-5 py-14">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Your account</h1>
          <p className="mt-1 text-muted-foreground">{user.email}</p>
        </div>
        <button onClick={signOut} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-accent"><LogOut className="h-4 w-4" /> Sign out</button>
      </div>

      <section className="rounded-xl border bg-card p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-accent text-primary">{plan === "pass" ? <Clock className="h-5 w-5" /> : <Crown className="h-5 w-5" />}</span>
          <div>
            <p className="text-sm text-muted-foreground">Current plan</p>
            <p className="text-lg font-semibold">{label}</p>
          </div>
        </div>
        <ul className="mt-5 grid gap-2 text-sm sm:grid-cols-3">
          <li className="rounded-md bg-background p-3"><b>{plan === "free" ? "20 MB" : "200 MB"}</b><br /><span className="text-muted-foreground">per PDF</span></li>
          <li className="rounded-md bg-background p-3"><b>{plan === "free" ? BATCH_FREE : BATCH_PREMIUM} files</b><br /><span className="text-muted-foreground">per batch</span></li>
          <li className="rounded-md bg-background p-3"><b>{plan === "free" ? `${Math.min(used, FREE_DAILY)} / ${FREE_DAILY}` : "No ads"}</b><br /><span className="text-muted-foreground">{plan === "free" ? "free today" : "fair-use limits"}</span></li>
        </ul>

        {plan === "pass" && passExpiresAt && (
          <div className="mt-5 space-y-3">
            <PassCountdown expiresAt={passExpiresAt} />
            <p className="text-xs text-muted-foreground">Your pass ends on {passExpiresAt.toLocaleString()}. Access switches back to Free automatically.</p>
            {soon && <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm">Your Day Pass expires soon. Renew for another 24 hours or switch to monthly.</p>}
            <div className="flex flex-wrap gap-2">
              <BuyButton priceId="day_pass_once" className="rounded-md border px-4 py-2.5 text-sm font-semibold hover:bg-accent">Renew 24 hours · $1.99</BuyButton>
              <BuyButton priceId="premium_monthly" className="rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Switch to monthly · $5.99</BuyButton>
            </div>
          </div>
        )}
        {plan === "premium" && sub && (
          <div className="mt-5 space-y-3 text-sm">
            <p className="text-muted-foreground">
              {sub.cancel_at_period_end ? "Cancels" : "Renews"} on {sub.current_period_end ? new Date(sub.current_period_end).toLocaleDateString() : "—"}.
              {sub.status === "past_due" && <b className="text-destructive"> Payment failed — please update your card.</b>}
            </p>
            <button onClick={billing} className="rounded-md border px-4 py-2.5 font-semibold hover:bg-accent">Manage billing</button>
          </div>
        )}
        {plan === "free" && (
          <div className="mt-5 flex flex-wrap gap-2">
            <BuyButton priceId="day_pass_once" className="rounded-md border px-4 py-2.5 text-sm font-semibold hover:bg-accent">Get a 24-hour pass · $1.99</BuyButton>
            <BuyButton priceId="premium_monthly" className="rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Go Premium · $5.99/mo</BuyButton>
          </div>
        )}
        {err && <p role="alert" className="mt-3 text-sm text-destructive">{err}</p>}
      </section>
    </main>
  );
}
