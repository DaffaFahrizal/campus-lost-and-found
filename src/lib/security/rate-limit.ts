import crypto from "node:crypto";

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
}

interface BucketEntry {
  timestamps: number[];
}

export class InMemoryRateLimiter {
  private buckets = new Map<string, BucketEntry>();

  check(key: string, limit: number, windowMs: number): RateLimitResult {
    const now = Date.now();
    const cutoff = now - windowMs;
    const existing = this.buckets.get(key);
    const active = existing
      ? existing.timestamps.filter((ts) => ts > cutoff)
      : [];

    if (active.length >= limit) {
      const oldest = active[0] ?? now;
      this.buckets.set(key, { timestamps: active });
      return {
        allowed: false,
        limit,
        remaining: 0,
        resetAt: oldest + windowMs,
      };
    }

    active.push(now);
    this.buckets.set(key, { timestamps: active });

    // Opportunistic cleanup so the map stays bounded in long-lived processes
    if (this.buckets.size > 2000) {
      for (const [k, v] of this.buckets.entries()) {
        if (v.timestamps.every((ts) => ts <= cutoff)) {
          this.buckets.delete(k);
        }
      }
    }

    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - active.length),
      resetAt: now + windowMs,
    };
  }
}

const globalLimiter = new InMemoryRateLimiter();

async function checkUpstashRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL!;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN!;
  const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
  const redisKey = `ratelimit:${key}`;

  const res = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      ["INCR", redisKey],
      ["EXPIRE", redisKey, windowSeconds, "NX"],
      ["TTL", redisKey],
    ]),
  });

  if (!res.ok) {
    return globalLimiter.check(key, limit, windowMs);
  }

  const data = (await res.json()) as Array<{ result?: number }>;
  const count = Number(data[0]?.result ?? 1);
  const ttlSeconds = Number(data[2]?.result ?? windowSeconds);
  const resetAt = Date.now() + Math.max(1, ttlSeconds) * 1000;

  return {
    allowed: count <= limit,
    limit,
    remaining: Math.max(0, limit - count),
    resetAt,
  };
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<RateLimitResult> {
  if (
    process.env.UPSTASH_REDIS_REST_URL &&
    process.env.UPSTASH_REDIS_REST_TOKEN
  ) {
    try {
      return await checkUpstashRateLimit(key, limit, windowMs);
    } catch {
      return globalLimiter.check(key, limit, windowMs);
    }
  }
  return globalLimiter.check(key, limit, windowMs);
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export function hashIp(ip: string): string {
  const salt =
    process.env.IP_HASH_SALT ||
    process.env.CAPTCHA_SECRET ||
    "campus-lost-found-ip-salt";
  return crypto.createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}
