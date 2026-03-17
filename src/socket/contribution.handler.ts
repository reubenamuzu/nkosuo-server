import { Server, Socket } from 'socket.io'

export function registerContributionHandlers(io: Server, socket: Socket): void {
  // Admins can subscribe to contribution updates for their groups
  socket.on('contributions:subscribe', (groupId: string) => {
    socket.join(`group:${groupId}`)
  })

  socket.on('contributions:unsubscribe', (groupId: string) => {
    socket.leave(`group:${groupId}`)
  })
}

export function emitContributionNew(
  io: Server,
  groupId: string,
  memberIds: string[],
  data: {
    memberName: string
    amount: number
    period: string
    groupId: string
  }
): void {
  // Emit to group room
  io.to(`group:${groupId}`).emit('contribution:new', data)
  // Emit to each member's personal room
  memberIds.forEach((id) => {
    io.to(`user:${id}`).emit('contribution:new', data)
  })
}
