import { EmbeddedCheckoutProvider, EmbeddedCheckout } from "@stripe/react-stripe-js";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getStripe, getStripeEnvironment } from "@/lib/stripe";
import { createCheckoutSession } from "@/utils/payments.functions";
import { useAccount } from "@/hooks/useAccount";

export type PriceId = "day_pass_once" | "premium_monthly";

function CheckoutForm({ priceId }: { priceId: PriceId }) {
  const fetchClientSecret = async () => {
    const r = await createCheckoutSession({
      data: { priceId, environment: getStripeEnvironment(), returnUrl: `${window.location.origin}/checkout/return?session_id={CHECKOUT_SESSION_ID}` },
    });
    if ("error" in r) throw new Error(r.error);
    return r.clientSecret;
  };
  return (
    <EmbeddedCheckoutProvider stripe={getStripe()} options={{ fetchClientSecret }}>
      <EmbeddedCheckout />
    </EmbeddedCheckoutProvider>
  );
}

/** Button that signs the visitor in first (if needed), then opens checkout inline. */
export function BuyButton({ priceId, className, children }: { priceId: PriceId; className?: string; children: React.ReactNode }) {
  const { user, plan } = useAccount();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const owned = plan === "premium" || (priceId === "premium_monthly" && plan === "premium");
  return (
    <>
      <button
        className={className}
        disabled={owned}
        onClick={() => {
          if (!user) return navigate({ to: "/auth", search: { next: priceId } });
          setOpen(true);
        }}
      >
        {owned ? "You're on Premium" : children}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{priceId === "day_pass_once" ? "24-hour pass · $1.99" : "Premium · $5.99/month"}</DialogTitle>
          </DialogHeader>
          {open && <CheckoutForm priceId={priceId} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
