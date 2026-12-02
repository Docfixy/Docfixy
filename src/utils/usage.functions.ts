import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { FREE_DAILY, FREE_NETWORK_DAILY } from "@/lib/plans";

type UsageInput = { deviceId: string; env: "sandbox" | "live" };

// Reuse existing counters for the current UTC day when deploying the new limits.
async function subjectHash(value: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode("docfixy:" + value),
  );
  return Buffer.from(new Uint8Array(digest)).toString("hex").slice(0, 40);
}

function validate(data: UsageInput) {
  if (typeof data.deviceId !== "string" || !/^[a-zA-Z0-9-]{8,64}$/.test(data.deviceId)) {
    throw new Error("Invalid device");
  }
  if (data.env !== "sandbox" && data.env !== "live") throw new Error("Invalid environment");
  return data;
}

async function checkUsage({ deviceId, env }: UsageInput, consume: boolean) {
  const headers = getRequest().headers;
  const ip =
    headers.get("cf-connecting-ip") || headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const token = headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  let userId: string | undefined;
  if (token) {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error && (!error.status || error.status >= 500)) throw error;
    userId = data.user?.id;
  }
  if (userId) {
    const { data, error } = await supabaseAdmin.rpc("has_premium", {
      user_uuid: userId,
      check_env: env,
    });
    if (error) throw error;
    if (data) return { used: 0, limit: FREE_DAILY, premium: true, decision: "allowed" as const };
  }

  const { data, error } = await supabaseAdmin
    .rpc("compression_usage", {
      _primary_subject: userId ? `user:${userId}` : `dev:${await subjectHash(deviceId)}`,
      _network_subject: ip ? `ip:${await subjectHash(ip)}` : null,
      _daily_limit: FREE_DAILY,
      _network_limit: FREE_NETWORK_DAILY,
      _consume: consume,
    })
    .single();
  if (error) throw error;
  if (!data) throw new Error("Missing compression allowance");
  return { used: data.used, limit: FREE_DAILY, premium: false, decision: data.decision };
}

export const getUsageStatus = createServerFn({ method: "POST" })
  .validator(validate)
  .handler(({ data }) => checkUsage(data, false));

export const recordCompression = createServerFn({ method: "POST" })
  .validator(validate)
  .handler(({ data }) => checkUsage(data, true));
