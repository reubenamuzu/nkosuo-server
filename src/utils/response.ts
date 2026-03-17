import { Response } from 'express'

export function success(
  res: Response,
  data: unknown,
  message = 'Success',
  status = 200
): Response {
  return res.status(status).json({ success: true, message, data })
}

export function error(
  res: Response,
  message: string,
  status = 400,
  errors?: unknown
): Response {
  return res.status(status).json({ success: false, message, ...(errors !== undefined && { errors }) })
}
