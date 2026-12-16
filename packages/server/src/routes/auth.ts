/**
 * Account endpoints — register, sign in, and read the current session.
 */

import { randomUUID } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import { getDb } from '../db/index.js'
import { hashPassword, requireUser, verifyPassword } from '../lib/auth.js'

const credentialsSchema = z.object({
  email: z.string().email('Enter a valid email address').max(254),
  password: z.string().min(8, 'Use at least 8 characters').max(200),
})

export async function registerAuthRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/auth/register', async (request, reply) => {
    const parsed = credentialsSchema.safeParse(request.body)
    if (!parsed.success) {
      reply.code(400).send({
        error: 'invalid_request',
        message: parsed.error.issues[0]?.message ?? 'Invalid details',
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      })
      return
    }

    const email = parsed.data.email.trim().toLowerCase()
    const db = getDb()

    const existing = db
      .prepare<[string], { id: string }>('SELECT id FROM users WHERE email = ?')
      .get(email)
    if (existing) {
      reply.code(409).send({ error: 'email_taken', message: 'That email is already registered' })
      return
    }

    const user = { id: randomUUID(), email, passwordHash: await hashPassword(parsed.data.password) }
    db.prepare('INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)').run(
      user.id,
      user.email,
      user.passwordHash,
      new Date().toISOString(),
    )

    const token = app.jwt.sign({ sub: user.id, email: user.email })
    reply.code(201).send({ token, user: { id: user.id, email: user.email } })
  })

  app.post('/api/auth/login', async (request, reply) => {
    const parsed = credentialsSchema.safeParse(request.body)
    if (!parsed.success) {
      reply.code(400).send({ error: 'invalid_request', message: 'Enter your email and password' })
      return
    }

    const email = parsed.data.email.trim().toLowerCase()
    const db = getDb()

    const row = db
      .prepare<[string], { id: string; email: string; password_hash: string }>(
        'SELECT id, email, password_hash FROM users WHERE email = ?',
      )
      .get(email)

    // The same message is returned whether the account exists or not, so the
    // endpoint cannot be used to discover registered addresses.
    if (!row) {
      reply.code(401).send({ error: 'invalid_credentials', message: 'Incorrect email or password' })
      return
    }

    const ok = await verifyPassword(row.password_hash, parsed.data.password)
    if (!ok) {
      reply.code(401).send({ error: 'invalid_credentials', message: 'Incorrect email or password' })
      return
    }

    const token = app.jwt.sign({ sub: row.id, email: row.email })
    reply.send({ token, user: { id: row.id, email: row.email } })
  })

  app.get('/api/auth/me', async (request, reply) => {
    const user = await requireUser(request, reply)
    if (!user) return
    reply.send({ user })
  })
}
