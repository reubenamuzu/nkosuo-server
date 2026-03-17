import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import { errorMiddleware } from './middleware/error.middleware'

import authRoutes from './routes/auth.routes'
import groupRoutes from './routes/group.routes'
import contributionRoutes from './routes/contribution.routes'
import payoutRoutes from './routes/payout.routes'
import aiRoutes from './routes/ai.routes'
import notificationRoutes from './routes/notification.routes'
import webhookRoutes from './routes/webhook.routes'

const app = express()

// Paystack webhook needs raw body — must be before express.json()
app.use('/api/webhooks', express.raw({ type: 'application/json' }), webhookRoutes)

// Global middleware
app.use(helmet())
app.use(
  cors({
    origin: [
      process.env.WEB_URL || 'http://localhost:3000',
      process.env.CLIENT_URL || 'http://localhost:3001',
      process.env.MOBILE_URL || 'exp://localhost:19000',
    ],
    credentials: true,
  })
)
app.use(morgan('dev'))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// API routes
app.use('/api/auth', authRoutes)
app.use('/api/groups', groupRoutes)
app.use('/api/contributions', contributionRoutes)
app.use('/api/payouts', payoutRoutes)
app.use('/api/ai', aiRoutes)
app.use('/api/notifications', notificationRoutes)

// Global error handler
app.use(errorMiddleware)

export default app
