export const BATCH_FREE = 3;
export const BATCH_PREMIUM = 10;
/** How many PDFs a user may queue in one batch. */
export const batchLimit = (premium: boolean) => (premium ? BATCH_PREMIUM : BATCH_FREE);
