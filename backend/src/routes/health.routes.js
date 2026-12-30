const express = require('express')
const pool = require('../config/database')

const router = express.Router()

router.get('/', async (request, response) => {
  try {
    await pool.query('SELECT 1')
    response.json({
      status: 'ok',
      service: 'group-project-tracker-api',
      database: 'connected',
      timestamp: new Date().toISOString(),
    })
  } catch {
    response.status(503).json({
      status: 'degraded',
      service: 'group-project-tracker-api',
      database: 'unavailable',
    })
  }
})

module.exports = router