/**
 * Shared source endpoints.
 *
 * A source can be published on its own so it can be reused across projects
 * and shared with other people through a link.
 */

import { randomUUID } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import type { SourceConfig } from '@scriptetl/shared'

import { getDb } from '../db/index.js'
import { requireUser } from '../lib/auth.js'

interface SourceRow {
  id: string
  owner_id: string
  name: string
  source_json: string
  is_public: number
  share_token: string | null
  created_at: string
  updated_at: string
}

export interface SourcePayload {
  id: string
  name: string
  source: SourceConfig
  isPublic: boolean
  shareToken: string | null
  createdAt: string
  updatedAt: string
}

const sourceSchema = z.object({
  name: z.string().min(1, 'Give the source a name').max(120),
  source: z.unknown(),
})

export async function registerSourceLibraryRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/sources', async (request, reply) => {
    const user = await requireUser(request, reply)
    if (!user) return

    const rows = getDb()
      .prepare<[string], SourceRow>(
        'SELECT * FROM sources WHERE owner_id = ? ORDER BY updated_at DESC',
      )
      .all(user.id)

    reply.send({ sources: rows.map(toPayload) })
  })

  app.post('/api/sources', async (request, reply) => {
    const user = await requireUser(request, reply)
    if (!user) return

    const parsed = sourceSchema.safeParse(request.body)
    if (!parsed.success) {
      reply.code(400).send({ error: 'invalid_request', message: parsed.error.issues[0]?.message })
      return
    }

    const db = getDb()
    const id = randomUUID()
    const now = new Date().toISOString()

    db.prepare(
      `INSERT INTO sources (id, owner_id, name, source_json, is_public, share_token, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, NULL, ?, ?)`,
    ).run(id, user.id, parsed.data.name, JSON.stringify(parsed.data.source), now, now)

    const row = db.prepare<[string], SourceRow>('SELECT * FROM sources WHERE id = ?').get(id)
    reply.code(201).send({ source: row ? toPayload(row) : null })
  })

  app.post('/api/sources/:id/share', async (request, reply) => {
    const user = await requireUser(request, reply)
    if (!user) return

    const { id } = request.params as { id: string }
    const db = getDb()

    const row = db.prepare<[string], SourceRow>('SELECT * FROM sources WHERE id = ?').get(id)
    if (!row) {
      reply.code(404).send({ error: 'not_found', message: 'No such source' })
      return
    }
    if (row.owner_id !== user.id) {
      reply.code(403).send({ error: 'forbidden', message: 'That source belongs to someone else' })
      return
    }

    const body = (request.body ?? {}) as { public?: boolean }
    const isPublic = body.public ?? !row.is_public
    const shareToken = isPublic ? (row.share_token ?? randomUUID()) : row.share_token

    db.prepare(
      'UPDATE sources SET is_public = ?, share_token = ?, updated_at = ? WHERE id = ?',
    ).run(isPublic ? 1 : 0, shareToken, new Date().toISOString(), id)

    const updated = db.prepare<[string], SourceRow>('SELECT * FROM sources WHERE id = ?').get(id)
    reply.send({ source: updated ? toPayload(updated) : null })
  })

  /** Public endpoint — a shared source can be read without an account. */
  app.get('/api/sources/shared/:token', async (request, reply) => {
    const { token } = request.params as { token: string }

    const row = getDb()
      .prepare<[string], SourceRow>('SELECT * FROM sources WHERE share_token = ? AND is_public = 1')
      .get(token)

    if (!row) {
      reply.code(404).send({ error: 'not_found', message: 'This share link is no longer valid' })
      return
    }

    reply.send({ source: toPayload(row) })
  })
}

function toPayload(row: SourceRow): SourcePayload {
  return {
    id: row.id,
    name: row.name,
    source: JSON.parse(row.source_json) as SourceConfig,
    isPublic: row.is_public === 1,
    shareToken: row.share_token,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}
