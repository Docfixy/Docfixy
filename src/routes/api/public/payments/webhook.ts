import { createFileRoute } from "@tanstack/react-router";
import type Stripe from "stripe";
import { createStripeClient, type StripeEnv, verifyWebhook, WebhookRequestError } from "@/lib/stripe.server";

async function syncSubscription(snapshot: Stripe.Subscription, env: StripeEnv) {
  const userId = snapshot.metadata?.["userId"];
  if (!userId) return;
  // Stripe may deliver events out of order. Read the current subscription and
  // let the database reject a read that started before one already saved.
  const syncStartedAt = new Date().toISOString();
  const stripe = createStripeClient(env);
  const sub = await stripe.subscriptions.retrieve(snapshot.id);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const item = sub.items.data[0];
  const periodStart = item?.current_period_start;
  const periodEnd = item?.current_period_end;
  const price = item?.price;
  const product = price?.product;
  const { error } = await supabaseAdmin.rpc("sync_paid_subscription", {
    _user_id: userId,
    _stripe_subscription_id: sub.id,
    _stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    _product_id: typeof product === "string" ? product : product?.id ?? "",
    _price_id: price?.lookup_key || price?.metadata?.["lovable_external_id"] || price?.id || "",
    _status: sub.status,
    _current_period_start: periodStart ? new Date(periodStart * 1000).toISOString() : null,
    _current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    _cancel_at_period_end: sub.cancel_at_period_end,
    _environment: env,
    _sync_started_at: syncStartedAt,
  });
  if (error) throw error;
}

async function grantDayPass(session: Stripe.Checkout.Session, env: StripeEnv) {
  const userId = session.metadata?.["userId"];
  if (session.mode !== "payment" || session.metadata?.["priceId"] !== "day_pass_once" || !userId) return;
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.rpc("grant_paid_day_pass", {
    _user_id: userId,
    _stripe_session_id: session.id,
    _environment: env,
  });
  if (error) throw error;
}

export async function handlePaymentWebhook(request: Request) {
  const env = new URL(request.url).searchParams.get("env");
  if (env !== "sandbox" && env !== "live") return new Response("Invalid environment", { status: 400 });
  try {
    const event = await verifyWebhook(request, env);
    switch (event.type) {
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSubscription(event.data.object, env);
        break;
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await grantDayPass(event.data.object, env);
        break;
    }
    return Response.json({ received: true });
  } catch (error) {
    if (error instanceof WebhookRequestError) return new Response(error.message, { status: 400 });
    console.error("Payment webhook processing failed:", error);
    return new Response("Payment webhook processing failed", { status: 503 });
  }
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  staticData: { sitemap: false },
  server: { handlers: { POST: ({ request }) => handlePaymentWebhook(request) } },
});
