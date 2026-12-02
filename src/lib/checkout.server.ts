import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { isPriceId, isSubscriptionActive, type PriceId } from "@/lib/plans";
import { createStripeClient, isMissingStripeResource, type StripeEnv } from "@/lib/stripe.server";

export type CheckoutStatus =
  | { status: "active" | "inactive"; plan: PriceId }
  | { status: "pending" | "failed" | "unavailable" };

export async function confirmCheckout(
  sessionId: string,
  environment: StripeEnv,
  { userId, supabase }: { userId: string; supabase: SupabaseClient<Database> },
): Promise<CheckoutStatus> {
  try {
    const stripe = createStripeClient(environment);
    const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["payment_intent"] });
    const plan = session.metadata?.["priceId"];
    if (
      session.metadata?.["userId"] !== userId ||
      !isPriceId(plan) ||
      session.livemode !== (environment === "live") ||
      session.mode !== (plan === "day_pass_once" ? "payment" : "subscription")
    ) {
      return { status: "failed" };
    }

    const payment = typeof session.payment_intent === "object" ? session.payment_intent : null;
    if (
      session.status === "expired" ||
      payment?.status === "canceled" ||
      (session.status === "complete" && payment?.status === "requires_payment_method")
    ) {
      return { status: "failed" };
    }
    if (session.status !== "complete" || session.payment_status === "unpaid") return { status: "pending" };

    if (plan === "day_pass_once") {
      const { data: pass, error } = await supabase.from("day_passes").select("expires_at")
        .eq("user_id", userId).eq("environment", environment).eq("stripe_session_id", session.id).maybeSingle();
      if (error) throw error;
      if (!pass) return { status: "pending" };
      return { status: Date.parse(pass.expires_at) > Date.now() ? "active" : "inactive", plan };
    }

    const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
    if (!subscriptionId) return { status: "pending" };
    const { data: sub, error } = await supabase.from("subscriptions").select("status,current_period_end")
      .eq("user_id", userId).eq("environment", environment).eq("stripe_subscription_id", subscriptionId).maybeSingle();
    if (error) throw error;
    if (!sub || sub.status === "incomplete") return { status: "pending" };
    return { status: isSubscriptionActive(sub.status, sub.current_period_end) ? "active" : "inactive", plan };
  } catch (error) {
    if (isMissingStripeResource(error)) return { status: "failed" };
    console.error("Could not confirm checkout:", error);
    return { status: "unavailable" };
  }
}
