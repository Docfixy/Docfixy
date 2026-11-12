import { describe, expect, it } from "vitest";
import { LIMITS, usePage } from "@/lib/usePages";
describe("official upload limits", () => {
  it("IRS is 15 MB and page targets under it", () => { expect(LIMITS.irs.limit).toContain("15 MB"); expect(usePage("/compress-pdf-for-irs").targetMb).toBeLessThan(15); });
  it("USCIS is 12 MB and page targets under it", () => { expect(LIMITS.uscis.limit).toContain("12 MB"); expect(usePage("/compress-pdf-for-uscis").targetMb).toBeLessThan(12); });
  it("Common App is 2,000 KB and page targets under it", () => { expect(LIMITS.commonApp.limit).toBe("2,000 KB"); expect(usePage("/compress-pdf-for-common-app").targetMb).toBeLessThan(1.953); });
});
