import { Server, Socket } from 'socket.io'

export function registerPayoutHandlers(io: Server, socket: Socket): void {
  socket.on('payouts:subscribe', (groupId: string) => {
    socket.join(`group:${groupId}`)
  })
}

export function emitPayoutCompleted(
  io: Server,
  userId: string,
  data: { payoutId: string; amount: number; groupName: string }
): void {
  io.to(`user:${userId}`).emit('payout:completed', data)
}
