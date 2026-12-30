const cors = require('cors')
const cookieParser = require('cookie-parser')
const express = require('express')
const authRouter = require('./routes/auth.routes')
const projectRouter = require('./routes/project.routes')
const healthRouter = require('./routes/health.routes')

const app = express()

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  credentials: true,
}))
app.use(express.json({ limit: '10kb' }))
app.use(cookieParser())
app.use('/api/health', healthRouter)
app.use('/api/auth', authRouter)
app.use('/api/projects', projectRouter)

app.use((error, request, response, next) => {
  const status = error.statusCode || 500
  if (status >= 500) console.error(error)
  response.status(status).json({
    error: status === 500 ? 'An unexpected server error occurred.' : error.message,
  })
})

module.exports = app