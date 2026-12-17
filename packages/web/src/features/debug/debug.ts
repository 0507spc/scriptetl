/**
 * Debug panel entries.
 *
 * Every time the sources run, each source produces one entry: the request
 * that was made, what came back, and anything that went wrong. The panel
 * keeps a short history so a failed request can still be inspected after
 * the source has been edited.
 */

import type { SourceRun } from '@scriptetl/etl'
import type { SourceConfig } from '@scriptetl/shared'
import { createId } from '@scriptetl/shared'

export interface DebugHeader {
  name: string
  value: string
}

export interface DebugEntry {
  id: string
  /** Groups the entries that came from the same run. */
  runId: string
  timestamp: number
  kind: 'http' | 'file' | 'error'
  sourceKey?: string
  sourceName: string
  method?: string
  url?: string
  headers: DebugHeader[]
  requestBody?: string
  status?: number
  contentType?: string
  durationMs?: number
  fromCache?: boolean
  ok: boolean
  error?: string
  warnings: string[]
  records?: number
  fieldCount?: number
  responsePreview?: string
}

export function createRunId(): string {
  return createId('run')
}

/** Turn a source and the result of running it into a debug entry. */
export function createDebugEntry(
  source: SourceConfig,
  run: SourceRun,
  runId: string,
  timestamp: number,
): DebugEntry {
  const url = source.http?.url?.trim() || undefined
  const headers = (source.http?.headers ?? [])
    .filter((header) => header.enabled && header.name.trim())
    .map((header) => ({ name: header.name.trim(), value: header.value }))
  const method = url ? (source.http?.method ?? 'GET') : undefined
  const requestBody = method && method !== 'GET' && source.http?.body ? source.http.body : undefined

  return {
    id: createId('dbg'),
    runId,
    timestamp,
    kind: url ? 'http' : 'file',
    sourceKey: source.key,
    sourceName: source.name,
    ...(method ? { method } : {}),
    ...(url ? { url } : {}),
    headers,
    ...(requestBody ? { requestBody } : {}),
    ...(run.result?.meta.status !== undefined ? { status: run.result.meta.status } : {}),
    ...(run.result?.meta.contentType ? { contentType: run.result.meta.contentType } : {}),
    ...(run.result?.meta.durationMs !== undefined
      ? { durationMs: run.result.meta.durationMs }
      : {}),
    ...(run.result?.meta.fromCache !== undefined ? { fromCache: run.result.meta.fromCache } : {}),
    ok: run.ok,
    ...(run.error ? { error: run.error } : {}),
    warnings: run.result?.meta.warnings ?? [],
    ...(run.result
      ? { records: run.result.recordCount, fieldCount: run.result.fields.length }
      : {}),
    ...(run.result ? { responsePreview: previewValue(run.result.raw) } : {}),
  }
}

/** An entry for a run that failed before any source could be inspected. */
export function createRunErrorEntry(runId: string, timestamp: number, error: string): DebugEntry {
  return {
    id: createId('dbg'),
    runId,
    timestamp,
    kind: 'error',
    sourceName: 'Run sources',
    headers: [],
    ok: false,
    error,
    warnings: [],
  }
}

/** A compact text preview of a response payload. */
export function previewValue(value: unknown, limit = 4000): string | undefined {
  if (value === undefined) return undefined

  let text: string
  if (typeof value === 'string') {
    text = value
  } else {
    try {
      text = JSON.stringify(value, null, 2) ?? String(value)
    } catch {
      text = String(value)
    }
  }

  if (text.length > limit) {
    return `${text.slice(0, limit)}\n… (${text.length - limit} more characters)`
  }
  return text
}

/** Hide the value of credentials while keeping the header visible. */
export function maskHeaderValue(name: string, value: string): string {
  if (!/authorization|cookie|token|secret|api[-_]?key|password/i.test(name)) return value
  const scheme = /^([A-Za-z]+)\s/.exec(value)?.[1]
  return `${scheme ? `${scheme} ` : ''}•••••••• (${value.length} chars)`
}

/** The id of the most recent run in the log. */
export function latestRunId(entries: DebugEntry[]): string | undefined {
  return entries[entries.length - 1]?.runId
}

/** Number of failures and warnings in the most recent run. */
export function countProblems(entries: DebugEntry[]): number {
  const runId = latestRunId(entries)
  if (!runId) return 0

  return entries
    .filter((entry) => entry.runId === runId)
    .reduce((total, entry) => total + (entry.ok ? 0 : 1) + entry.warnings.length, 0)
}
