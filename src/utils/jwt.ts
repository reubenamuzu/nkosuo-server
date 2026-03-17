import jwt from 'jsonwebtoken'
import { JWT_EXPIRES_IN, JWT_REFRESH_EXPIRES_IN } from '../config/constants'

function getSecrets(): { access: string; refresh: string } {
  const access = process.env.JWT_SECRET
  const refresh = process.env.JWT_REFRESH_SECRET
  if (!access || !refresh) throw new Error('JWT secrets not configured')
  return { access, refresh }
}

export function signAccessToken(payload: { userId: string }): string {
  const { access } = getSecrets()
  return jwt.sign(payload, access, { expiresIn: JWT_EXPIRES_IN } as jwt.SignOptions)
}

export function signRefreshToken(payload: { userId: string }): string {
  const { refresh } = getSecrets()
  return jwt.sign(payload, refresh, { expiresIn: JWT_REFRESH_EXPIRES_IN } as jwt.SignOptions)
}

export function verifyAccessToken(token: string): { userId: string } {
  const { access } = getSecrets()
  return jwt.verify(token, access) as { userId: string }
}

export function verifyRefreshToken(token: string): { userId: string } {
  const { refresh } = getSecrets()
  return jwt.verify(token, refresh) as { userId: string }
}
