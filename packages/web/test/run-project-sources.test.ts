// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { BundleResult } from '@scriptetl/etl'
import type { SourceConfig } from '@scriptetl/shared'

import { runProjectSources } from '../src/features/editor/run-project-sources'

function source(key: string, overrides: Partial<SourceConfig> = {}): SourceConfig {
  return {
    id: `src_${key}`,
    key,
    kind: 'rest',
    name: key,
    http: { url: `https://example.com/${key}.json`, method: 'GET', headers: [] },
    transforms: [],
    cacheTtlSeconds: 300,
    noCache: false,
    ...overrides,
  }
}

function bundleFor(sourceConfig: SourceConfig, data: unknown): BundleResult {
  const fields =
    data && typeof data === 'object'
      ? Object.keys(data as Record<string, unknown>).map((key) => ({
          path: key,
          label: key,
          kind: 'string' as const,
          type: 'string',
          sample: String((data as Record<string, unknown>)[key]),
        }))
      : []
  return {
    sources: [
      {
        key: sourceConfig.key,
        name: sourceConfig.name,
        ok: true,
        result: {
          raw: data,
          records: [data],
          transformed: data,
          fields,
          recordCount: 1,
          meta: {
            url: sourceConfig.http?.url,
            status: 200,
            contentType: 'application/json',
            fetchedAt: new Date().toISOString(),
            warnings: [],
            durationMs: 4,
            fromCache: false,
          },
        },
      },
    ],
    transformed: { [sourceConfig.key]: data },
    fields: [],
    recordCount: 1,
    meta: { fetchedAt: new Date().toISOString(), warnings: [], durationMs: 4 },
  }
}

describe('running project sources', () => {
  beforeEach(() => {
    const storage = new Map<string, string>()
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
        clear: () => storage.clear(),
        key: (index: number) => Array.from(storage.keys())[index] ?? null,
        get length() {
          return storage.size
        },
      },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends remote sources through the server proxy and merges local files', async () => {
    const remote = source('remote')
    const local = source('local', {
      kind: 'file',
      fileName: 'local.json',
      http: { url: '', method: 'GET', headers: [] },
    })

    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      const url = typeof input === 'string' ? input : String(input)
      if (url === '/api/source/preview') {
        return new Response(JSON.stringify(bundleFor(remote, { remote_field: 'remote' })), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      throw new Error(`Unexpected fetch: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const outcome = await runProjectSources({
      sources: [local, remote],
      localBody: JSON.stringify({ local_field: 'local' }),
    })

    expect(outcome.error).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const call = fetchMock.mock.calls[0]
    expect(call?.[0]).toBe('/api/source/preview')
    const body = JSON.parse(String(call?.[1]?.body)) as { sources: SourceConfig[] }
    expect(body.sources.map((item) => item.key)).toEqual(['remote'])

    expect(outcome.result?.sources.map((run) => run.key)).toEqual(['local', 'remote'])
    expect(outcome.result?.transformed).toEqual({
      local: { local_field: 'local' },
      remote: { remote_field: 'remote' },
    })
    expect(outcome.result?.recordCount).toBe(2)
    expect(outcome.result?.fields.map((field) => field.path)).toEqual(['local', 'remote'])

    expect(outcome.entries).toHaveLength(2)
    expect(outcome.entries[0]?.kind).toBe('file')
    expect(outcome.entries[0]?.ok).toBe(true)
    expect(outcome.entries[1]?.kind).toBe('http')
    expect(outcome.entries[1]?.url).toBe('https://example.com/remote.json')
    expect(outcome.entries[1]?.status).toBe(200)
    expect(outcome.entries[1]?.responsePreview).toContain('remote_field')
  })

  it('records an entry for every remote source when the preview request fails', async () => {
    const remote = source('remote')
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ error: 'source_error', message: 'Could not reach' }), {
            status: 502,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    )

    const outcome = await runProjectSources({ sources: [remote] })

    expect(outcome.result).toBeNull()
    expect(outcome.error).toBe('Could not reach')
    expect(outcome.entries).toHaveLength(1)
    expect(outcome.entries[0]?.ok).toBe(false)
    expect(outcome.entries[0]?.error).toBe('Could not reach')
    expect(outcome.entries[0]?.url).toBe('https://example.com/remote.json')
  })
})
