/**
 * The ETL runner.
 *
 * Reads a source, parses it, applies transforms, and produces the field tree
 * the editor renders. The same function serves remote sources (fetched by the
 * server proxy) and local files (read in the browser).
 */

import type { SourceConfig, SourceResult, SourceResultMeta } from '@scriptetl/shared'

import { buildFieldTree, countRecords, toPrimaryRecord, toRecords } from './fields.js'
import { parseCsvPayload } from './parse/csv.js'
import { parseHtmlPayload } from './parse/html.js'
import { parseJsonPayload } from './parse/json.js'
import { parseTextPayload } from './parse/text.js'
import { applyTransforms } from './transform.js'

export interface RunSourceOptions {
  /** Injection point for tests and for the server's instrumented fetch. */
  fetchImpl?: typeof fetch
  signal?: AbortSignal
  /** The raw text of a local file, already read by the caller. */
  body?: string
}

export interface FetchOutcome {
  body: string
  status: number
  contentType?: string
  url: string
  fromCache?: boolean
}

export async function runSource(
  source: SourceConfig,
  options: RunSourceOptions = {},
): Promise<SourceResult> {
  const startedAt = Date.now()
  const warnings: string[] = []
  let meta: SourceResultMeta = {
    fetchedAt: new Date().toISOString(),
    warnings,
    durationMs: 0,
  }

  const parsed = await parseSource(source, options, warnings)

  // Transforms address fields of the primary record, which is what the
  // generated script binds against. Applying them to the raw payload would
  // mean a list response was transformed as a list rather than as a record.
  const record = toPrimaryRecord(parsed.data)
  const { data: transformed, missing } = applyTransforms(record, source.transforms)

  if (missing.length > 0) {
    warnings.push(`No value found for ${missing.length} transform target(s)`)
  }

  // The list a chart plots has the same transforms applied, so the chart and
  // the text around it agree.
  const records = toRecords(parsed.data).map(
    (item) => applyTransforms(item, source.transforms).data,
  )

  const fields = buildFieldTree(transformed)

  meta = {
    ...meta,
    ...(parsed.url ? { url: parsed.url } : {}),
    ...(parsed.status ? { status: parsed.status } : {}),
    ...(parsed.contentType ? { contentType: parsed.contentType } : {}),
    ...(parsed.fromCache !== undefined ? { fromCache: parsed.fromCache } : {}),
    durationMs: Date.now() - startedAt,
  }

  return {
    raw: parsed.data,
    records,
    transformed,
    fields,
    // Counted from the raw payload, so a list of records still reports how
    // many there are after the records have been merged.
    recordCount: countRecords(parsed.data),
    meta,
  }
}

export interface ParseSourceOutput {
  data: unknown
  url?: string
  status?: number
  contentType?: string
  fromCache?: boolean
}

export async function parseSource(
  source: SourceConfig,
  options: RunSourceOptions,
  warnings: string[],
): Promise<ParseSourceOutput> {
  const needsBody = source.kind === 'file'
  const hasUrl = Boolean(source.http?.url && source.http.url.trim())

  if (!hasUrl && !needsBody && options.body === undefined) {
    throw new Error('This source has no URL to fetch from')
  }

  let body = options.body ?? ''
  let url: string | undefined
  let status: number | undefined
  let contentType: string | undefined
  let fromCache: boolean | undefined

  if (hasUrl) {
    const fetched = await fetchBody(source, options)
    body = fetched.body
    url = fetched.url
    status = fetched.status
    contentType = fetched.contentType
    fromCache = fetched.fromCache
  }

  switch (source.kind) {
    case 'rest': {
      const outcome = parseJsonPayload(body)
      warnings.push(...outcome.warnings)
      return { data: outcome.data, url, status, contentType, fromCache }
    }
    case 'html': {
      const outcome = await parseHtmlPayload(body, source.selectors ?? [])
      warnings.push(...outcome.warnings)
      return { data: outcome.data, url, status, contentType, fromCache }
    }
    case 'csv': {
      const outcome = parseCsvPayload(body, source.csv)
      warnings.push(...outcome.warnings)
      return { data: outcome.data, url, status, contentType, fromCache }
    }
    case 'text': {
      const outcome = parseTextPayload(body, source.patterns ?? [])
      warnings.push(...outcome.warnings)
      return { data: outcome.data, url, status, contentType, fromCache }
    }
    case 'file': {
      const kind = detectFileKind(source.fileName, source.mimeType)
      const outcome = await parseByKind(kind, body, source, warnings)
      return { data: outcome, url, status, contentType, fromCache }
    }
  }
}

async function parseByKind(
  kind: 'json' | 'csv' | 'text' | 'html',
  body: string,
  source: SourceConfig,
  warnings: string[],
): Promise<unknown> {
  if (kind === 'json') {
    const outcome = parseJsonPayload(body)
    warnings.push(...outcome.warnings)
    return outcome.data
  }
  if (kind === 'csv') {
    const outcome = parseCsvPayload(body, source.csv)
    warnings.push(...outcome.warnings)
    return outcome.data
  }
  if (kind === 'html') {
    const outcome = await parseHtmlPayload(body, source.selectors ?? [])
    warnings.push(...outcome.warnings)
    return outcome.data
  }
  const outcome = parseTextPayload(body, source.patterns ?? [])
  warnings.push(...outcome.warnings)
  return outcome.data
}

async function fetchBody(source: SourceConfig, options: RunSourceOptions): Promise<FetchOutcome> {
  const http = source.http
  if (!http?.url) throw new Error('This source has no URL to fetch from')

  const fetchImpl = options.fetchImpl ?? globalThis.fetch
  const headers: Record<string, string> = {}
  for (const header of http.headers) {
    if (header.enabled && header.name.trim()) headers[header.name.trim()] = header.value
  }

  const init: RequestInit = {
    method: http.method,
    headers,
    ...(options.signal ? { signal: options.signal } : {}),
  }
  if (http.body && http.method !== 'GET') {
    init.body = http.body
  }

  const response = await fetchImpl(http.url, init)

  if (!response.ok) {
    throw new Error(`Request failed with ${response.status} ${response.statusText || ''}`.trim())
  }

  const body = await response.text()
  const cacheHeader = response.headers.get('x-scriptetl-cache')
  return {
    body,
    status: response.status,
    contentType: response.headers.get('content-type') ?? undefined,
    url: response.url || http.url,
    ...(cacheHeader === 'hit' || cacheHeader === 'miss'
      ? { fromCache: cacheHeader === 'hit' }
      : {}),
  }
}

/** Work out how to parse a local file from its name and MIME type. */
export function detectFileKind(
  fileName: string | undefined,
  mimeType: string | undefined,
): 'json' | 'csv' | 'text' | 'html' {
  const name = (fileName ?? '').toLowerCase()
  const mime = (mimeType ?? '').toLowerCase()

  if (mime.includes('json')) return 'json'
  if (mime.includes('csv')) return 'csv'
  if (mime.includes('html')) return 'html'

  if (name.endsWith('.json')) return 'json'
  if (name.endsWith('.csv') || name.endsWith('.tsv')) return 'csv'
  if (name.endsWith('.html') || name.endsWith('.htm')) return 'html'

  return 'text'
}
