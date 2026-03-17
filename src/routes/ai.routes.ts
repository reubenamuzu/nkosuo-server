import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import { requireAIAddon } from '../middleware/aiAccess.middleware'
import * as ai from '../controllers/ai.controller'

const router = Router()

router.use(authenticate, requireAIAddon)

router.post('/chat', ai.chat)
router.get('/report/:groupId', ai.groupReport)
router.get('/insight/:groupId', ai.insight)
router.get('/prediction/:groupId', ai.paymentPrediction)
router.post('/group-setup', ai.groupSetup)
router.get('/anomaly/:groupId', ai.anomalyDetection)
router.get('/payout-order/:groupId', ai.payoutOrder)

export default router
