import { existsSync } from 'node:fs'
import cors from '@fastify/cors'
import jwt from '@fastify/jwt'
import fastifyStatic from '@fastify/static'
import Fastify, { type FastifyInstance } from 'fastify'

import { config } from './config.js'
import { getDb } from './db/index.js'
import { registerAuthRoutes } from './routes/auth.js'
import { registerProjectRoutes } from './routes/projects.js'
import { registerSourceLibraryRoutes } from './routes/sources.js'
import { registerSourceRoutes } from './routes/source.js'

export interface BuildAppOptions {
  logger?: boolean
  /** Serve the built SPA from disk. Disabled in tests. */
  serveStatic?: boolean
}

export async function buildApp(options: BuildAppOptions = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? false,
    bodyLimit: 10 * 1024 * 1024,
  })

  // The database is opened eagerly so that migrations run before any route
  // handler touches a table.
  getDb()

  await app.register(cors, {
    origin: config.allowAnyOrigin || config.webOrigins.includes('*') ? true : config.webOrigins,
    credentials: true,
  })

  await app.register(jwt, { secret: config.jwtSecret, sign: { expiresIn: config.jwtExpiresIn } })

  await registerAuthRoutes(app)
  await registerProjectRoutes(app)
  await registerSourceLibraryRoutes(app)
  await registerSourceRoutes(app)

  app.get('/api/health', async () => ({
    ok: true,
    service: 'scriptetl',
    time: new Date().toISOString(),
  }))

  // The built app is served whenever it is present. Tests opt out.
  const serveStatic = options.serveStatic ?? true
  if (serveStatic && existsSync(config.staticDir)) {
    await app.register(fastifyStatic, { root: config.staticDir })
    // SPA fallback — anything that is not an API route serves the app shell.
    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith('/api/')) {
        reply.code(404).send({ error: 'not_found', message: 'Unknown API route' })
        return
      }
      reply.sendFile('index.html')
    })
  }

  return app
}
