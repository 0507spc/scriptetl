/**
 * Source preview endpoints.
 *
 * The editor posts a source configuration; the server fetches it through the
 * caching proxy, runs it through the ETL engine, and returns the field tree
 * plus a preview of the transformed data.
 */

import { runSources } from '@scriptetl/etl'
import type { SourceConfig } from '@scriptetl/shared'
import { validateSource } from '@scriptetl/shared'
import type { FastifyInstance } from 'fastify'

import { getDb } from '../db/index.js'
import { ProxyError, proxyFetch } from '../lib/proxy.js'

interface PreviewBody {
  sources: SourceConfig[]
}

export async function registerSourceRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/source/preview', async (request, reply) => {
    const body = request.body as PreviewBody
    const sources = body?.sources

    if (!Array.isArray(sources) || sources.length === 0) {
      reply.code(400).send({ error: 'invalid_request', message: 'At least one source is required' })
      return
    }

    // Every source has to be valid before anything is fetched.
    for (const source of sources) {
      const validation = validateSource(source)
      if (!validation.valid) {
        reply.code(400).send({
          error: 'invalid_source',
          message: `${source.name}: ${validation.issues[0]?.message ?? 'The source is not valid yet'}`,
          issues: validation.issues,
        })
        return
      }
    }

    const startedAt = Date.now()
    const db = getDb()

    try {
      const result = await runSources(sources, {
        fetchForSource: (source) => createProxyFetch(db, source),
      })

      request.log.info(
        {
          sources: sources.map((source) => source.key),
          durationMs: Date.now() - startedAt,
          records: result.recordCount,
          fields: result.fields.length,
        },
        'sources previewed',
      )

      reply.send(result)
    } catch (error) {
      if (error instanceof ProxyError) {
        reply.code(error.status >= 400 && error.status < 600 ? error.status : 502).send({
          error: 'source_error',
          message: error.message,
        })
        return
      }

      const message = error instanceof Error ? error.message : String(error)
      request.log.warn({ message }, 'source preview failed')
      reply.code(422).send({ error: 'parse_error', message })
    }
  })

  app.post('/api/source/validate', async (request) => {
    const body = request.body as { source: SourceConfig }
    return validateSource(body?.source)
  })
}

/**
 * Build a `fetch` implementation that routes through the caching proxy.
 * The TTL comes from the source configuration.
 */
function createProxyFetch(db: ReturnType<typeof getDb>, source: SourceConfig): typeof fetch {
  return (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    const url = typeof input === 'string' ? input : String(input)
    const headers: Record<string, string> = {}

    const rawHeaders = init?.headers
    if (rawHeaders) {
      if (rawHeaders instanceof Headers) {
        rawHeaders.forEach((value, key) => {
          headers[key] = value
        })
      } else if (Array.isArray(rawHeaders)) {
        for (const entry of rawHeaders) {
          const key = entry[0]
          const value = entry[1]
          if (key !== undefined && value !== undefined) headers[key] = value
        }
      } else {
        Object.assign(headers, rawHeaders as Record<string, string>)
      }
    }

    const response = await proxyFetch(db, {
      method: init?.method ?? 'GET',
      url,
      headers,
      body: typeof init?.body === 'string' ? init.body : undefined,
      ttlSeconds: source.noCache ? 0 : source.cacheTtlSeconds,
      bypassCache: source.noCache,
    })

    const responseHeaders = new Headers()
    if (response.contentType) responseHeaders.set('content-type', response.contentType)
    responseHeaders.set('x-scriptetl-cache', response.fromCache ? 'hit' : 'miss')

    return new Response(response.body, {
      status: response.status,
      headers: responseHeaders,
    })
  }) as typeof fetch
}
