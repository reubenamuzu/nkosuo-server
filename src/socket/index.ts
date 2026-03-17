import { Server, Socket } from 'socket.io'
import { verifyAccessToken } from '../utils/jwt'
import { registerChatHandlers } from './chat.handler'
import { registerContributionHandlers } from './contribution.handler'
import { registerPayoutHandlers } from './payout.handler'

export function initSocket(io: Server): void {
  io.use((socket: Socket, next) => {
    try {
      const token = socket.handshake.auth.token as string
      if (!token) throw new Error('No token provided')
      const decoded = verifyAccessToken(token)
      socket.data.userId = decoded.userId
      next()
    } catch {
      next(new Error('Authentication failed'))
    }
  })

  io.on('connection', (socket: Socket) => {
    const userId = socket.data.userId as string
    console.log(`Socket connected: ${userId}`)

    socket.join(`user:${userId}`)

    registerChatHandlers(io, socket)
    registerContributionHandlers(io, socket)
    registerPayoutHandlers(io, socket)

    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${userId}`)
    })
  })
}
