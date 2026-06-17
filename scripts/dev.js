const { spawn } = require('child_process')
const path = require('path')

function run(label, command, args, cwd) {
  const child = spawn(command, args, {
    cwd,
    stdio: 'pipe',
    shell: process.platform === 'win32',
    env: { ...process.env, FORCE_COLOR: '1' }
  })

  child.stdout.on('data', (data) => process.stdout.write(`[${label}] ${data}`))
  child.stderr.on('data', (data) => process.stderr.write(`[${label}] ${data}`))

  child.on('exit', (code) => {
    if (code !== 0) console.error(`[${label}] process exited with code ${code}`)
  })

  return child
}

const root = path.resolve(__dirname, '..')
const backend = run('backend', 'npm', ['--prefix', 'backend', 'run', 'dev'], root)

function stop() {
  backend.kill()
  process.exit()
}

process.on('SIGINT', stop)
process.on('SIGTERM', stop)
