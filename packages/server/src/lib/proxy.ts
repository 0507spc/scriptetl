/**
 * The fetch proxy.
 *
 * Remote sources are fetched by the server rather than the browser: it avoids
 * CORS, keeps API keys out of the client, and gives every project a shared
 * cache. Responses are cached by URL + headers for a configurable TTL.
 */

import { config } from '../config.js'
import type { Db } from '../db/index.js'
import { cacheKey, readCache, writeCache } from './cache.js'

export interface ProxyRequest {
  method: string
  url: string
  headers: Record<string, string>
  body?: string
  ttlSeconds: number
  /** Ignore any cached copy and refresh from the origin. */
  bypassCache?: boolean
}

export interface ProxyResponse {
  status: number
  contentType?: string
  body: string
  fromCache: boolean
  fetchedAt: string
}

export class ProxyError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ProxyError'
    this.status = status
  }
}

export async function proxyFetch(db: Db, request: ProxyRequest): Promise<ProxyResponse> {
  const key = cacheKey(request)

  if (!request.bypassCache) {
    const cached = readCache(db, key)
    if (cached) {
      return {
        status: cached.status,
        contentType: cached.contentType,
        body: cached.body,
        fromCache: true,
        fetchedAt: cached.fetchedAt,
      }
    }
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 30_000)

  try {
    const response = await fetch(request.url, {
      method: request.method,
      headers: request.headers,
      body: request.method === 'GET' ? undefined : request.body,
      signal: controller.signal,
      redirect: 'follow',
    })

    const body = await readBody(response)

    if (!response.ok) {
      const detail = body.trim().replace(/\s+/g, ' ').slice(0, 300)
      const status =
        `The source responded with ${response.status} ${response.statusText || ''}`.trim()
      throw new ProxyError(response.status, detail ? `${status}: ${detail}` : status)
    }

    const contentType = response.headers.get('content-type') ?? undefined
    const ttl = request.ttlSeconds > 0 ? request.ttlSeconds : config.defaultCacheTtl

    if (ttl > 0) {
      writeCache(db, key, { status: response.status, contentType, body }, ttl)
    }

    return {
      status: response.status,
      contentType,
      body,
      fromCache: false,
      fetchedAt: new Date().toISOString(),
    }
  } catch (error) {
    if (error instanceof ProxyError) throw error
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ProxyError(504, 'The source took too long to respond')
    }
    throw new ProxyError(502, `Could not reach the source: ${describeFetchError(error)}`)
  } finally {
    clearTimeout(timeout)
  }
}

/**
 * Undici wraps network failures in a generic `fetch failed` error and keeps the
 * useful part — DNS, TLS, connection refused — on `cause`.
 */
function describeFetchError(error: unknown): string {
  if (!(error instanceof Error)) return String(error)

  const cause = (error as Error & { cause?: unknown }).cause
  if (cause instanceof Error) {
    const code = (cause as Error & { code?: string }).code
    const detail = code ? `${code}: ${cause.message}` : cause.message
    return `${error.message} (${detail})`
  }
  if (cause && typeof cause === 'object') {
    const record = cause as { code?: unknown; message?: unknown }
    if (typeof record.code === 'string' && typeof record.message === 'string') {
      return `${error.message} (${record.code}: ${record.message})`
    }
  }
  return error.message
}

/** Read the body, refusing anything larger than the configured limit. */
async function readBody(response: Response): Promise<string> {
  const reader = response.body?.getReader()
  if (!reader) return response.text()

  const chunks: Uint8Array[] = []
  let total = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    if (!value) continue
    total += value.byteLength
    if (total > config.maxFetchBytes) {
      await reader.cancel()
      throw new ProxyError(413, 'The source response is too large to preview')
    }
    chunks.push(value)
  }

  const combined = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    combined.set(chunk, offset)
    offset += chunk.byteLength
  }

  return new TextDecoder('utf-8').decode(combined)
}
