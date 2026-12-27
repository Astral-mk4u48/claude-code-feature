import { getEnv } from "./env";
import { logger } from "./logger";
import { registerShutdownHook } from "./lifecycle";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
  backend: "upstash" | "memory";
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, BucketEntry>();
const MAX_BUCKETS = 2000;

registerShutdownHook(() => {
  memoryBuckets.clear();
});

function pruneExpiredBuckets(now: number) {
  if (memoryBuckets.size < MAX_BUCKETS) {
    return;
  }
  for (const [key, entry] of memoryBuckets.entries()) {
    if (entry.resetAt <= now) {
      memoryBuckets.delete(key);
    }
  }
}

async function checkUpstashRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  restUrl: string,
  restToken: string
): Promise<RateLimitResult | null> {
  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  const redisKey = `ratelimit:ccf:${key}`;

  try {
    const response = await fetch(`${restUrl.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${restToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["PTTL", redisKey],
      ]),
      signal: AbortSignal.timeout(2000),
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as Array<{ result?: number }>;
    const count = Number(payload[0]?.result ?? 1);
    let pttl = Number(payload[1]?.result ?? -1);

    if (count === 1 || pttl < 0) {
      await fetch(`${restUrl.replace(/\/$/, "")}/EXPIRE/${encodeURIComponent(redisKey)}/${windowSeconds}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${restToken}` },
        signal: AbortSignal.timeout(1500),
      });
      pttl = windowMs;
    }

    const resetAt = Date.now() + Math.max(1000, pttl);
    const remaining = Math.max(0, limit - count);
    const allowed = count <= limit;

    return {
      allowed,
      limit,
      remaining,
      resetAt,
      retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil(pttl / 1000)),
      backend: "upstash",
    };
  } catch (err) {
    logger.warn({ err }, "upstash rate limit unavailable, falling back to in-memory limiter");
    return null;
  }
}

export async function checkRateLimit(clientKey: string): Promise<RateLimitResult> {
  const env = getEnv();
  const limit = env.RATE_LIMIT_MAX_REQUESTS;
  const windowMs = env.RATE_LIMIT_WINDOW_MS;

  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    const upstash = await checkUpstashRateLimit(
      clientKey,
      limit,
      windowMs,
      env.UPSTASH_REDIS_REST_URL,
      env.UPSTASH_REDIS_REST_TOKEN
    );
    if (upstash) {
      return upstash;
    }
  }

  const now = Date.now();
  pruneExpiredBuckets(now);

  const existing = memoryBuckets.get(clientKey);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    memoryBuckets.set(clientKey, { count: 1, resetAt });
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - 1),
      resetAt,
      retryAfterSeconds: 0,
      backend: "memory",
    };
  }

  existing.count += 1;
  const remaining = Math.max(0, limit - existing.count);
  const allowed = existing.count <= limit;

  return {
    allowed,
    limit,
    remaining,
    resetAt: existing.resetAt,
    retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    backend: "memory",
  };
}

export function resetRateLimitStore(): void {
  memoryBuckets.clear();
}

export function getClientIdentifier(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first;
    }
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }
  return "127.0.0.1";
}
