import type { Stripe } from "@stripe/stripe-js";

type StripeEnv = "sandbox" | "live";
const clientToken = import.meta.env['VITE_PAYMENTS_CLIENT_TOKEN'] as string | undefined;

export function isCheckoutSessionId(value: unknown): value is string {
  return typeof value === "string" && /^cs_(?:test|live)_[a-zA-Z0-9_]{1,180}$/.test(value);
}

function paymentsEnvironment(): StripeEnv {
  if (clientToken?.startsWith("pk_test_")) return "sandbox";
  if (clientToken?.startsWith("pk_live_")) return "live";
  throw new Error("Payments are not configured for this build yet. Complete go-live to accept real payments.");
}

let stripePromise: Promise<Stripe | null> | null = null;
export function getStripe(): Promise<Stripe | null> {
  paymentsEnvironment();
  stripePromise ??= import("@stripe/stripe-js/pure")
    .then(({ loadStripe }) => loadStripe(clientToken!))
    .catch(error => { stripePromise = null; throw error; });
  return stripePromise;
}

export function getStripeEnvironment(): StripeEnv {
  return paymentsEnvironment();
}

/** Safe variant for reads: never throws. */
export function currentEnv(): StripeEnv {
  return clientToken?.startsWith("pk_live_") ? "live" : "sandbox";
}
