import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import * as payout from '../controllers/payout.controller'

const router = Router()

router.use(authenticate)

router.post('/request', payout.requestPayout)
router.patch('/:id/approve', payout.approvePayout)
router.get('/group/:groupId', payout.getGroupPayouts)

export default router
