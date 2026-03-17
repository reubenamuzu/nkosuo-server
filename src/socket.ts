import { Server } from 'socket.io'
import { initSocket } from './socket/index'

export function createSocketServer(httpServer: import('http').Server): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: [
        process.env.WEB_URL || 'http://localhost:3000',
        process.env.CLIENT_URL || 'http://localhost:3001',
        process.env.MOBILE_URL || 'exp://localhost:19000',
      ],
      credentials: true,
    },
  })

  initSocket(io)
  return io
}
