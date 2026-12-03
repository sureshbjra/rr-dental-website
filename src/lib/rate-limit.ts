import "server-only";

// Small in-memory limiter for sign-in and reset requests. Good for a single server; move it to the
// database or Redis if the site ever runs on several instances.
type Bucket = { count: number; resetAt: number };
const store = (globalThis as unknown as { rrRateLimit?: Map<string, Bucket> }).rrRateLimit ?? new Map<string, Bucket>();
(globalThis as unknown as { rrRateLimit?: Map<string, Bucket> }).rrRateLimit = store;

/** Records one attempt. Returns false once `limit` attempts happened inside the window. */
export function allowAttempt(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const bucket = store.get(key);
  if (!bucket || bucket.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

export function clearAttempts(key: string) {
  store.delete(key);
}
