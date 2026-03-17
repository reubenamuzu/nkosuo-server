import 'dotenv/config'
import http from 'http'
import app from './app'
import { createSocketServer } from './socket'
import { connectDB } from './config/db'
import { configureCloudinary } from './config/cloudinary'
import { initCronJobs } from './services/cron.service'

const PORT = process.env.PORT || 5000

async function bootstrap(): Promise<void> {
  await connectDB()

  configureCloudinary()

  const httpServer = http.createServer(app)
  const io = createSocketServer(httpServer)

  // Make io accessible in controllers via req.app.get('io')
  app.set('io', io)

  initCronJobs(io)

  httpServer.listen(PORT, () => {
    console.log(`Nkosuo server running on port ${PORT}`)
  })
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err)
  process.exit(1)
})
