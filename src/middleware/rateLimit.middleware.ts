import { Request, Response, NextFunction } from 'express'
import { getRedis } from '../config/redis'
import { AI_DAILY_LIMITS } from '../config/constants'
import { error } from '../utils/response'
import { AIFeature } from '../models/AIUsage.model'

async function createRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const redis = getRedis()
    const current = await redis.incr(key)
    if (current === 1) {
      await redis.expire(key, windowSeconds)
    }
    if (current > maxRequests) {
      error(res, 'Too many requests. Please try again later.', 429)
      return
    }
    next()
  } catch {
    // If Redis is unavailable, allow the request through
    next()
  }
}

export const authLimiter = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const key = `rl:auth:${req.ip}`
  await createRateLimit(key, 5, 15 * 60, res, next)
}

export const apiLimiter = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const userId = req.userId || req.ip
  const key = `rl:api:${userId}`
  await createRateLimit(key, 100, 60, res, next)
}

export function aiFeatureLimiter(feature: AIFeature) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const maxDaily = AI_DAILY_LIMITS[feature as keyof typeof AI_DAILY_LIMITS]
    if (maxDaily === undefined) {
      next()
      return
    }
    const userId = req.userId
    const today = new Date().toISOString().slice(0, 10)
    const key = `rl:ai:${feature}:${userId}:${today}`
    await createRateLimit(key, maxDaily, 24 * 60 * 60, res, next)
  }
}
