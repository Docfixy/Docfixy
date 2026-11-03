import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

export function formatRemaining(ms: number) {
  if (ms <= 0) return "Expired";
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${h}h ${String(m).padStart(2, "0")}m ${String(sec).padStart(2, "0")}s`;
}

// Live countdown for an active Day Pass. Used on the account screen once passes can be bought.
export function PassCountdown({ expiresAt }: { expiresAt: Date }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = expiresAt.getTime() - now;
  return (
    <div className="flex items-center gap-2 rounded-xl bg-accent p-3 text-sm">
      <Clock className="h-4 w-4 text-primary" />
      {left > 0 ? <>Day Pass ends in <b className="tabular-nums">{formatRemaining(left)}</b></> : "Your Day Pass has expired."}
    </div>
  );
}
