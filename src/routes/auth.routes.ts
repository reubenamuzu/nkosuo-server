import { Router } from 'express'
import { authLimiter } from '../middleware/rateLimit.middleware'
import * as auth from '../controllers/auth.controller'

const router = Router()

router.post('/register', authLimiter, auth.register)
router.post('/login', authLimiter, auth.login)
router.post('/google', auth.googleAuth)
router.post('/verify-phone', auth.verifyPhone)
router.post('/verify-otp', auth.verifyOtp)
router.post('/refresh', auth.refreshToken)
router.post('/forgot-password', authLimiter, auth.forgotPassword)
router.post('/reset-password', auth.resetPassword)

export default router
