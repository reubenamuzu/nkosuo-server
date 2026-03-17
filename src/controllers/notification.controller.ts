import { Request, Response } from 'express'
import { Notification } from '../models/Notification.model'
import { User } from '../models/User.model'
import { success, error } from '../utils/response'

export async function getNotifications(req: Request, res: Response): Promise<void> {
  const page = parseInt(req.query.page as string) || 1
  const limit = 20
  const skip = (page - 1) * limit

  const notifications = await Notification.find({ user: req.userId })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)

  const unreadCount = await Notification.countDocuments({ user: req.userId, isRead: false })

  success(res, { notifications, unreadCount })
}

export async function markAsRead(req: Request, res: Response): Promise<void> {
  await Notification.updateMany(
    { user: req.userId, isRead: false },
    { isRead: true }
  )
  success(res, null, 'Notifications marked as read')
}

export async function updatePushToken(req: Request, res: Response): Promise<void> {
  const { pushToken } = req.body
  if (!pushToken) {
    error(res, 'pushToken is required', 400)
    return
  }
  await User.updateOne({ _id: req.userId }, { pushToken })
  success(res, null, 'Push token updated')
}
