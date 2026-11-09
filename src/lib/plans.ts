export const BATCH_FREE = 3;
export const BATCH_PREMIUM = 20;
export const FREE_DAILY = 3;
const MB = 1024 * 1024;
export const FREE_MAX_BYTES = 20 * MB;
export const PREMIUM_MAX_BYTES = 200 * MB;
export const PASS_MS = 24 * 60 * 60 * 1000;
/** Show the "expiring soon" notice when this much time is left on a Day Pass. */
export const EXPIRING_SOON_MS = 2 * 60 * 60 * 1000;

/** How many PDFs a user may queue in one batch. */
export const batchLimit = (premium: boolean) => (premium ? BATCH_PREMIUM : BATCH_FREE);
export const maxFileBytes = (premium: boolean) => (premium ? PREMIUM_MAX_BYTES : FREE_MAX_BYTES);

/** A new Day Pass lasts 24h from now, or extends an active pass by 24h. */
export function passExpiry(now: Date, currentExpiry: Date | null): Date {
  const base = currentExpiry && currentExpiry > now ? currentExpiry : now;
  return new Date(base.getTime() + PASS_MS);
}
export const isExpiringSoon = (expiresAt: Date, now = new Date()) => {
  const left = expiresAt.getTime() - now.getTime();
  return left > 0 && left <= EXPIRING_SOON_MS;
};
