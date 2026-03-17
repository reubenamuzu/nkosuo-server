import { Request, Response } from 'express'
import { z } from 'zod'
import { success, error } from '../utils/response'
import { checkDailyLimit } from '../services/claude.service'
import * as claude from '../services/claude.service'
import { AIFeature } from '../models/AIUsage.model'

async function withLimitCheck(
  res: Response,
  userId: string,
  feature: AIFeature,
  fn: () => Promise<unknown>
): Promise<void> {
  const withinLimit = await checkDailyLimit(userId, feature)
  if (!withinLimit) {
    error(res, `Daily limit reached for ${feature}. Try again tomorrow.`, 429)
    return
  }
  const result = await fn()
  success(res, result)
}

export async function chat(req: Request, res: Response): Promise<void> {
  const schema = z.object({
    messages: z.array(
      z.object({ role: z.enum(['user', 'assistant']), content: z.string() })
    ).min(1),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    error(res, 'Validation failed', 400, parsed.error.flatten().fieldErrors)
    return
  }
  await withLimitCheck(res, req.userId, 'chat', () =>
    claude.aiChat(req.userId, parsed.data.messages)
  )
}

export async function groupReport(req: Request, res: Response): Promise<void> {
  const groupId = String(req.params.groupId)
  await withLimitCheck(res, req.userId, 'report', () =>
    claude.aiGroupReport(req.userId, groupId)
  )
}

export async function insight(req: Request, res: Response): Promise<void> {
  const groupId = String(req.params.groupId)
  await withLimitCheck(res, req.userId, 'insight', () =>
    claude.aiInsight(req.userId, groupId)
  )
}

export async function paymentPrediction(req: Request, res: Response): Promise<void> {
  const groupId = String(req.params.groupId)
  await withLimitCheck(res, req.userId, 'prediction', () =>
    claude.aiPaymentPrediction(req.userId, groupId)
  )
}

export async function groupSetup(req: Request, res: Response): Promise<void> {
  const { description } = req.body
  if (!description) {
    error(res, 'Description is required', 400)
    return
  }
  await withLimitCheck(res, req.userId, 'groupSetup', () =>
    claude.aiGroupSetup(req.userId, description as string)
  )
}

export async function anomalyDetection(req: Request, res: Response): Promise<void> {
  const groupId = String(req.params.groupId)
  await withLimitCheck(res, req.userId, 'anomaly', () =>
    claude.aiAnomalyDetection(req.userId, groupId)
  )
}

export async function payoutOrder(req: Request, res: Response): Promise<void> {
  const groupId = String(req.params.groupId)
  await withLimitCheck(res, req.userId, 'payoutOrder', () =>
    claude.aiPayoutOrder(req.userId, groupId)
  )
}
