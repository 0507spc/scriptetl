import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { buildApp } from '../src/app.js'
import { closeDb } from '../src/db/index.js'

let app: Awaited<ReturnType<typeof buildApp>>
let token = ''

const PROJECT = {
  name: 'Weather widget',
  key: 'weather_widget',
  source: {
    id: 'src_1',
    kind: 'rest',
    name: 'Weather',
    key: 'weather',
    http: { url: 'https://example.com/data', method: 'GET', headers: [] },
    transforms: [],
    cacheTtlSeconds: 300,
    noCache: false,
  },
  elements: [
    {
      id: 'el_1',
      type: 'text',
      content: { kind: 'field', path: 'temp' },
      style: {
        font: 'body',
        weight: 'regular',
        italic: false,
        color: 'primary',
        alignment: 'left',
      },
    },
  ],
  settings: { size: 'medium', theme: 'auto', margin: 16, previewWithSampleData: true },
}

beforeAll(async () => {
  app = await buildApp({ logger: false, serveStatic: false })
  await app.ready()

  const registered = await app.inject({
    method: 'POST',
    url: '/api/auth/register',
    payload: { email: 'projects@example.com', password: 'correct horse battery' },
  })
  token = registered.json().token
})

afterAll(async () => {
  await app?.close()
  closeDb()
})

function auth() {
  return { authorization: `Bearer ${token}` }
}

describe('projects', () => {
  it('creates a project', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/projects',
      headers: auth(),
      payload: PROJECT,
    })
    expect(response.statusCode).toBe(201)
    const project = response.json().project
    expect(project.name).toBe('Weather widget')
    expect(project.elements).toHaveLength(1)
    expect(project.settings.size).toBe('medium')
  })

  it('lists the projects of the account', async () => {
    await app.inject({ method: 'POST', url: '/api/projects', headers: auth(), payload: PROJECT })
    const response = await app.inject({ method: 'GET', url: '/api/projects', headers: auth() })
    expect(response.statusCode).toBe(200)
    expect(response.json().projects.length).toBeGreaterThan(0)
  })

  it('updates a project', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/projects',
      headers: auth(),
      payload: PROJECT,
    })
    const id = created.json().project.id

    const response = await app.inject({
      method: 'PUT',
      url: `/api/projects/${id}`,
      headers: auth(),
      payload: { name: 'Renamed' },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json().project.name).toBe('Renamed')
  })

  it('saves updated sources', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/projects',
      headers: auth(),
      payload: PROJECT,
    })
    const id = created.json().project.id
    const updatedSource = {
      ...PROJECT.source,
      name: 'Forecast',
      http: { ...PROJECT.source.http, url: 'https://example.com/forecast' },
    }

    const updated = await app.inject({
      method: 'PUT',
      url: `/api/projects/${id}`,
      headers: auth(),
      payload: { sources: [updatedSource] },
    })
    expect(updated.statusCode).toBe(200)
    expect(updated.json().project.sources[0].http.url).toBe('https://example.com/forecast')

    const fetched = await app.inject({ method: 'GET', url: `/api/projects/${id}`, headers: auth() })
    expect(fetched.json().project.sources[0].name).toBe('Forecast')
    expect(fetched.json().project.sources[0].http.url).toBe('https://example.com/forecast')
  })

  it('deletes a project', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/projects',
      headers: auth(),
      payload: PROJECT,
    })
    const id = created.json().project.id

    const deleted = await app.inject({
      method: 'DELETE',
      url: `/api/projects/${id}`,
      headers: auth(),
    })
    expect(deleted.statusCode).toBe(204)

    const fetched = await app.inject({ method: 'GET', url: `/api/projects/${id}`, headers: auth() })
    expect(fetched.statusCode).toBe(404)
  })

  it('publishes a project and exposes a share link', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/projects',
      headers: auth(),
      payload: PROJECT,
    })
    const id = created.json().project.id

    const shared = await app.inject({
      method: 'POST',
      url: `/api/projects/${id}/share`,
      headers: auth(),
      payload: { public: true },
    })
    expect(shared.statusCode).toBe(200)
    expect(shared.json().project.isPublic).toBe(true)
    expect(shared.json().project.shareToken).toBeTruthy()
  })

  it('keeps projects private to their owner', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/projects',
      headers: auth(),
      payload: PROJECT,
    })
    const id = created.json().project.id

    const other = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'other@example.com', password: 'correct horse battery' },
    })
    const otherToken = other.json().token

    const response = await app.inject({
      method: 'GET',
      url: `/api/projects/${id}`,
      headers: { authorization: `Bearer ${otherToken}` },
    })
    expect(response.statusCode).toBe(403)
  })

  it('requires an account', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/projects' })
    expect(response.statusCode).toBe(401)
  })
})

describe('shared sources', () => {
  it('publishes a source and reads it without an account', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/sources',
      headers: auth(),
      payload: { name: 'Weather API', source: PROJECT.source },
    })
    expect(created.statusCode).toBe(201)
    const id = created.json().source.id

    const shared = await app.inject({
      method: 'POST',
      url: `/api/sources/${id}/share`,
      headers: auth(),
      payload: { public: true },
    })
    const shareToken = shared.json().source.shareToken
    expect(shareToken).toBeTruthy()

    const response = await app.inject({ method: 'GET', url: `/api/sources/shared/${shareToken}` })
    expect(response.statusCode).toBe(200)
    expect(response.json().source.name).toBe('Weather API')
  })

  it('does not expose a private source', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/sources',
      headers: auth(),
      payload: { name: 'Private', source: PROJECT.source },
    })
    const id = created.json().source.id

    const shared = await app.inject({
      method: 'POST',
      url: `/api/sources/${id}/share`,
      headers: auth(),
      payload: { public: true },
    })
    const shareToken = shared.json().source.shareToken

    await app.inject({
      method: 'POST',
      url: `/api/sources/${id}/share`,
      headers: auth(),
      payload: { public: false },
    })

    const response = await app.inject({ method: 'GET', url: `/api/sources/shared/${shareToken}` })
    expect(response.statusCode).toBe(404)
  })
})
