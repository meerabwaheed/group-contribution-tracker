require('dotenv').config()

const app = require('./app')
const { migrate } = require('./db/migrate')
const { checkAllProjects } = require('./services/inactivity')

const port = Number(process.env.PORT) || 3000
const DAY = 24 * 60 * 60 * 1000

function runInactivityCheck() {
  checkAllProjects().catch((error) => console.error('Inactivity check failed:', error.message))
}

async function start() {
  try {
    await migrate()
    runInactivityCheck()
  } catch (error) {
    console.error('Database is not ready:', error.message)
  }
  setInterval(runInactivityCheck, DAY)

  app.listen(port, () => {
    console.log(`Group Project Tracker API listening on port ${port}`)
  })
}

start()
