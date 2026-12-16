/**
 * Development runner.
 *
 * Starts the API and the web app together and prints the addresses a device
 * on the same network can open — "localhost" means something different on a
 * phone or tablet.
 */

import { spawn } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'

import { lanUrls } from '../packages/server/src/lib/lan.js'

const WEB_PORT = Number.parseInt(process.env.WEB_PORT ?? '5173', 10)
const API_PORT = Number.parseInt(process.env.PORT ?? '4000', 10)

const children: ChildProcess[] = []

function start(name: string, command: string, args: string[], colour: string): void {
  const child = spawn(command, args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, FORCE_COLOR: '1' },
  })

  const prefix = `\x1b[${colour}m${name.padEnd(6)}\x1b[0m │ `
  const pipe = (stream: NodeJS.ReadableStream, target: NodeJS.WritableStream) => {
    let buffer = ''
    stream.on('data', (chunk: Buffer) => {
      buffer += chunk.toString()
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) target.write(`${prefix}${line}\n`)
    })
  }

  pipe(child.stdout ?? process.stdout, process.stdout)
  pipe(child.stderr ?? process.stderr, process.stderr)

  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`${prefix}exited with code ${code}`)
    }
    shutdown()
  })

  children.push(child)
}

function shutdown(): void {
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM')
  }
}

process.on('SIGINT', () => {
  shutdown()
  process.exit(0)
})
process.on('SIGTERM', () => {
  shutdown()
  process.exit(0)
})

console.log('')
console.log('  \x1b[1mScriptable ETL\x1b[0m — development')
console.log('')
console.log(`  \x1b[36m➜\x1b[0m  Web:        http://localhost:${WEB_PORT}`)
console.log(`  \x1b[36m➜\x1b[0m  API:        http://localhost:${API_PORT}`)

for (const url of lanUrls(WEB_PORT)) {
  console.log(`  \x1b[36m➜\x1b[0m  Network:    ${url}`)
}

if (lanUrls(WEB_PORT).length === 0) {
  console.log('')
  console.log(
    '  \x1b[33m!\x1b[0m  No network interface found — the app is only reachable on this machine.',
  )
}

console.log('')
console.log('  \x1b[2mOpen the Network address on your iPhone or iPad.\x1b[0m')
console.log('')

start('api', 'npm', ['run', 'dev', '--workspace', '@scriptetl/server'], '35')
start('web', 'npm', ['run', 'dev', '--workspace', '@scriptetl/web'], '36')
