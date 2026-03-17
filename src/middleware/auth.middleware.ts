import { Request, Response, NextFunction } from 'express'
import { verifyAccessToken } from '../utils/jwt'
import { error } from '../utils/response'

declare global {
  namespace Express {
    interface Request {
      userId: string
    }
  }
}

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      error(res, 'No token provided', 401)
      return
    }
    const token = authHeader.split(' ')[1]
    const decoded = verifyAccessToken(token)
    req.userId = decoded.userId
    next()
  } catch {
    error(res, 'Invalid or expired token', 401)
  }
}
