import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware'
import * as group from '../controllers/group.controller'

const router = Router()

router.use(authenticate)

router.post('/', group.createGroup)
router.get('/', group.getMyGroups)
router.get('/:id', group.getGroupById)
router.post('/:id/join', group.joinGroup)
router.get('/:id/invite', group.getInviteLink)
router.patch('/:id/draw', group.setPayoutOrder)

export default router
