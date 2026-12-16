import { buildApp } from './app.js'
import { config } from './config.js'
import { closeDb } from './db/index.js'
import { lanUrls } from './lib/lan.js'

async function main(): Promise<void> {
  const app = await buildApp({ logger: true })

  const shutdown = async (signal: string) => {
    app.log.info(`${signal} received, shutting down`)
    await app.close()
    closeDb()
    process.exit(0)
  }

  process.on('SIGINT', () => void shutdown('SIGINT'))
  process.on('SIGTERM', () => void shutdown('SIGTERM'))

  await app.listen({ port: config.port, host: config.host })
  app.log.info(`Scriptable ETL server listening on http://${config.host}:${config.port}`)

  // Print the addresses a phone or tablet on the same network can reach —
  // "localhost" on another device means that device, not this machine.
  for (const url of lanUrls(config.port)) {
    app.log.info(`  also reachable at ${url}`)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
