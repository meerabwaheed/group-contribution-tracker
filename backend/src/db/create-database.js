require('dotenv').config()

const mysql = require('mysql2/promise')

async function createDatabase() {
  const database = process.env.DB_NAME || 'group_project_tracker'
  const escapedDatabase = database.replaceAll('`', '``')
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    allowPublicKeyRetrieval: true,
  })

  try {
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${escapedDatabase}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`)
    console.log(`Database ${database} is ready.`)
  } finally {
    await connection.end()
  }
}

createDatabase().catch((error) => {
  console.error('Database creation failed:', error.message)
  process.exitCode = 1
})