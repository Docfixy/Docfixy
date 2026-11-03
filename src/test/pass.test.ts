import { it, expect } from "vitest";
import { formatRemaining } from "@/components/PassCountdown";
it("shows a full 24h pass as 24h 00m 00s", () => expect(formatRemaining(24 * 3600 * 1000)).toBe("24h 00m 00s"));
it("shows Expired once time is up", () => expect(formatRemaining(0)).toBe("Expired"));
