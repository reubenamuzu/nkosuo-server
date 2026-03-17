import { Request, Response, NextFunction } from 'express'
import { User } from '../models/User.model'
import { error } from '../utils/response'

export const requireAIAddon = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await User.findById(req.userId).select('subscription')
    if (!user) {
      error(res, 'User not found', 404)
      return
    }
    if (!user.subscription.aiAddon) {
      error(res, 'SusuAI addon required. Upgrade at nkosuo.app', 403)
      return
    }
    next()
  } catch {
    error(res, 'Access check failed', 500)
  }
}
