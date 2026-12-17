/**
 * Project endpoints.
 *
 * A project holds the source, the canvas, and the widget settings. Projects
 * belong to an account and can optionally be published to a share link.
 */

import { randomUUID } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

import type { ElementNode, SourceConfig, WidgetSettings } from '@scriptetl/shared'
import { DEFAULT_WIDGET_SETTINGS } from '@scriptetl/shared'

import { getDb } from '../db/index.js'
import { requireUser } from '../lib/auth.js'

interface ProjectRow {
  id: string
  owner_id: string
  name: string
  source_json: string | null
  sources_json: string | null
  elements_json: string
  settings_json: string
  is_public: number
  share_token: string | null
  created_at: string
  updated_at: string
}

export interface ProjectPayload {
  id: string
  name: string
  sources: SourceConfig[]
  elements: ElementNode[]
  settings: WidgetSettings
  isPublic: boolean
  shareToken: string | null
  createdAt: string
  updatedAt: string
}

const projectSchema = z.object({
  name: z.string().min(1, 'Give the project a name').max(120),
  sources: z.array(z.unknown()).default([]),
  elements: z.array(z.unknown()).default([]),
  settings: z.unknown().optional(),
})

export async function registerProjectRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/projects', async (request, reply) => {
    const user = await requireUser(request, reply)
    if (!user) return

    const rows = getDb()
      .prepare<[string], ProjectRow>(
        'SELECT * FROM projects WHERE owner_id = ? ORDER BY updated_at DESC',
      )
      .all(user.id)

    reply.send({ projects: rows.map(toPayload) })
  })

  app.post('/api/projects', async (request, reply) => {
    const user = await requireUser(request, reply)
    if (!user) return

    const parsed = projectSchema.safeParse(request.body)
    if (!parsed.success) {
      reply.code(400).send({ error: 'invalid_request', message: parsed.error.issues[0]?.message })
      return
    }

    const db = getDb()
    const id = randomUUID()
    const now = new Date().toISOString()

    db.prepare(
      `INSERT INTO projects (id, owner_id, name, sources_json, elements_json, settings_json, is_public, share_token, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)`,
    ).run(
      id,
      user.id,
      parsed.data.name,
      JSON.stringify(parsed.data.sources),
      JSON.stringify(parsed.data.elements),
      JSON.stringify(parsed.data.settings ?? DEFAULT_WIDGET_SETTINGS),
      now,
      now,
    )

    const row = db.prepare<[string], ProjectRow>('SELECT * FROM projects WHERE id = ?').get(id)
    reply.code(201).send({ project: row ? toPayload(row) : null })
  })

  app.get('/api/projects/:id', async (request, reply) => {
    const user = await requireUser(request, reply)
    if (!user) return

    const { id } = request.params as { id: string }
    const row = getDb().prepare<[string], ProjectRow>('SELECT * FROM projects WHERE id = ?').get(id)

    if (!row) {
      reply.code(404).send({ error: 'not_found', message: 'No such project' })
      return
    }
    if (row.owner_id !== user.id) {
      reply.code(403).send({ error: 'forbidden', message: 'That project belongs to someone else' })
      return
    }

    reply.send({ project: toPayload(row) })
  })

  app.put('/api/projects/:id', async (request, reply) => {
    const user = await requireUser(request, reply)
    if (!user) return

    const { id } = request.params as { id: string }
    const db = getDb()

    const row = db.prepare<[string], ProjectRow>('SELECT * FROM projects WHERE id = ?').get(id)
    if (!row) {
      reply.code(404).send({ error: 'not_found', message: 'No such project' })
      return
    }
    if (row.owner_id !== user.id) {
      reply.code(403).send({ error: 'forbidden', message: 'That project belongs to someone else' })
      return
    }

    const parsed = projectSchema.partial().safeParse(request.body)
    if (!parsed.success) {
      reply.code(400).send({ error: 'invalid_request', message: parsed.error.issues[0]?.message })
      return
    }

    const nextName = parsed.data.name ?? row.name
    const nextSources =
      parsed.data.sources === undefined ? row.sources_json : JSON.stringify(parsed.data.sources)
    const nextElements =
      parsed.data.elements === undefined ? row.elements_json : JSON.stringify(parsed.data.elements)
    const nextSettings =
      parsed.data.settings === undefined
        ? row.settings_json
        : JSON.stringify({ ...DEFAULT_WIDGET_SETTINGS, ...(parsed.data.settings as object) })

    db.prepare(
      `UPDATE projects SET name = ?, sources_json = ?, elements_json = ?, settings_json = ?, updated_at = ?
       WHERE id = ?`,
    ).run(nextName, nextSources, nextElements, nextSettings, new Date().toISOString(), id)

    const updated = db.prepare<[string], ProjectRow>('SELECT * FROM projects WHERE id = ?').get(id)
    reply.send({ project: updated ? toPayload(updated) : null })
  })

  app.delete('/api/projects/:id', async (request, reply) => {
    const user = await requireUser(request, reply)
    if (!user) return

    const { id } = request.params as { id: string }
    const db = getDb()

    const row = db.prepare<[string], ProjectRow>('SELECT * FROM projects WHERE id = ?').get(id)
    if (!row) {
      reply.code(404).send({ error: 'not_found', message: 'No such project' })
      return
    }
    if (row.owner_id !== user.id) {
      reply.code(403).send({ error: 'forbidden', message: 'That project belongs to someone else' })
      return
    }

    db.prepare('DELETE FROM projects WHERE id = ?').run(id)
    reply.code(204).send()
  })

  /** Public endpoint — a shared project can be read without an account. */
  app.get('/api/projects/shared/:token', async (request, reply) => {
    const { token } = request.params as { token: string }

    const row = getDb()
      .prepare<[string], ProjectRow>(
        'SELECT * FROM projects WHERE share_token = ? AND is_public = 1',
      )
      .get(token)

    if (!row) {
      reply.code(404).send({ error: 'not_found', message: 'This share link is no longer valid' })
      return
    }

    reply.send({ project: toPayload(row) })
  })

  app.post('/api/projects/:id/share', async (request, reply) => {
    const user = await requireUser(request, reply)
    if (!user) return

    const { id } = request.params as { id: string }
    const db = getDb()

    const row = db.prepare<[string], ProjectRow>('SELECT * FROM projects WHERE id = ?').get(id)
    if (!row) {
      reply.code(404).send({ error: 'not_found', message: 'No such project' })
      return
    }
    if (row.owner_id !== user.id) {
      reply.code(403).send({ error: 'forbidden', message: 'That project belongs to someone else' })
      return
    }

    const body = (request.body ?? {}) as { public?: boolean }
    const isPublic = body.public ?? !row.is_public
    const shareToken = isPublic ? (row.share_token ?? randomUUID()) : row.share_token

    db.prepare(
      'UPDATE projects SET is_public = ?, share_token = ?, updated_at = ? WHERE id = ?',
    ).run(isPublic ? 1 : 0, shareToken, new Date().toISOString(), id)

    const updated = db.prepare<[string], ProjectRow>('SELECT * FROM projects WHERE id = ?').get(id)
    reply.send({ project: updated ? toPayload(updated) : null })
  })
}

function toPayload(row: ProjectRow): ProjectPayload {
  return {
    id: row.id,
    name: row.name,
    sources: row.sources_json ? (JSON.parse(row.sources_json) as SourceConfig[]) : [],
    elements: row.elements_json ? (JSON.parse(row.elements_json) as ElementNode[]) : [],
    settings: row.settings_json
      ? (JSON.parse(row.settings_json) as WidgetSettings)
      : DEFAULT_WIDGET_SETTINGS,
    isPublic: row.is_public === 1,
    shareToken: row.share_token,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}
