import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { FREE_DAILY } from "@/lib/plans";

// Counts compressions only (never file data). Subjects are salted hashes of IP, device id and account.
async function sha(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("shrinkpdf:" + s));
  return Buffer.from(new Uint8Array(d)).toString("hex").slice(0, 40);
}

async function identify(deviceId: string, env: "sandbox" | "live") {
  const req = getRequest();
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let userId: string | null = null;
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (token) {
    const { data } = await supabaseAdmin.auth.getUser(token);
    userId = data.user?.id ?? null;
  }
  let premium = false;
  if (userId) {
    const { data } = await supabaseAdmin.rpc("has_premium", { user_uuid: userId, check_env: env });
    premium = !!data;
  }
  const subjects = [`ip:${await sha(ip)}`, `dev:${await sha(deviceId)}`];
  if (userId) subjects.push(`user:${userId}`);
  return { supabaseAdmin, subjects, premium };
}

const validate = (d: { deviceId: string; env: "sandbox" | "live" }) => {
  if (typeof d.deviceId !== "string" || !/^[a-zA-Z0-9-]{8,64}$/.test(d.deviceId)) throw new Error("Invalid device");
  if (d.env !== "sandbox" && d.env !== "live") throw new Error("Invalid env");
  return d;
};

export const getUsageStatus = createServerFn({ method: "POST" })
  .inputValidator(validate)
  .handler(async ({ data }) => {
    const { supabaseAdmin, subjects, premium } = await identify(data.deviceId, data.env);
    if (premium) return { used: 0, limit: FREE_DAILY, premium: true };
    const today = new Date().toISOString().slice(0, 10);
    const { data: rows } = await supabaseAdmin.from("usage_counts").select("count").in("subject", subjects).eq("day", today);
    const used = Math.max(0, ...(rows ?? []).map((r) => r.count));
    return { used, limit: FREE_DAILY, premium: false };
  });

export const recordCompression = createServerFn({ method: "POST" })
  .inputValidator(validate)
  .handler(async ({ data }) => {
    const { supabaseAdmin, subjects, premium } = await identify(data.deviceId, data.env);
    if (premium) return { allowed: true, used: 0, premium: true };
    const { data: n } = await supabaseAdmin.rpc("bump_usage", { _subjects: subjects, _limit: FREE_DAILY });
    return n === -1 ? { allowed: false, used: FREE_DAILY, premium: false } : { allowed: true, used: n ?? 0, premium: false };
  });
