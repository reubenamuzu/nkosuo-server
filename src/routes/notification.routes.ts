import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import * as notification from '../controllers/notification.controller'

const router = Router()

router.use(authenticate)

router.get('/', notification.getNotifications)
router.patch('/read-all', notification.markAsRead)
router.patch('/push-token', notification.updatePushToken)

export default router
