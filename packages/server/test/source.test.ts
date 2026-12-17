import { createServer, type Server } from 'node:http'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { buildApp } from '../src/app.js'
import { closeDb } from '../src/db/index.js'
import { flattenFields } from '@scriptetl/etl'
import type { SourceConfig } from '@scriptetl/shared'

let origin: Server
let originUrl: string
let app: Awaited<ReturnType<typeof buildApp>>

const hits: string[] = []

beforeAll(async () => {
  origin = createServer((req, res) => {
    hits.push(req.url ?? '')
    if (req.url === '/json') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(
        JSON.stringify({ user: { name: 'Ada', age: 36 }, items: [{ sku: 'A1' }, { sku: 'B2' }] }),
      )
      return
    }
    if (req.url === '/csv') {
      res.writeHead(200, { 'content-type': 'text/csv' })
      res.end('name,age\nAda,36\n')
      return
    }
    if (req.url === '/html') {
      res.writeHead(200, { 'content-type': 'text/html' })
      res.end('<h1 class="t">Weather</h1><p class="v">21C</p>')
      return
    }
    if (req.url === '/boom') {
      res.writeHead(503, { 'content-type': 'text/plain' })
      res.end('unavailable')
      return
    }
    res.writeHead(404).end('missing')
  })

  await new Promise<void>((resolve) => origin.listen(0, '127.0.0.1', resolve))
  const address = origin.address()
  if (typeof address === 'string' || address === null) throw new Error('no address')
  originUrl = `http://127.0.0.1:${address.port}`

  app = await buildApp({ logger: false, serveStatic: false })
  await app.ready()
})

afterAll(async () => {
  await app?.close()
  origin.close()
  closeDb()
})

beforeEach(() => {
  hits.length = 0
})

function source(overrides: Partial<SourceConfig>): SourceConfig {
  return {
    id: 'src_1',
    kind: 'rest',
    name: 'Test',
    key: 'test',
    http: { url: `${originUrl}/json`, method: 'GET', headers: [] },
    transforms: [],
    cacheTtlSeconds: 60,
    noCache: false,
    ...overrides,
  }
}

describe('POST /api/source/preview', () => {
  it('fetches a JSON source and returns the field tree', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/source/preview',
      payload: { sources: [source({})] },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json()
    expect(flattenFields(body.fields).map((f) => f.path)).toEqual(
      expect.arrayContaining([
        'test',
        'test.user',
        'test.user.name',
        'test.user.age',
        'test.items',
      ]),
    )
    expect(body.recordCount).toBe(1)
  })

  it('caches responses between previews', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/source/preview',
      payload: { sources: [source({})] },
    })
    const before = hits.length
    await app.inject({
      method: 'POST',
      url: '/api/source/preview',
      payload: { sources: [source({})] },
    })
    expect(hits.length).toBe(before)
  })

  it('bypasses the cache when noCache is set', async () => {
    const payload = { sources: [source({ noCache: true })] }
    await app.inject({ method: 'POST', url: '/api/source/preview', payload })
    const before = hits.length
    await app.inject({ method: 'POST', url: '/api/source/preview', payload })
    expect(hits.length).toBe(before + 1)
  })

  it('parses a CSV source', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/source/preview',
      payload: {
        sources: [
          source({
            kind: 'csv',
            http: { url: `${originUrl}/csv`, method: 'GET', headers: [] },
          }),
        ],
      },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json()
    expect(flattenFields(body.fields).map((f) => f.path)).toEqual(
      expect.arrayContaining(['test.name', 'test.age']),
    )
  })

  it('parses an HTML source with selectors', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/source/preview',
      payload: {
        sources: [
          source({
            kind: 'html',
            http: { url: `${originUrl}/html`, method: 'GET', headers: [] },
            selectors: [
              { id: 's1', field: 'title', selector: '.t', multiple: false },
              { id: 's2', field: 'value', selector: '.v', multiple: false },
            ],
          }),
        ],
      },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json()
    expect(body.transformed).toEqual({ test: { title: 'Weather', value: '21C' } })
  })

  it('applies transforms to the returned data', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/source/preview',
      payload: {
        sources: [
          source({
            transforms: [
              { id: 't1', path: 'user.name', transform: { kind: 'case', mode: 'upper' } },
              {
                id: 't2',
                path: 'user.age',
                transform: { kind: 'number', decimals: 0, thousands: false, suffix: ' yrs' },
              },
            ],
          }),
        ],
      },
    })

    const body = response.json()
    expect(body.transformed.test.user.name).toBe('ADA')
    expect(body.transformed.test.user.age).toBe('36 yrs')
  })

  it('reports a source that fails without losing the others', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/source/preview',
      payload: {
        sources: [
          source({ http: { url: `${originUrl}/boom`, method: 'GET', headers: [] } }),
          source({ http: { url: `${originUrl}/json`, method: 'GET', headers: [] } }),
        ],
      },
    })

    // One broken source does not fail the whole preview.
    expect(response.statusCode).toBe(200)

    const body = response.json()
    expect(body.sources[0].ok).toBe(false)
    expect(body.sources[0].error).toMatch(/503/)
    expect(body.sources[1].ok).toBe(true)
    expect(body.meta.warnings.join(' ')).toMatch(/503/)
  })

  it('rejects an invalid source before fetching', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/source/preview',
      payload: { sources: [source({ http: { url: 'not-a-url', method: 'GET', headers: [] } })] },
    })

    expect(response.statusCode).toBe(400)
    expect(response.json().error).toBe('invalid_source')
    expect(hits.length).toBe(0)
  })

  it('rejects an HTML source with no selectors', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/source/preview',
      payload: {
        sources: [
          source({
            kind: 'html',
            http: { url: `${originUrl}/html`, method: 'GET', headers: [] },
            selectors: [],
          }),
        ],
      },
    })

    expect(response.statusCode).toBe(400)
    expect(response.json().issues[0].path).toBe('selectors')
  })
})

describe('POST /api/source/preview cache settings', () => {
  it('uses each source’s own cache settings', async () => {
    const payload = {
      sources: [
        source({}),
        source({
          id: 'src_2',
          key: 'fresh',
          name: 'Fresh',
          noCache: true,
          http: { url: `${originUrl}/json`, method: 'GET', headers: [] },
        }),
      ],
    }

    await app.inject({ method: 'POST', url: '/api/source/preview', payload })
    expect(hits.length).toBe(2)

    await app.inject({ method: 'POST', url: '/api/source/preview', payload })
    expect(hits.length).toBe(3)
  })
})
