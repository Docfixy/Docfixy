import { Link } from "@tanstack/react-router";
import { AlarmClock } from "lucide-react";
import { useEffect, useState } from "react";
import { useAccount } from "@/hooks/useAccount";
import { formatRemaining } from "@/components/PassCountdown";
import { isExpiringSoon } from "@/lib/plans";

const token = import.meta.env['VITE_PAYMENTS_CLIENT_TOKEN'] as string | undefined;

export function PaymentTestModeBanner() {
  if (token?.startsWith("pk_live_") || !import.meta.env.DEV) return null;
  return (
    <div className="w-full border-b bg-accent px-4 py-1.5 text-center text-xs text-muted-foreground">
      {token ? "Payments in the preview are in test mode — use card 4242 4242 4242 4242." : "Live checkout isn't set up yet. Complete go-live to accept real payments."}
    </div>
  );
}

/** Thin bar under the header while a Day Pass is active; turns into a renew prompt in the last 2 hours. */
export function PassBanner() {
  const { passExpiresAt, plan } = useAccount();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (plan !== "pass" || !passExpiresAt) return null;
  const left = passExpiresAt.getTime() - now;
  if (left <= 0) return null;
  const soon = isExpiringSoon(passExpiresAt, new Date(now));
  return (
    <div className={`border-b px-4 py-2 text-center text-sm ${soon ? "bg-destructive/5 text-foreground" : "bg-card text-muted-foreground"}`}>
      <span className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
        <AlarmClock className={`h-4 w-4 ${soon ? "text-destructive" : "text-primary"}`} />
        {soon ? <b>Your Day Pass expires soon:</b> : "Day Pass active ·"}
        <span className="font-semibold tabular-nums text-foreground">{formatRemaining(left)}</span> left
        {soon && <Link to="/account" className="font-semibold text-primary underline">Renew or switch to monthly</Link>}
      </span>
    </div>
  );
}

/** Ad unit IDs from the AdSense account (ca-pub-7619317473534677). */
export const AD_SLOTS = {
  /** Under the compression result and on the batch dashboard. */
  inline: (import.meta.env['VITE_ADSENSE_SLOT'] as string | undefined) || "8096970993",
  /** Homepage placement. */
  display: (import.meta.env['VITE_ADSENSE_DISPLAY_SLOT'] as string | undefined) || "9638776663",
} as const;

/** Ad space for free visitors. Hidden for Day Pass and Premium. */
export function AdSlot({ className = "", slot = AD_SLOTS.inline }: { className?: string; slot?: string }) {
  const { premium, ready } = useAccount();
  const client = import.meta.env['VITE_ADSENSE_CLIENT'] as string | undefined || "ca-pub-7619317473534677";
  useEffect(() => {
    if (!client || premium || !ready) return;
    const w = window as unknown as { __adsenseLoading?: boolean };
    if (!w.__adsenseLoading) {
      w.__adsenseLoading = true;
      const s = document.createElement("script");
      s.async = true; s.crossOrigin = "anonymous";
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`;
      document.head.appendChild(s);
    }
    try { ((window as unknown as { adsbygoogle: unknown[] }).adsbygoogle ||= []).push({}); } catch { /* ignore */ }
  }, [client, premium, ready]);
  if (!ready || premium) return null;
  return (
    <aside aria-label="Advertisement" className={`ad-slot rounded-lg border bg-card p-3 ${className}`}>
      <div className="mb-2 flex items-center justify-between text-[11px] uppercase tracking-wide text-muted-foreground">
        <span>Ad</span>
        <Link to="/" hash="pricing" activeOptions={{ includeHash: true, exact: true }} className="normal-case tracking-normal hover:text-foreground">Remove ads with Premium</Link>
      </div>
      {client && slot ? (
        <ins className="adsbygoogle block" style={{ display: "block", minHeight: 90 }} data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
      ) : (
        <div className="grid h-[90px] place-items-center rounded-md border border-dashed text-xs text-muted-foreground">Ad space</div>
      )}
    </aside>
  );
}
