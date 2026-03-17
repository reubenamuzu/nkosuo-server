import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import * as contribution from '../controllers/contribution.controller'

const router = Router()

router.use(authenticate)

router.post('/cash', contribution.recordCashContribution)
router.post('/paystack', contribution.initPaystackContribution)
router.patch('/:id/confirm', contribution.confirmCashContribution)

export default router
