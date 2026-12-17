/**
 * Running several sources at once.
 *
 * A project can read from more than one place — the drivers, the standings,
 * the track details — and each one keeps its fields apart. The combined
 * record is keyed by the source's namespace, so a field path reads as
 * `drivers.full_name`.
 */

import type { FieldNode, SourceConfig, SourceResult, SourceResultMeta } from '@scriptetl/shared'

import { buildFieldTree, countRecords, toPrimaryRecord } from './fields.js'
import { applyTransforms } from './transform.js'
import { parseSource, type RunSourceOptions } from './run.js'

export interface SourceRun {
  /** The namespace the source's fields live under. */
  key: string
  name: string
  ok: boolean
  error?: string
  result?: SourceResult
}

export interface BundleResult {
  /** What each source returned. */
  sources: SourceRun[]
  /** The combined record: `{ key: record }`. */
  transformed: Record<string, unknown>
  /** The fields of every source, one branch per source. */
  fields: FieldNode[]
  /** The total number of records across the sources. */
  recordCount: number
  meta: SourceResultMeta
}

export interface RunSourcesOptions extends RunSourceOptions {
  /** Pick a fetch implementation per source, e.g. with its own cache TTL. */
  fetchForSource?: (source: SourceConfig) => typeof fetch | undefined
}

/** Run every source and combine the results. */
export async function runSources(
  sources: SourceConfig[],
  options: RunSourcesOptions = {},
): Promise<BundleResult> {
  const startedAt = Date.now()
  const warnings: string[] = []
  const runs: SourceRun[] = []
  const transformed: Record<string, unknown> = {}
  const fields: FieldNode[] = []

  for (const source of sources) {
    try {
      const sourceOptions: RunSourcesOptions = {
        ...options,
        fetchImpl: options.fetchForSource?.(source) ?? options.fetchImpl,
      }
      const result = await runOne(source, sourceOptions, warnings)
      runs.push({ key: source.key, name: source.name, ok: true, result })
      transformed[source.key] = result.transformed
      fields.push(namespaceBranch(source, result.fields))
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      warnings.push(`${source.name}: ${message}`)
      runs.push({ key: source.key, name: source.name, ok: false, error: message })
    }
  }

  const recordCount = runs.reduce((total, run) => total + (run.result?.recordCount ?? 0), 0)

  return {
    sources: runs,
    transformed,
    fields,
    recordCount,
    meta: {
      fetchedAt: new Date().toISOString(),
      warnings,
      durationMs: Date.now() - startedAt,
    },
  }
}

/** Run a single source, applying its transforms to its primary record. */
async function runOne(
  source: SourceConfig,
  options: RunSourcesOptions,
  warnings: string[],
): Promise<SourceResult> {
  const startedAt = Date.now()
  // The parser appends to this list, so the warnings for this source can be
  // told apart from the others.
  const own: string[] = []
  const parsed = await parseSource(source, options, own)
  warnings.push(...own.map((warning) => `${source.name}: ${warning}`))

  const record = toPrimaryRecord(parsed.data)
  const { data: transformed, missing } = applyTransforms(record, source.transforms)

  if (missing.length > 0) {
    const warning = `no value found for ${missing.length} transform target(s)`
    own.push(warning)
    warnings.push(`${source.name}: ${warning}`)
  }

  // The records a chart plots carry the same transforms.
  const records = toRecords(parsed.data).map(
    (item) => applyTransforms(item, source.transforms).data,
  )

  return {
    raw: parsed.data,
    records,
    transformed,
    fields: buildFieldTree(transformed),
    recordCount: countRecords(parsed.data),
    meta: {
      fetchedAt: new Date().toISOString(),
      warnings: own,
      durationMs: Date.now() - startedAt,
      ...(parsed.url ? { url: parsed.url } : {}),
      ...(parsed.status ? { status: parsed.status } : {}),
      ...(parsed.contentType ? { contentType: parsed.contentType } : {}),
      ...(parsed.fromCache !== undefined ? { fromCache: parsed.fromCache } : {}),
    },
  }
}

function toRecords(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload
  if (payload && typeof payload === 'object') return [payload]
  return [{ value: payload }]
}

/**
 * Put a source's fields under its namespace.
 *
 * The paths are rewritten so they read as `drivers.full_name`, and the branch
 * itself carries the source's name.
 */
export function namespaceBranch(source: SourceConfig, fields: FieldNode[]): FieldNode {
  return {
    path: source.key,
    label: source.name,
    kind: 'object',
    type: 'object',
    sample: `Object(${fields.length})`,
    children: fields.map((field) => renameField(field, source.key)),
  }
}

function renameField(field: FieldNode, key: string): FieldNode {
  return {
    ...field,
    path: `${key}.${field.path}`,
    ...(field.children ? { children: field.children.map((child) => renameField(child, key)) } : {}),
  }
}
