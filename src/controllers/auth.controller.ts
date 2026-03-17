import { Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import axios from 'axios'
import { z } from 'zod'
import { User } from '../models/User.model'
import { getRedis } from '../config/redis'
import { OTP_EXPIRES_IN } from '../config/constants'
import { generateOTP } from '../utils/generateId'
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt'
import { success, error } from '../utils/response'
import * as arkesel from '../services/arkesel.service'

const registerSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().regex(/^0[0-9]{9}$/, 'Phone must be 10 digits starting with 0'),
  password: z.string().min(8),
})

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

const verifyOtpSchema = z.object({
  phone: z.string(),
  otp: z.string().length(6),
})

export async function register(req: Request, res: Response): Promise<void> {
  const parsed = registerSchema.safeParse(req.body)
  if (!parsed.success) {
    error(res, 'Validation failed', 400, parsed.error.flatten().fieldErrors)
    return
  }
  const { fullName, email, phone, password } = parsed.data

  const existing = await User.findOne({ $or: [{ email }, { phone }] })
  if (existing) {
    error(res, existing.email === email ? 'Email already registered' : 'Phone already registered', 409)
    return
  }

  const passwordHash = await bcrypt.hash(password, 12)
  const user = await User.create({ fullName, email, phone, passwordHash })

  const otp = generateOTP()
  const redis = getRedis()
  await redis.set(`otp:${phone}`, otp, { ex: OTP_EXPIRES_IN })

  try {
    await arkesel.sendOTP(phone, otp, fullName)
  } catch (smsErr) {
    console.error('[Register] Failed to send OTP SMS:', smsErr)
    // Still return success — OTP is stored, user can request resend
  }

  success(res, { user: { id: user._id, fullName: user.fullName, email: user.email, phone: user.phone } }, 'OTP sent to phone', 201)
}

export async function login(req: Request, res: Response): Promise<void> {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) {
    error(res, 'Validation failed', 400, parsed.error.flatten().fieldErrors)
    return
  }
  const { email, password } = parsed.data

  const user = await User.findOne({ email }).select('+passwordHash')
  if (!user || !user.passwordHash) {
    error(res, 'Invalid credentials', 401)
    return
  }

  const valid = await bcrypt.compare(password, user.passwordHash)
  if (!valid) {
    error(res, 'Invalid credentials', 401)
    return
  }

  if (!user.isPhoneVerified) {
    error(res, 'Please verify your phone first', 403)
    return
  }

  const accessToken = signAccessToken({ userId: user._id.toString() })
  const refreshToken = signRefreshToken({ userId: user._id.toString() })

  success(res, {
    accessToken,
    refreshToken,
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      subscription: user.subscription,
    },
  })
}

export async function googleAuth(req: Request, res: Response): Promise<void> {
  const { idToken } = req.body
  if (!idToken) {
    error(res, 'idToken is required', 400)
    return
  }

  const googleRes = await axios.get(`https://oauth2.googleapis.com/tokeninfo?id_token=${idToken}`)
  const { sub: googleId, email, name, picture } = googleRes.data

  if (!email || !googleId) {
    error(res, 'Invalid Google token', 401)
    return
  }

  let user = await User.findOne({ $or: [{ googleId }, { email }] })
  if (!user) {
    user = await User.create({
      fullName: name || email.split('@')[0],
      email,
      googleId,
      profileImage: picture,
      isEmailVerified: true,
      isPhoneVerified: false,
      phone: `google_${googleId}`,
    })
  } else if (!user.googleId) {
    user.googleId = googleId
    if (picture) user.profileImage = picture
    await user.save()
  }

  const accessToken = signAccessToken({ userId: user._id.toString() })
  const refreshToken = signRefreshToken({ userId: user._id.toString() })

  success(res, {
    accessToken,
    refreshToken,
    user: {
      id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      subscription: user.subscription,
    },
  })
}

export async function verifyPhone(req: Request, res: Response): Promise<void> {
  const { phone } = req.body
  if (!phone) {
    error(res, 'Phone is required', 400)
    return
  }

  const otp = generateOTP()
  const redis = getRedis()
  await redis.set(`otp:${phone}`, otp, { ex: OTP_EXPIRES_IN })
  const existingUser = await User.findOne({ phone })
  await arkesel.sendOTP(phone, otp, existingUser?.fullName).catch(console.error)

  success(res, null, 'OTP sent')
}

export async function verifyOtp(req: Request, res: Response): Promise<void> {
  const parsed = verifyOtpSchema.safeParse(req.body)
  if (!parsed.success) {
    error(res, 'Validation failed', 400, parsed.error.flatten().fieldErrors)
    return
  }
  const { phone, otp } = parsed.data

  const redis = getRedis()
  const stored = await redis.get<string>(`otp:${phone}`)

  if (!stored || stored !== otp) {
    error(res, 'Invalid or expired OTP', 400)
    return
  }

  await User.updateOne({ phone }, { isPhoneVerified: true })
  await redis.del(`otp:${phone}`)

  success(res, null, 'Phone verified successfully')
}

export async function refreshToken(req: Request, res: Response): Promise<void> {
  const { refreshToken: token } = req.body
  if (!token) {
    error(res, 'Refresh token required', 400)
    return
  }

  const decoded = verifyRefreshToken(token)
  const accessToken = signAccessToken({ userId: decoded.userId })

  success(res, { accessToken })
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const { phone } = req.body
  if (!phone) {
    error(res, 'Phone is required', 400)
    return
  }

  const user = await User.findOne({ phone })
  if (!user) {
    // Return success even if not found to prevent enumeration
    success(res, null, 'OTP sent if phone is registered')
    return
  }

  const otp = generateOTP()
  const redis = getRedis()
  await redis.set(`pwd_otp:${phone}`, otp, { ex: OTP_EXPIRES_IN })
  await arkesel.sendOTP(phone, otp, user.fullName).catch(console.error)

  success(res, null, 'OTP sent if phone is registered')
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const schema = z.object({
    phone: z.string(),
    otp: z.string().length(6),
    newPassword: z.string().min(8),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) {
    error(res, 'Validation failed', 400, parsed.error.flatten().fieldErrors)
    return
  }
  const { phone, otp, newPassword } = parsed.data

  const redis = getRedis()
  const stored = await redis.get<string>(`pwd_otp:${phone}`)
  if (!stored || stored !== otp) {
    error(res, 'Invalid or expired OTP', 400)
    return
  }

  const passwordHash = await bcrypt.hash(newPassword, 12)
  await User.updateOne({ phone }, { passwordHash })
  await redis.del(`pwd_otp:${phone}`)

  success(res, null, 'Password reset successfully')
}
