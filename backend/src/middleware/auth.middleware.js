const jwt = require('jsonwebtoken')
const pool = require('../config/database')

function getJwtSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret || secret.length < 32) {
    const error = new Error('JWT_SECRET must be configured with at least 32 characters.')
    error.statusCode = 503
    throw error
  }
  return secret
}

async function requireAuth(request, response, next) {
  try {
    const authorization = request.get('authorization')
    const token = request.cookies?.gpct_session || authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
    if (!token) return response.status(401).json({ error: 'Authentication is required.' })

    const payload = jwt.verify(token, getJwtSecret())
    const [users] = await pool.execute(
      'SELECT id, full_name, email, role FROM users WHERE id = ? AND is_active = TRUE LIMIT 1',
      [payload.sub],
    )
    if (!users.length) return response.status(401).json({ error: 'Your account is unavailable.' })

    request.user = users[0]
    next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return response.status(401).json({ error: 'Your session is invalid or expired.' })
    }
    next(error)
  }
}

function requireRole(...roles) {
  return (request, response, next) => {
    if (!request.user || !roles.includes(request.user.role)) {
      return response.status(403).json({ error: 'You do not have permission to perform this action.' })
    }
    next()
  }
}

module.exports = { getJwtSecret, requireAuth, requireRole }