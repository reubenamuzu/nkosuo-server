import { Server, Socket } from 'socket.io'
import { Message } from '../models/Message.model'
import { User } from '../models/User.model'

export function registerChatHandlers(io: Server, socket: Socket): void {
  const userId = socket.data.userId as string

  socket.on('group:join', (groupId: string) => {
    socket.join(`group:${groupId}`)
  })

  socket.on('group:leave', (groupId: string) => {
    socket.leave(`group:${groupId}`)
  })

  socket.on(
    'message:send',
    async (data: { groupId: string; text: string }) => {
      try {
        const { groupId, text } = data
        if (!groupId || !text?.trim()) return

        const message = await Message.create({
          group: groupId,
          sender: userId,
          text: text.trim(),
        })

        const sender = await User.findById(userId).select('fullName profileImage')

        io.to(`group:${groupId}`).emit('message:new', {
          _id: message._id,
          group: groupId,
          sender: {
            _id: userId,
            fullName: sender?.fullName,
            profileImage: sender?.profileImage,
          },
          text: message.text,
          createdAt: message.createdAt,
        })
      } catch (err) {
        console.error('message:send error:', err)
        socket.emit('error', { message: 'Failed to send message' })
      }
    }
  )
}
