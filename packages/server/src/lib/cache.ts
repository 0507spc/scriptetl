/**
 * Response cache backed by SQLite.
 *
 * The proxy caches raw response bodies keyed by the request, so the same
 * source can be previewed repeatedly without hitting the origin again. The
 * parsed result is never cached — transforms may change between runs.
 */

import { createHash } from 'node:crypto'

import type { Db } from '../db/index.js'

export interface CachedResponse {
  status: number
  contentType?: string
  body: string
  fetchedAt: string
  expiresAt: string
}

export function cacheKey(input: {
  method: string
  url: string
  headers: Record<string, string>
  body?: string
}): string {
  const canonical = JSON.stringify({
    method: input.method.toUpperCase(),
    url: input.url,
    headers: Object.keys(input.headers)
      .sort()
      .map((key) => [key, input.headers[key]]),
    body: input.body ?? '',
  })
  return createHash('sha256').update(canonical).digest('hex')
}

export function readCache(db: Db, key: string): CachedResponse | null {
  const row = db
    .prepare<
      [string],
      {
        status: number
        content_type: string | null
        body: string
        fetched_at: string
        expires_at: string
      }
    >(
      'SELECT status, content_type, body, fetched_at, expires_at FROM fetch_cache WHERE cache_key = ?',
    )
    .get(key)

  if (!row) return null
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM fetch_cache WHERE cache_key = ?').run(key)
    return null
  }

  return {
    status: row.status,
    contentType: row.content_type ?? undefined,
    body: row.body,
    fetchedAt: row.fetched_at,
    expiresAt: row.expires_at,
  }
}

export function writeCache(
  db: Db,
  key: string,
  response: { status: number; contentType?: string; body: string },
  ttlSeconds: number,
): void {
  if (ttlSeconds <= 0) return

  const now = new Date()
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000)

  db.prepare(
    `INSERT INTO fetch_cache (cache_key, status, content_type, body, fetched_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(cache_key) DO UPDATE SET
       status = excluded.status,
       content_type = excluded.content_type,
       body = excluded.body,
       fetched_at = excluded.fetched_at,
       expires_at = excluded.expires_at`,
  ).run(
    key,
    response.status,
    response.contentType ?? null,
    response.body,
    now.toISOString(),
    expiresAt.toISOString(),
  )
}

export function clearCache(db: Db): number {
  const result = db.prepare('DELETE FROM fetch_cache').run()
  return result.changes
}
