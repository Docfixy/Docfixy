import { useEffect, useMemo, useState } from "react";
import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import type { Stripe } from "@stripe/stripe-js";
import type { PriceId } from "@/lib/plans";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { createCheckoutSession } from "@/utils/payments.functions";

type FormState = { stripe: Stripe; clientSecret: string } | "loading" | "failed";

export default function CheckoutForm({ priceId }: { priceId: PriceId }) {
  const [state, setState] = useState<FormState>("loading");
  const [attempt, setAttempt] = useState(0);
  const clientSecret = typeof state === "object" ? state.clientSecret : null;
  const options = useMemo(() => ({ clientSecret }), [clientSecret]);

  useEffect(() => {
    let current = true;
    async function initialize() {
      try {
        const stripe = await getStripe();
        if (!current) return;
        if (!stripe) throw new Error("Stripe is unavailable");
        const result = await createCheckoutSession({ data: { priceId, environment: getStripeEnvironment() } });
        if ("error" in result) throw new Error(result.error);
        if (current) setState({ stripe, clientSecret: result.clientSecret });
      } catch {
        if (current) setState("failed");
      }
    }
    void initialize();
    return () => { current = false; };
  }, [priceId, attempt]);

  if (state === "loading") return <p role="status">Loading checkout…</p>;
  if (state === "failed") return (
    <div className="space-y-3 py-4 text-sm">
      <p role="alert">Checkout couldn’t load. Please try again or contact support@docfixy.com.</p>
      <button type="button" className="rounded-md border px-4 py-2 font-semibold" onClick={() => {
        setState("loading");
        setAttempt(n => n + 1);
      }}>Try again</button>
    </div>
  );
  return (
    <EmbeddedCheckoutProvider stripe={state.stripe} options={options}>
      <EmbeddedCheckout />
    </EmbeddedCheckoutProvider>
  );
}
