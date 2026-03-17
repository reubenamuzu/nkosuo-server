import { Request, Response, NextFunction } from 'express'
import { Error as MongooseError } from 'mongoose'
import { error } from '../utils/response'

interface MongoError extends Error {
  code?: number
  keyValue?: Record<string, unknown>
}

export const errorMiddleware = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  console.error(err)

  if (err instanceof MongooseError.ValidationError) {
    const errors: Record<string, string> = {}
    for (const field in err.errors) {
      errors[field] = err.errors[field].message
    }
    error(res, 'Validation failed', 400, errors)
    return
  }

  const mongoErr = err as MongoError
  if (mongoErr.code === 11000) {
    const field = Object.keys(mongoErr.keyValue || {})[0] || 'field'
    error(res, `${field} already exists`, 409)
    return
  }

  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    error(res, 'Invalid or expired token', 401)
    return
  }

  const message =
    process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message
  error(res, message, 500)
}
