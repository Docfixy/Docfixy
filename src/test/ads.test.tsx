import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AD_SLOTS, AdSlot } from "@/components/AccountBits";

const account = vi.hoisted(() => ({ ready: true, premium: false, plan: "free" }));
vi.mock("@/hooks/useAccount", () => ({ useAccount: () => account }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  Object.assign(account, { ready: true, premium: false, plan: "free" });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function renderAds() {
  act(() => root.render(<><AdSlot slot={AD_SLOTS.display} /><AdSlot slot={AD_SLOTS.inline} /><AdSlot slot={AD_SLOTS.inline} /></>));
}

describe("Paid plans remove all advertisements", () => {
  it("removes existing home, result and batch ads when Premium activates", () => {
    renderAds();
    expect(container.querySelectorAll(".adsbygoogle")).toHaveLength(3);
    Object.assign(account, { premium: true, plan: "premium" });
    renderAds();
    expect(container.childElementCount).toBe(0);
  });

  it("removes existing ads when a Day Pass activates", () => {
    renderAds();
    expect(container.querySelectorAll(".adsbygoogle")).toHaveLength(3);
    Object.assign(account, { premium: true, plan: "pass" });
    renderAds();
    expect(container.childElementCount).toBe(0);
  });

  it("does not load ads while paid access is being checked", () => {
    account.ready = false;
    const push = vi.fn();
    Object.assign(window, { adsbygoogle: { push } });
    renderAds();
    expect(container.childElementCount).toBe(0);
    expect(push).not.toHaveBeenCalled();
  });
});