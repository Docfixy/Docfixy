import { createFileRoute } from "@tanstack/react-router";
import { type StripeEnv, verifyWebhook } from "@/lib/stripe.server";
import { passExpiry } from "@/lib/plans";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const priceKey = (price: any) => price?.lookup_key || price?.metadata?.lovable_external_id || price?.id;

async function upsertSubscription(sub: any, env: StripeEnv) {
  const userId = sub.metadata?.userId;
  if (!userId) return console.error("No userId in subscription metadata");
  const item = sub.items?.data?.[0];
  const ps = item?.current_period_start ?? sub.current_period_start;
  const pe = item?.current_period_end ?? sub.current_period_end;
  const db = await admin();
  await db.from("subscriptions").upsert({
    user_id: userId,
    stripe_subscription_id: sub.id,
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id,
    product_id: typeof item?.price?.product === "string" ? item.price.product : item?.price?.product?.id ?? "",
    price_id: priceKey(item?.price) ?? "",
    status: sub.status,
    current_period_start: ps ? new Date(ps * 1000).toISOString() : null,
    current_period_end: pe ? new Date(pe * 1000).toISOString() : null,
    cancel_at_period_end: sub.cancel_at_period_end || false,
    environment: env,
    updated_at: new Date().toISOString(),
  }, { onConflict: "stripe_subscription_id" });
}

// Grants a Day Pass. Idempotent per checkout session; stacks on top of an active pass.
async function grantDayPass(session: any, env: StripeEnv) {
  const userId = session.metadata?.userId;
  if (session.mode !== "payment" || session.metadata?.priceId !== "day_pass_once" || !userId) return;
  const db = await admin();
  const { data: latest } = await db.from("day_passes").select("expires_at").eq("user_id", userId).eq("environment", env)
    .order("expires_at", { ascending: false }).limit(1).maybeSingle();
  const now = new Date();
  const expires = passExpiry(now, latest?.expires_at ? new Date(latest.expires_at) : null);
  await db.from("day_passes").upsert({
    user_id: userId, stripe_session_id: session.id, starts_at: now.toISOString(), expires_at: expires.toISOString(), environment: env,
  }, { onConflict: "stripe_session_id", ignoreDuplicates: true });
}

async function handle(req: Request, env: StripeEnv) {
  const event = await verifyWebhook(req, env);
  const obj = event.data.object;
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await upsertSubscription(obj, env);
      break;
    case "checkout.session.completed":
      if (obj.payment_status !== "unpaid") await grantDayPass(obj, env);
      break;
    case "checkout.session.async_payment_succeeded":
      await grantDayPass(obj, env);
      break;
    default:
      console.log("Unhandled event:", event.type);
  }
}

export const Route = createFileRoute("/api/public/payments/webhook")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const rawEnv = new URL(request.url).searchParams.get("env");
        if (rawEnv !== "sandbox" && rawEnv !== "live") return Response.json({ received: true, ignored: "invalid env" });
        try {
          await handle(request, rawEnv);
          return Response.json({ received: true });
        } catch (e) {
          console.error("Webhook error:", e);
          return new Response("Webhook error", { status: 400 });
        }
      },
    },
  },
});
