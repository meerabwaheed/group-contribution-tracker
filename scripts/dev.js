const { spawn } = require('node:child_process')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const processes = [
  {
    name: 'frontend',
    cwd: path.join(root, 'frontend'),
    command: process.execPath,
    args: ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5173'],
  },
  {
    name: 'backend',
    cwd: path.join(root, 'backend'),
    command: process.execPath,
    args: ['node_modules/nodemon/bin/nodemon.js', 'src/server.js'],
  },
]

let shuttingDown = false
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm'

for (const processConfig of processes) {
  const child = spawn(npmCommand, ['run', 'dev'], {
    cwd: processConfig.cwd,
    env: process.env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })

  processConfig.process = child

  child.on('exit', (code, signal) => {
    if (shuttingDown) return

    if (signal) {
      console.error(`${processConfig.name} stopped by ${signal}.`)
    } else {
      console.error(`${processConfig.name} stopped with exit code ${code}.`)
    }

    shutdown()
  })
}

function shutdown() {
  if (shuttingDown) return
  shuttingDown = true

  for (const processConfig of processes) {
    if (processConfig.process && !processConfig.process.killed) {
      processConfig.process.kill()
    }
  }
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
