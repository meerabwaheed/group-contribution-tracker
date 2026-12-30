require('dotenv').config()

const fs = require('node:fs/promises')
const path = require('node:path')
const pool = require('../config/database')

async function migrate() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB
  `)

  const directory = path.join(__dirname, 'migrations')
  const files = (await fs.readdir(directory)).filter((file) => file.endsWith('.sql')).sort()

  for (const file of files) {
    const [existing] = await pool.execute(
      'SELECT 1 FROM schema_migrations WHERE version = ?',
      [file],
    )
    if (existing.length) continue

    const sql = await fs.readFile(path.join(directory, file), 'utf8')
    for (const statement of sql.split(';').map((value) => value.trim()).filter(Boolean)) {
      await pool.query(statement)
    }
    await pool.execute('INSERT INTO schema_migrations (version) VALUES (?)', [file])
    console.log(`Applied migration ${file}`)
  }
}

// Runs directly with `npm run db:migrate`; the server also calls migrate() when it starts.
if (require.main === module) {
  migrate()
    .catch((error) => {
      console.error('Database migration failed:', error.message)
      process.exitCode = 1
    })
    .finally(() => pool.end())
}

module.exports = { migrate }
