import { describe, expect, it } from 'vitest'

import type { SourceConfig, WidgetSettings } from '@scriptetl/shared'

import { runSources } from '../src/bundle.js'
import { generateScript } from '../src/codegen/index.js'
import { runScript, textOf } from './scriptable-mock.js'

const SETTINGS: WidgetSettings = {
  size: 'medium',
  theme: 'auto',
  margin: 16,
  previewWithSampleData: true,
}

function source(key: string, name: string, overrides: Partial<SourceConfig> = {}): SourceConfig {
  return {
    id: `src_${key}`,
    key,
    kind: 'rest',
    name,
    http: { url: `https://example.com/${key}.json`, method: 'GET', headers: [] },
    transforms: [],
    cacheTtlSeconds: 300,
    noCache: false,
    ...overrides,
  }
}

/** A fetch that answers each URL with its own payload. */
function respondWith(payloads: Record<string, unknown>): typeof fetch {
  return (async (input: Parameters<typeof fetch>[0]) => {
    const url = String(input)
    const key = Object.keys(payloads).find((name) => url.includes(name)) ?? ''
    return new Response(JSON.stringify(payloads[key]), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }) as typeof fetch
}

describe('several sources at once', () => {
  const drivers = source('drivers', 'Drivers')
  const standings = source('standings', 'Standings')

  it('keeps each source’s fields apart', async () => {
    const result = await runSources([drivers, standings], {
      fetchImpl: respondWith({
        drivers: [{ full_name: 'Lando NORRIS' }],
        standings: [{ position: 1, points: 25 }],
      }),
    })

    expect(result.fields.map((field) => field.path)).toEqual(['drivers', 'standings'])
    expect(result.transformed).toEqual({
      drivers: { full_name: 'Lando NORRIS' },
      standings: { position: 1, points: 25 },
    })
  })

  it('namespaces the field paths', async () => {
    const result = await runSources([drivers, standings], {
      fetchImpl: respondWith({
        drivers: [{ full_name: 'Lando NORRIS' }],
        standings: [{ position: 1, points: 25 }],
      }),
    })

    const paths = result.fields.flatMap((branch) =>
      (branch.children ?? []).map((child) => child.path),
    )
    expect(paths).toEqual(
      expect.arrayContaining(['drivers.full_name', 'standings.position', 'standings.points']),
    )
  })

  it('keeps the records of each source', async () => {
    const result = await runSources([drivers, standings], {
      fetchImpl: respondWith({
        drivers: [{ full_name: 'A' }, { full_name: 'B' }],
        standings: [{ position: 1 }],
      }),
    })

    expect(result.sources[0]?.result?.records).toHaveLength(2)
    expect(result.sources[1]?.result?.records).toHaveLength(1)
    expect(result.recordCount).toBe(3)
  })

  it('carries on when one source fails', async () => {
    const result = await runSources([drivers, standings], {
      fetchImpl: (async (input: Parameters<typeof fetch>[0]) => {
        if (String(input).includes('drivers')) {
          return new Response('nope', { status: 500 })
        }
        return new Response(JSON.stringify([{ position: 1 }]), { status: 200 })
      }) as typeof fetch,
    })

    expect(result.sources[0]?.ok).toBe(false)
    expect(result.sources[1]?.ok).toBe(true)
    expect(result.meta.warnings.join(' ')).toMatch(/Drivers/)
  })

  it('generates a script that loads every source', async () => {
    const code = generateScript({
      projectName: 'F1',
      sources: [drivers, standings],
      elements: [
        {
          id: 'a',
          type: 'text',
          content: { kind: 'field', path: 'drivers.full_name' },
          style: {
            font: 'body',
            weight: 'regular',
            italic: false,
            color: 'primary',
            alignment: 'left',
          },
        },
        {
          id: 'b',
          type: 'text',
          content: { kind: 'field', path: 'standings.points' },
          style: {
            font: 'body',
            weight: 'regular',
            italic: false,
            color: 'primary',
            alignment: 'left',
          },
        },
      ],
      settings: SETTINGS,
    })

    expect(code).toContain('loadSource_drivers()')
    expect(code).toContain('loadSource_standings()')

    const result = await runScript(code, {
      json: [{ full_name: 'Lando NORRIS' }, { position: 1, points: 25 }],
    })

    // Both sources answered, so the fields are read from each of them.
    expect(textOf(result.widget)).toEqual(['Lando NORRIS', '25'])
  })

  it('applies each source’s own transforms', async () => {
    const withTransform = source('drivers', 'Drivers', {
      transforms: [{ id: 't1', path: 'full_name', transform: { kind: 'case', mode: 'upper' } }],
    })

    const code = generateScript({
      projectName: 'F1',
      sources: [withTransform],
      elements: [
        {
          id: 'a',
          type: 'text',
          content: { kind: 'field', path: 'drivers.full_name' },
          style: {
            font: 'body',
            weight: 'regular',
            italic: false,
            color: 'primary',
            alignment: 'left',
          },
        },
      ],
      settings: SETTINGS,
    })

    expect(code).toContain('"drivers": [')

    const result = await runScript(code, { json: [{ full_name: 'lando norris' }] })
    expect(textOf(result.widget)).toEqual(['LANDO NORRIS'])
  })
})
