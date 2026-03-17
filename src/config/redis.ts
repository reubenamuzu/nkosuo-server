import { Redis } from '@upstash/redis'

let redis: Redis | null = null

// In-memory fallback for local dev when Upstash credentials are not set
const memStore = new Map<string, { value: string; expiresAt: number | null }>()

const memFallback = {
  async get<T>(key: string): Promise<T | null> {
    const entry = memStore.get(key)
    if (!entry) return null
    if (entry.expiresAt !== null && Date.now() > entry.expiresAt) {
      memStore.delete(key)
      return null
    }
    return entry.value as unknown as T
  },
  async set(key: string, value: unknown, opts?: { ex?: number }): Promise<void> {
    const expiresAt = opts?.ex ? Date.now() + opts.ex * 1000 : null
    memStore.set(key, { value: String(value), expiresAt })
  },
  async del(key: string): Promise<void> {
    memStore.delete(key)
  },
  async incr(key: string): Promise<number> {
    const entry = memStore.get(key)
    const current = entry ? parseInt(entry.value, 10) : 0
    const next = current + 1
    memStore.set(key, { value: String(next), expiresAt: entry?.expiresAt ?? null })
    return next
  },
  async expire(key: string, seconds: number): Promise<void> {
    const entry = memStore.get(key)
    if (entry) {
      memStore.set(key, { value: entry.value, expiresAt: Date.now() + seconds * 1000 })
    }
  },
}

function isRedisConfigured(): boolean {
  return !!(process.env.UPSTASH_REDIS_URL && process.env.UPSTASH_REDIS_TOKEN)
}

export function getRedis(): typeof memFallback | Redis {
  if (!isRedisConfigured()) {
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[Redis] Upstash credentials not set — using in-memory fallback (dev only)')
    }
    return memFallback
  }
  if (!redis) {
    redis = new Redis({
      url: process.env.UPSTASH_REDIS_URL!,
      token: process.env.UPSTASH_REDIS_TOKEN!,
    })
  }
  return redis
}
