// @vitest-environment node
import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/types";
import { confirmCheckout } from "@/lib/checkout.server";
import { handlePaymentWebhook } from "@/routes/api/public/payments/webhook";

const { retrieve, rpc } = vi.hoisted(() => ({ retrieve: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/stripe.server", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/stripe.server")>(),
  createStripeClient: () => ({ checkout: { sessions: { retrieve } } }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc } }));

const USER_ID = "55ecd510-1c2b-4f02-9eb1-341ee60c486b";
const SESSION_ID = "cs_test_fixture";
const WEBHOOK_SECRET = "whsec_fixture";
const paidSession = {
  id: SESSION_ID,
  mode: "payment",
  livemode: false,
  status: "complete",
  payment_status: "paid",
  metadata: { userId: USER_ID, priceId: "day_pass_once" },
};

function accountWith(passRows: { expires_at: string }[] = []) {
  const request = vi.fn(async (url: string | URL | Request) => {
    const target = new URL(url instanceof Request ? url.url : url.toString());
    expect(target.pathname).toBe("/rest/v1/day_passes");
    expect(target.searchParams.get("user_id")).toBe(`eq.${USER_ID}`);
    expect(target.searchParams.get("stripe_session_id")).toBe(`eq.${SESSION_ID}`);
    expect(target.searchParams.get("environment")).toBe("eq.sandbox");
    return Response.json(passRows);
  });
  const supabase = createClient<Database>("https://database.example", "fixture-key", {
    global: { fetch: request },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return { userId: USER_ID, supabase, request };
}

function webhook(session = paidSession, secret = WEBHOOK_SECRET) {
  const payload = JSON.stringify({
    object: "event",
    livemode: session.livemode,
    type: "checkout.session.completed",
    data: { object: session },
  });
  return new Request("https://docfixy.test/api/public/payments/webhook?env=sandbox", {
    method: "POST",
    headers: { "stripe-signature": Stripe.webhooks.generateTestHeaderString({ payload, secret }) },
    body: payload,
  });
}

beforeEach(() => {
  retrieve.mockReset();
  rpc.mockReset();
  vi.stubEnv("PAYMENTS_SANDBOX_WEBHOOK_SECRET", WEBHOOK_SECRET);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("checkout status", () => {
  it("does not reveal a Stripe session from another account", async () => {
    retrieve.mockResolvedValue({ ...paidSession, metadata: { ...paidSession.metadata, userId: "other-account" } });
    const account = accountWith();
    expect(await confirmCheckout(SESSION_ID, "sandbox", account)).toEqual({ status: "failed" });
    expect(account.request).not.toHaveBeenCalled();
  });

  it("waits for the paid session's own entitlement", async () => {
    retrieve.mockResolvedValue(paidSession);
    expect(await confirmCheckout(SESSION_ID, "sandbox", accountWith())).toEqual({ status: "pending" });
    const account = accountWith([{ expires_at: new Date(Date.now() + 60_000).toISOString() }]);
    expect(await confirmCheckout(SESSION_ID, "sandbox", account)).toEqual({ status: "active", plan: "day_pass_once" });
  });

  it("distinguishes incomplete payment, failure, and a previous purchase", async () => {
    const account = accountWith([{ expires_at: new Date(Date.now() - 60_000).toISOString() }]);
    retrieve.mockResolvedValueOnce({ ...paidSession, payment_status: "unpaid" });
    expect(await confirmCheckout(SESSION_ID, "sandbox", account)).toEqual({ status: "pending" });
    retrieve.mockResolvedValueOnce({ ...paidSession, status: "expired" });
    expect(await confirmCheckout(SESSION_ID, "sandbox", account)).toEqual({ status: "failed" });
    retrieve.mockResolvedValueOnce(paidSession);
    expect(await confirmCheckout(SESSION_ID, "sandbox", account)).toEqual({ status: "inactive", plan: "day_pass_once" });
  });
});

describe("payment webhook", () => {
  it("returns a retryable status when the entitlement write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    rpc.mockResolvedValueOnce({ error: { code: "08006" } }).mockResolvedValueOnce({ error: null });
    expect((await handlePaymentWebhook(webhook())).status).toBe(503);
    expect((await handlePaymentWebhook(webhook())).status).toBe(200);
    expect(rpc.mock.calls).toEqual(Array(2).fill(["grant_paid_day_pass", {
      _user_id: USER_ID,
      _stripe_session_id: SESSION_ID,
      _environment: "sandbox",
    }]));
  });

  it("rejects invalid signatures and avoids granting unpaid checkouts", async () => {
    expect((await handlePaymentWebhook(webhook(paidSession, "whsec_invalid"))).status).toBe(400);
    expect((await handlePaymentWebhook(webhook({ ...paidSession, payment_status: "unpaid" }))).status).toBe(200);
    expect(rpc).not.toHaveBeenCalled();
  });
});
