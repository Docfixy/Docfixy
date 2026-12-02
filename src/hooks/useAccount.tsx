import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { currentEnv } from "@/lib/stripe";
import { getUsageStatus, recordCompression } from "@/utils/usage.functions";
import { isSubscriptionActive, type CompressionAllowance } from "@/lib/plans";

export type Plan = "free" | "pass" | "premium";
type Account = {
  ready: boolean;
  user: User | null;
  plan: Plan;
  premium: boolean;
  passExpiresAt: Date | null;
  sub: { status: string; current_period_end: string | null; cancel_at_period_end: boolean | null } | null;
  used: number;
  refresh: () => Promise<void>;
  consume: () => Promise<CompressionAllowance>;
};

const Ctx = createContext<Account | null>(null);
const FALLBACK: Account = {
  ready: false, user: null, plan: "free", premium: false, passExpiresAt: null, sub: null, used: 0,
  refresh: async () => {}, consume: async () => "unavailable",
};

function deviceId() {
  const k = "docfixy-device";
  let v = localStorage.getItem(k);
  if (!v) { v = crypto.randomUUID(); localStorage.setItem(k, v); }
  return v;
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [passExpiresAt, setPass] = useState<Date | null>(null);
  const [sub, setSub] = useState<Account["sub"]>(null);
  const [used, setUsed] = useState(0);
  const [serverPremium, setServerPremium] = useState(false);

  const refresh = useCallback(async () => {
    const env = currentEnv();
    const { data: { user: u } } = await supabase.auth.getUser();
    setUser(u);
    if (u) {
      const [p, s] = await Promise.all([
        supabase.from("day_passes").select("expires_at").eq("user_id", u.id).eq("environment", env).order("expires_at", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("subscriptions").select("status,current_period_end,cancel_at_period_end").eq("user_id", u.id).eq("environment", env).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      setPass(p.data ? new Date(p.data.expires_at) : null);
      setSub(s.data ?? null);
    } else { setPass(null); setSub(null); setServerPremium(false); }
    try {
      const st = await getUsageStatus({ data: { deviceId: deviceId(), env } });
      setUsed(st.used); setServerPremium(st.premium);
    } catch { /* offline: keep last value */ }
    setReady(true);
  }, []);

  useEffect(() => {
    refresh();
    let authRefresh: ReturnType<typeof setTimeout> | undefined;
    const { data } = supabase.auth.onAuthStateChange((e) => {
      if (e === "SIGNED_IN" || e === "SIGNED_OUT" || e === "USER_UPDATED") {
        setReady(false);
        clearTimeout(authRefresh);
        authRefresh = setTimeout(() => void refresh(), 0);
      }
    });
    return () => {
      clearTimeout(authRefresh);
      data.subscription.unsubscribe();
    };
  }, [refresh]);

  const signedIn = Boolean(user);
  // Refresh limits on focus, and poll signed-in entitlements while visible.
  useEffect(() => {
    const onFocus = () => { void refresh(); };
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    let dailyRefresh: ReturnType<typeof setTimeout>;
    function scheduleDailyRefresh() {
      const nextDay = new Date();
      nextDay.setUTCHours(24, 0, 0, 500);
      dailyRefresh = setTimeout(() => {
        void refresh();
        scheduleDailyRefresh();
      }, nextDay.getTime() - Date.now());
    }
    scheduleDailyRefresh();
    const timer = signedIn ? setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 15_000) : undefined;
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      clearTimeout(dailyRefresh);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [signedIn, refresh]);

  // Re-check when a Day Pass runs out so access ends on time.
  const [, tick] = useState(0);
  useEffect(() => {
    if (!passExpiresAt) return;
    const ms = passExpiresAt.getTime() - Date.now();
    if (ms <= 0 || ms > 2 ** 31 - 1) return;
    const t = setTimeout(() => { tick((n) => n + 1); refresh(); }, ms + 500);
    return () => clearTimeout(t);
  }, [passExpiresAt, refresh]);

  const now = Date.now();
  const subActive = !!sub && isSubscriptionActive(sub.status, sub.current_period_end, now);
  const passActive = !!passExpiresAt && passExpiresAt.getTime() > now;
  const plan: Plan = subActive ? "premium" : passActive ? "pass" : "free";
  const premium = plan !== "free" || serverPremium;

  const consume = useCallback(async (): Promise<CompressionAllowance> => {
    if (premium) return "allowed";
    try {
      const r = await recordCompression({ data: { deviceId: deviceId(), env: currentEnv() } });
      setUsed(r.used);
      return r.decision;
    } catch {
      return "unavailable";
    }
  }, [premium]);

  return <Ctx.Provider value={{ ready, user, plan, premium, passExpiresAt: passActive ? passExpiresAt : null, sub, used, refresh, consume }}>{children}</Ctx.Provider>;
}

export function useAccount() {
  const c = useContext(Ctx);
  // Fallback keeps screens rendering (e.g. error pages or a hot-reload mid-update) as a signed-out free visitor.
  return c ?? FALLBACK;
}
