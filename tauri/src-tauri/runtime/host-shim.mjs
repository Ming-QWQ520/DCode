// Bridges Node IPC used by the shared DCode Host entry to NDJSON stdio for the Rust shell.
//
// Usage: node host-shim.mjs <host-entry> <arg...>
// Child IPC messages are written to stdout as lines starting with "DCODEIPC ".
// Child stdout/stderr (logs) are written to stderr unchanged.
// Parent control messages are read from stdin as JSON lines and forwarded to the child IPC.
import { fork } from 'node:child_process'

const [entry, ...args] = process.argv.slice(2)
if (!entry) {
  process.stderr.write('host-shim: missing host entry path\n')
  process.exit(2)
}

const child = fork(entry, args, { stdio: ['ignore', 'pipe', 'pipe', 'ipc'], env: process.env })
child.stdout?.on('data', chunk => process.stderr.write(chunk))
child.stderr?.on('data', chunk => process.stderr.write(chunk))
child.on('message', message => {
  try {
    process.stdout.write('DCODEIPC ' + JSON.stringify(message) + '\n')
  } catch { /* The shell is gone; the child exit path ends this shim. */ }
})
child.on('exit', (code, signal) => {
  process.exitCode = code ?? (signal === null ? 0 : 1)
  process.exit()
})
child.on('error', error => {
  process.stderr.write(`host-shim: ${String(error)}\n`)
  process.exitCode = 1
  process.exit()
})

let buffer = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', chunk => {
  buffer += chunk
  for (;;) {
    const index = buffer.indexOf('\n')
    if (index < 0) break
    const line = buffer.slice(0, index).trim()
    buffer = buffer.slice(index + 1)
    if (line === '') continue
    try {
      child.send(JSON.parse(line))
    } catch (error) {
      process.stderr.write(`host-shim: invalid control message: ${String(error)}\n`)
    }
  }
})
process.stdin.on('end', () => {
  try { child.send({ type: 'shutdown' }) } catch { /* already gone */ }
  setTimeout(() => {
    try { child.kill('SIGTERM') } catch { /* already gone */ }
  }, 5000).unref()
})
