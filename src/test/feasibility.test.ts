import { describe, it, expect } from "vitest";
import { judgeFeasibility } from "@/lib/compress";
const MB = 1024 * 1024;
describe("feasibility gauge", () => {
  it("is ok when an early ladder step meets target", () => {
    expect(judgeFeasibility([3, 2, 1.5, 1, 0.8, 0.6].map((x) => x * MB), 2 * MB).level).toBe("ok");
  });
  it("warns heavy and suggests Under 2 MB when only the lowest steps reach 1 MB", () => {
    const r = judgeFeasibility([8, 5, 1.7, 1.3, 1.1, 0.9].map((x) => x * MB), 1 * MB);
    expect(r).toEqual({ level: "heavy", quality: 40, suggest: 2 });
  });
  it("flags impossible targets", () => {
    expect(judgeFeasibility([20, 15, 12, 10, 8, 6].map((x) => x * MB), 1 * MB).level).toBe("impossible");
  });
});
