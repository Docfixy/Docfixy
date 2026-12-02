import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { meta } from "@/components/Site";
import { useAccount } from "@/hooks/useAccount";
import { currentEnv, isCheckoutSessionId } from "@/lib/stripe";
import { getCheckoutStatus } from "@/utils/payments.functions";

type CheckoutStatus = Awaited<ReturnType<typeof getCheckoutStatus>>;

export const Route = createFileRoute("/checkout/return")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { session_id?: string | undefined } => ({
    session_id: isCheckoutSessionId(search["session_id"]) ? search["session_id"] : undefined,
  }),
  head: () => ({ meta: [...meta("Checkout status — DocFixy", "Confirm your DocFixy purchase and access."), { name: "robots", content: "noindex" }] }),
  component: Return,
});

function Return() {
  const { session_id: sessionId } = Route.useSearch();
  const { ready, user, refresh } = useAccount();

  return (
    <main className="mx-auto max-w-md px-5 py-20 text-center">
      {!sessionId ? (
        <>
          <h1 className="text-2xl font-bold">Checkout could not be verified</h1>
          <p className="mt-2 text-muted-foreground">There’s no valid checkout reference on this page. View your account to check your access.</p>
        </>
      ) : !ready ? (
        <h1 className="text-2xl font-bold" role="status">Preparing payment confirmation…</h1>
      ) : !user ? (
        <>
          <h1 className="text-2xl font-bold">Sign in to verify your payment</h1>
          <p className="mt-2 text-muted-foreground">Use the DocFixy account you used during checkout.</p>
          <Link to="/auth" search={{ return_session: sessionId }} className="mt-4 inline-block rounded-md bg-primary px-5 py-2.5 font-semibold text-primary-foreground">Sign in</Link>
        </>
      ) : (
        <Confirmation key={`${user.id}:${sessionId}`} sessionId={sessionId} refreshAccount={refresh} />
      )}
      <div className="mt-6 flex justify-center gap-2">
        <Link to="/" className="rounded-md border px-5 py-2.5 font-semibold">Compress a PDF</Link>
        <Link to="/account" className="rounded-md border px-5 py-2.5 font-semibold">View account</Link>
      </div>
    </main>
  );
}

function Confirmation({ sessionId, refreshAccount }: { sessionId: string; refreshAccount: () => Promise<void> }) {
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<CheckoutStatus | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    let poll: ReturnType<typeof setTimeout> | undefined;
    const deadline = setTimeout(() => {
      controller.abort();
      clearTimeout(poll);
      setStatus((current) => current ?? { status: "unavailable" });
      setChecking(false);
    }, 20_000);

    async function verify() {
      const result = await getCheckoutStatus({
        data: { sessionId, environment: currentEnv() },
        signal: controller.signal,
      }).catch((): CheckoutStatus => ({ status: "unavailable" }));
      if (controller.signal.aborted) return;
      setStatus(result);
      if (result.status === "pending") {
        poll = setTimeout(verify, 2_500);
      } else {
        clearTimeout(deadline);
        setChecking(false);
        if (result.status === "active") void refreshAccount().catch(() => {});
      }
    }

    void verify();
    return () => {
      controller.abort();
      clearTimeout(deadline);
      clearTimeout(poll);
    };
  }, [sessionId, attempt, refreshAccount]);

  let heading = "Checking your payment…";
  let description = "We’re checking your checkout with Stripe.";
  switch (status?.status) {
    case "active":
      heading = "Checkout confirmed";
      description = status.plan === "day_pass_once" ? "Your 24-hour pass is active." : "Your Premium subscription is active.";
      break;
    case "inactive":
      heading = "Checkout confirmed";
      description = "Access from this purchase is no longer active. View your account for your current plan.";
      break;
    case "failed":
      heading = "Checkout could not be verified";
      description = "This checkout is invalid, expired, or incomplete. Check your account or contact support if you were charged.";
      break;
    case "pending":
      heading = "Payment confirmation pending";
      description = checking ? "We’re waiting for Stripe or for access to appear in your account." : "Confirmation is taking longer than expected. Check again in a moment.";
      break;
    case "unavailable":
      heading = "Payment confirmation unavailable";
      description = "We couldn’t check your payment right now. Try again in a moment.";
      break;
  }

  return (
    <>
      <div role="status">
        {status?.status === "active" && <CheckCircle2 aria-hidden="true" className="mx-auto mb-4 h-12 w-12 text-success" />}
        <h1 className="text-2xl font-bold">{heading}</h1>
        <p className="mt-2 text-muted-foreground">{description}</p>
      </div>
      {!checking && (status?.status === "pending" || status?.status === "unavailable") && (
        <button type="button" className="mt-4 rounded-md bg-primary px-5 py-2.5 font-semibold text-primary-foreground" onClick={() => {
          setStatus(null);
          setChecking(true);
          setAttempt((current) => current + 1);
        }}>Check again</button>
      )}
      {!checking && status?.status !== "active" && status?.status !== "inactive" && (
        <p className="mt-4 text-sm"><a className="underline" href="mailto:support@docfixy.com">Contact support</a></p>
      )}
    </>
  );
}
