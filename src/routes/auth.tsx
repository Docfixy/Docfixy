import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { meta } from "@/components/Site";
import { useAccount } from "@/hooks/useAccount";
import { CheckoutDialog } from "@/components/Checkout";
import { isPriceId, type PriceId } from "@/lib/plans";
import { isCheckoutSessionId } from "@/lib/stripe";

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { next?: PriceId | undefined; return_session?: string | undefined } => ({
    next: isPriceId(s["next"]) ? s["next"] : undefined,
    return_session: isCheckoutSessionId(s["return_session"]) ? s["return_session"] : undefined,
  }),
  head: () => ({ meta: meta("Sign in — DocFixy", "Sign in to DocFixy to use your Day Pass or Premium plan on any device.") }),
  component: AuthPage,
});

const G = <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>;

function AuthPage() {
  const { next, return_session: returnSession } = Route.useSearch();
  const { ready, user, plan } = useAccount();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ready || !user) return;
    if (returnSession) {
      void navigate({ to: "/checkout/return", search: { session_id: returnSession }, replace: true });
    } else if (!next || plan === "premium") {
      void navigate({ to: "/account", replace: true });
    }
  }, [ready, user, next, returnSession, plan, navigate]);

  function signInReturnUrl() {
    const url = new URL(next || returnSession ? "/auth" : "/account", window.location.origin);
    if (next) url.searchParams.set("next", next);
    if (returnSession) url.searchParams.set("return_session", returnSession);
    return url.toString();
  }

  async function magic(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: signInReturnUrl() } });
    setBusy(false);
    if (error) setErr(error.message); else setSent(true);
  }
  async function oauth(p: "google") {
    setErr("");
    const r = await lovable.auth.signInWithOAuth(p, { redirect_uri: signInReturnUrl() });
    if (r.error) setErr(r.error.message ?? "Sign-in failed");
  }

  if (user) return (
    <main className="mx-auto max-w-md px-5 py-16">
      <h1 className="text-2xl font-bold tracking-tight">{next ? "Continue to checkout" : "Your account"}</h1>
      {ready && next && !returnSession && plan !== "premium" && (
        <CheckoutDialog open priceId={next} onOpenChange={open => {
          if (!open) void navigate({ to: "/account", replace: true });
        }} />
      )}
    </main>
  );
  return (
    <main className="mx-auto max-w-md px-5 py-16">
      <div className="rounded-xl border bg-card p-7 shadow-[var(--shadow-card)]">
        <h1 className="text-2xl font-bold tracking-tight">Sign in to DocFixy</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{next || returnSession ? "Sign in with the account you want to use for your purchase." : "Keep your Day Pass or Premium plan on every device."}</p>
        <div className="mt-6 space-y-2.5">
          <button onClick={() => oauth("google")} className="flex h-11 w-full items-center justify-center gap-2.5 rounded-md border border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F]">
             {G} Continue with Google
          </button>
        </div>
        <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
        {sent ? (
          <p className="rounded-md bg-accent p-4 text-sm">Check <b>{email}</b> for a sign-in link.</p>
        ) : (
          <form onSubmit={magic} className="space-y-3">
            <label className="block text-sm font-medium" htmlFor="email">Email</label>
            <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"
              className="h-11 w-full rounded-md border bg-background px-3 text-sm outline-none focus:border-primary" />
            <button disabled={busy} className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
              <Mail className="h-4 w-4" /> {busy ? "Sending…" : "Email me a sign-in link"}
            </button>
          </form>
        )}
        {err && <p role="alert" className="mt-4 text-sm text-destructive">{err}</p>}
      </div>
    </main>
  );
}
