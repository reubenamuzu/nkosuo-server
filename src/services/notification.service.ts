import axios from 'axios'
import { Server } from 'socket.io'
import { User } from '../models/User.model'
import { Notification } from '../models/Notification.model'

export async function sendPushNotification(
  pushToken: string,
  title: string,
  body: string,
  data?: object
): Promise<void> {
  if (!pushToken || !pushToken.startsWith('ExponentPushToken')) return
  await axios.post('https://exp.host/--/api/v2/push/send', {
    to: pushToken,
    title,
    body,
    data,
    sound: 'default',
  })
}

export async function notifyUser(
  userId: string,
  type: 'reminder' | 'confirmation' | 'payout' | 'system' | 'ai',
  title: string,
  body: string
): Promise<void> {
  await Notification.create({ user: userId, type, title, body })

  const user = await User.findById(userId).select('pushToken')
  if (user?.pushToken) {
    await sendPushNotification(user.pushToken, title, body).catch(console.error)
  }
}

export async function emitToUser(
  io: Server,
  userId: string,
  event: string,
  data: object
): Promise<void> {
  io.to(`user:${userId}`).emit(event, data)
}
