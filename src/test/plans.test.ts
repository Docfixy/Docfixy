import { describe, it, expect } from "vitest";
import { batchLimit } from "@/lib/plans";
describe("batch limits", () => {
  it("free users can batch 3 PDFs", () => expect(batchLimit(false)).toBe(3));
  it("premium users can batch 20 PDFs", () => expect(batchLimit(true)).toBe(20));
});

import { passExpiry, isExpiringSoon, maxFileBytes, FREE_DAILY } from "@/lib/plans";
describe("paid entitlements", () => {
  it("Day Pass lasts exactly 24 hours", () => {
    const now = new Date("2026-11-09T12:00:00Z");
    expect(passExpiry(now, null).toISOString()).toBe("2026-11-10T12:00:00.000Z");
  });
  it("renewing an active pass adds 24h on top", () => {
    const now = new Date("2026-11-09T12:00:00Z");
    expect(passExpiry(now, new Date("2026-11-09T20:00:00Z")).toISOString()).toBe("2026-11-10T20:00:00.000Z");
  });
  it("expiring-soon notice shows in the last 2 hours only", () => {
    const now = new Date("2026-11-09T12:00:00Z");
    expect(isExpiringSoon(new Date("2026-11-09T13:59:00Z"), now)).toBe(true);
    expect(isExpiringSoon(new Date("2026-11-09T14:01:00Z"), now)).toBe(false);
  });
  it("file limits: 20 MB free, 200 MB paid; 3 free per day", () => {
    expect(maxFileBytes(false)).toBe(20 * 1024 * 1024);
    expect(maxFileBytes(true)).toBe(200 * 1024 * 1024);
    expect(FREE_DAILY).toBe(3);
  });
});
