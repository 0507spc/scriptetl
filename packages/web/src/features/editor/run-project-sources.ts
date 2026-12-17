/**
 * Running every source of a project.
 *
 * Remote sources go through the server's caching fetch proxy — that avoids
 * CORS and keeps API keys off the browser. Local files are parsed here, in
 * the page; their contents never leave the device. The two halves are merged
 * back into one result in the original source order.
 */

import { namespaceBranch, runSources } from '@scriptetl/etl'
import type { BundleResult, SourceRun } from '@scriptetl/etl'
import type { SourceConfig } from '@scriptetl/shared'

import { apiRequest } from '../../lib/api'
import { createDebugEntry, createRunErrorEntry, createRunId, type DebugEntry } from '../debug/debug'

export interface RunProjectSourcesOptions {
  sources: SourceConfig[]
  /** Raw contents of the local file picked in the browser, if any. */
  localBody?: string
  runId?: string
  timestamp?: number
}

export interface RunProjectSourcesResult {
  result: BundleResult | null
  entries: DebugEntry[]
  error: string | null
}

function hasUrl(source: SourceConfig): boolean {
  return Boolean(source.http?.url?.trim())
}

export async function runProjectSources(
  options: RunProjectSourcesOptions,
): Promise<RunProjectSourcesResult> {
  const runId = options.runId ?? createRunId()
  const timestamp = options.timestamp ?? Date.now()
  const startedAt = Date.now()
  const { sources } = options

  const remoteSources = sources.filter(hasUrl)
  const localSources = sources.filter((source) => !hasUrl(source))

  let remote: BundleResult | null = null
  let local: BundleResult | null = null

  try {
    ;[remote, local] = await Promise.all([
      remoteSources.length > 0
        ? apiRequest<BundleResult>('/api/source/preview', {
            method: 'POST',
            body: { sources: remoteSources },
          })
        : Promise.resolve(null),
      localSources.length > 0
        ? runSources(localSources, { body: options.localBody })
        : Promise.resolve(null),
    ])
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not run the sources'
    const entries =
      remoteSources.length > 0
        ? remoteSources.map((source) =>
            createDebugEntry(
              source,
              { key: source.key, name: source.name, ok: false, error: message },
              runId,
              timestamp,
            ),
          )
        : [createRunErrorEntry(runId, timestamp, message)]

    return { result: null, entries, error: message }
  }

  // Both halves keep the order of the subset they ran. Walk the original
  // sources and take the next run from the matching half.
  let remoteIndex = 0
  let localIndex = 0
  const ordered: Array<{ source: SourceConfig; run: SourceRun }> = []

  for (const source of sources) {
    const run = hasUrl(source) ? remote?.sources[remoteIndex++] : local?.sources[localIndex++]
    if (run) ordered.push({ source, run })
  }

  const warnings = ordered.flatMap(({ source, run }) => {
    if (!run.ok) return [`${source.name}: ${run.error ?? 'The source failed'}`]
    return (run.result?.meta.warnings ?? []).map((warning) => `${source.name}: ${warning}`)
  })

  const result: BundleResult = {
    sources: ordered.map((item) => item.run),
    transformed: {},
    fields: [],
    recordCount: 0,
    meta: {
      fetchedAt: new Date().toISOString(),
      warnings,
      durationMs: Date.now() - startedAt,
    },
  }

  const entries: DebugEntry[] = []
  for (const { source, run } of ordered) {
    entries.push(createDebugEntry(source, run, runId, timestamp))
    if (run.ok && run.result) {
      result.transformed[source.key] = run.result.transformed
      result.fields.push(namespaceBranch(source, run.result.fields))
      result.recordCount += run.result.recordCount
    }
  }

  return { result, entries, error: null }
}
