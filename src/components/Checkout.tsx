import { useNavigate } from "@tanstack/react-router";
import { Component, lazy, Suspense, useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useAccount } from "@/hooks/useAccount";
import type { PriceId } from "@/lib/plans";

const CheckoutForm = lazy(() => import("./CheckoutForm"));

class CheckoutErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() {
    if (this.state.failed) return <p role="alert">Checkout couldn’t load. Close the window and try again, or contact support@docfixy.com.</p>;
    return this.props.children;
  }
}

export function CheckoutDialog({ open, onOpenChange, priceId }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  priceId: PriceId;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{priceId === "day_pass_once" ? "24-hour pass · $1.99" : "Premium · $5.99/month"}</DialogTitle>
        </DialogHeader>
        {open && (
          <CheckoutErrorBoundary>
            <Suspense fallback={<p role="status">Loading checkout…</p>}>
              <CheckoutForm key={priceId} priceId={priceId} />
            </Suspense>
          </CheckoutErrorBoundary>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function BuyButton({ priceId, className, children }: { priceId: PriceId; className?: string; children: ReactNode }) {
  const { user, plan } = useAccount();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const owned = plan === "premium";
  return (
    <>
      <button
        type="button"
        className={className}
        disabled={owned}
        onClick={() => {
          if (!user) { navigate({ to: "/auth", search: { next: priceId } }); return; }
          setOpen(true);
        }}
      >
        {owned ? "You're on Premium" : children}
      </button>
      {open && <CheckoutDialog open={open} onOpenChange={setOpen} priceId={priceId} />}
    </>
  );
}
