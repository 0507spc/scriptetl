import { describe, expect, it } from 'vitest'

import {
  buildValues,
  type ElementNode,
  type SourceConfig,
  type WidgetSettings,
} from '@scriptetl/shared'

import { generateScript } from '../src/codegen/index.js'
import { runSource } from '../src/run.js'
import { runScript, textOf } from './scriptable-mock.js'

const SETTINGS: WidgetSettings = {
  size: 'medium',
  theme: 'auto',
  margin: 16,
  previewWithSampleData: true,
}

function source(overrides: Partial<SourceConfig> = {}): SourceConfig {
  return {
    id: 'src',
    kind: 'rest',
    name: 'Test',
    key: 'test',
    http: { url: 'https://example.com/data.json', method: 'GET', headers: [] },
    transforms: [],
    cacheTtlSeconds: 300,
    noCache: false,
    ...overrides,
  }
}

/**
 * A text element bound to a field.
 *
 * The path is namespaced by the source's key, because the record holds each
 * source under its own key.
 */
function boundText(id: string, path: string): ElementNode {
  const namespaced = path.includes('.') ? `test.${path}` : `test.${path}`
  return {
    id,
    type: 'text',
    content: { kind: 'field', path: namespaced },
    style: { font: 'body', weight: 'regular', italic: false, color: 'primary', alignment: 'left' },
  }
}

describe('the generated script runs', () => {
  it('works without any transforms', async () => {
    const code = generateScript({
      projectName: 'Plain',
      sources: [source()],
      elements: [boundText('a', 'full_name')],
      settings: SETTINGS,
    })

    const result = await runScript(code, { json: { full_name: 'Ada Lovelace' } })

    expect(result.widget).not.toBeNull()
    expect(result.completed).toBe(true)
    expect(textOf(result.widget)).toEqual(['Ada Lovelace'])
  })

  it('does not reference a transform helper that was not emitted', () => {
    const code = generateScript({
      projectName: 'Plain',
      sources: [source()],
      elements: [],
      settings: SETTINGS,
    })

    expect(code).not.toContain('applyTransforms')
    expect(code).not.toContain('TRANSFORMS')
  })

  it('applies transforms when there are some', async () => {
    const code = generateScript({
      projectName: 'Transformed',
      sources: [
        source({
          transforms: [
            { id: 't1', path: 'name', transform: { kind: 'case', mode: 'upper' } },
            {
              id: 't2',
              path: 'score',
              transform: { kind: 'number', decimals: 1, thousands: true, suffix: ' pts' },
            },
          ],
        }),
      ],
      elements: [boundText('a', 'name'), boundText('b', 'score')],
      settings: SETTINGS,
    })

    expect(code).toContain('applyTransforms')

    const result = await runScript(code, { json: { name: 'ada', score: 1234.5 } })
    expect(textOf(result.widget)).toEqual(['ADA', '1,234.5 pts'])
  })

  it('reads fields from a list response', async () => {
    // A list payload is merged into one record, and the script reads the
    // fields of that record rather than indexing into the list.
    const code = generateScript({
      projectName: 'Drivers',
      sources: [source()],
      elements: [boundText('a', 'full_name'), boundText('b', 'session_key')],
      settings: SETTINGS,
    })

    const result = await runScript(code, {
      json: [
        { full_name: 'Charles Leclerc', session_key: '9158' },
        { full_name: 'Max Verstappen', session_key: '9157' },
      ],
    })

    expect(textOf(result.widget)).toEqual(['Charles Leclerc', '9158'])
  })

  it('shows the fallback when a field is missing', async () => {
    const code = generateScript({
      projectName: 'Missing',
      sources: [source()],
      elements: [boundText('a', 'not_here')],
      settings: SETTINGS,
    })

    const result = await runScript(code, { json: { full_name: 'Ada' } })
    expect(textOf(result.widget)).toEqual(['—'])
  })

  it('renders a nested stack', async () => {
    const code = generateScript({
      projectName: 'Nested',
      sources: [source()],
      elements: [
        {
          id: 'row',
          type: 'container',
          axis: 'horizontal',
          spacing: 4,
          alignment: 'center',
          children: [boundText('a', 'left'), boundText('b', 'right')],
        },
      ],
      settings: SETTINGS,
    })

    const result = await runScript(code, { json: { left: 'A', right: 'B' } })
    expect(textOf(result.widget)).toEqual(['A', 'B'])
  })

  it('sends the request the source describes', async () => {
    const code = generateScript({
      projectName: 'Request',
      sources: [
        source({
          http: {
            url: 'https://example.com/drivers?session_key=9158',
            method: 'GET',
            headers: [{ id: 'h1', name: 'Accept', value: 'application/json', enabled: true }],
          },
        }),
      ],
      elements: [],
      settings: SETTINGS,
    })

    const result = await runScript(code, { json: {} })
    expect(result.requests).toHaveLength(1)
    expect(result.requests[0]?.url).toBe('https://example.com/drivers?session_key=9158')
    expect(result.requests[0]?.headers).toEqual({ Accept: 'application/json' })
  })

  it('runs a source that reads a local file', async () => {
    const code = generateScript({
      projectName: 'Local',
      sources: [
        source({
          kind: 'file',
          fileName: 'data.json',
          mimeType: 'application/json',
          http: undefined,
        }),
      ],
      elements: [boundText('a', 'name')],
      settings: SETTINGS,
    })

    // The mock has no iCloud file, so the script throws — which is exactly
    // what should happen on a device that does not have the file.
    await expect(runScript(code, { json: {} })).rejects.toThrow(/Could not find/)
  })
})

describe('the preview and the widget agree', () => {
  it('reads the same value the editor previews', async () => {
    const payload = [
      { full_name: 'Charles Leclerc', session_key: '9158' },
      { full_name: 'Max Verstappen', session_key: '9157' },
    ]

    const configured = source()
    const elements = [boundText('a', 'full_name')]

    // What the editor shows.
    const result = await runSource(configured, {
      fetchImpl: (async () =>
        new Response(JSON.stringify(payload), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })) as typeof fetch,
    })
    const preview = buildValues(result.transformed)

    // What the widget shows.
    const code = generateScript({
      projectName: 'Drivers',
      sources: [configured],
      elements,
      settings: SETTINGS,
    })
    const run = await runScript(code, { json: payload })

    expect(preview.full_name).toBe('Charles Leclerc')
    expect(textOf(run.widget)).toEqual([preview.full_name])
  })
})

describe('an image bound to a field', () => {
  const drivers = {
    full_name: 'Lando NORRIS',
    headshot_url: 'https://api.openf1.org/static/img/drivers/lando-norris.png',
  }

  function imageElement(): ElementNode {
    return {
      id: 'img',
      type: 'image',
      urlFromField: 'test.headshot_url',
      style: { width: 64, height: 64, cornerRadius: 32, fit: 'fit', opacity: 1 },
    }
  }

  it('loads the image from the value the field holds', async () => {
    const code = generateScript({
      projectName: 'Driver',
      sources: [source()],
      elements: [imageElement()],
      settings: SETTINGS,
    })

    expect(code).toContain('display(pick(record, "test.headshot_url"), "")')

    const result = await runScript(code, { json: drivers })

    // The image was fetched from the URL in the record.
    expect(result.requests.map((request) => request.url)).toContain(
      'https://api.openf1.org/static/img/drivers/lando-norris.png',
    )
  })

  it('skips the image when the field is empty', async () => {
    const code = generateScript({
      projectName: 'Driver',
      sources: [source()],
      elements: [imageElement()],
      settings: SETTINGS,
    })

    const result = await runScript(code, { json: { full_name: 'Lando NORRIS' } })

    // No image request was made, and the widget still renders.
    expect(result.requests).toHaveLength(1)
    expect(result.completed).toBe(true)
  })

  it('applies the image modifiers', async () => {
    const code = generateScript({
      projectName: 'Driver',
      sources: [source()],
      elements: [imageElement()],
      settings: SETTINGS,
    })

    const result = await runScript(code, { json: drivers })
    const widget = result.widget as unknown as { children: Array<Record<string, unknown>> }
    const image = widget.children[0]

    expect(image?.imageSize).toEqual({ width: 64, height: 64 })
    expect(image?.cornerRadius).toBe(32)
    expect(image?.mode).toBe('fit')
  })
})

describe('caching images', () => {
  const drivers = {
    full_name: 'Lando NORRIS',
    headshot_url:
      'https://www.formula1.com/content/dam/fom-website/drivers/L/LANNOR01_Lando_Norris/lannor01.png',
  }

  function imageElement(cache?: boolean): ElementNode {
    return {
      id: 'img',
      type: 'image',
      urlFromField: 'test.headshot_url',
      cache,
      style: { width: 64, height: 64, cornerRadius: 32, fit: 'fit', opacity: 1 },
    }
  }

  function scriptFor(name: string, cache?: boolean): string {
    return generateScript({
      projectName: name,
      sources: [source()],
      elements: [imageElement(cache)],
      settings: SETTINGS,
    })
  }

  it('keeps a copy of the image on the device', async () => {
    const result = await runScript(scriptFor('Driver widget'), { json: drivers })

    expect([...result.files.keys()]).toEqual(['/cache/Driver-widget__test-headshot_url.png'])
  })

  it('records the URL the image came from', async () => {
    const result = await runScript(scriptFor('Driver widget'), { json: drivers })

    const attributes = result.attributes.get('/cache/Driver-widget__test-headshot_url.png')
    expect(attributes?.get('scriptetl.source')).toBe(drivers.headshot_url)
  })

  it('uses the cached copy instead of fetching again', async () => {
    const files = new Map<string, unknown>()
    const attributes = new Map<string, Map<string, string>>()

    const first = await runScript(scriptFor('Driver widget'), { json: drivers, files, attributes })
    expect(first.requests).toHaveLength(2) // the data request and the image

    const second = await runScript(scriptFor('Driver widget'), { json: drivers, files, attributes })
    // Only the data request this time — the image came from the cache.
    expect(second.requests).toHaveLength(1)
  })

  it('lets another script reuse the same cached image', async () => {
    const files = new Map<string, unknown>()
    const attributes = new Map<string, Map<string, string>>()

    const first = await runScript(scriptFor('Driver widget'), { json: drivers, files, attributes })
    expect(first.files.size).toBe(1)

    // A different script, with a different cache file name.
    const second = await runScript(scriptFor('Another widget'), {
      json: drivers,
      files,
      attributes,
    })

    // It found the image the first script cached, so it did not fetch it.
    const imageRequests = second.requests.filter((request) => request.url.includes('formula1.com'))
    expect(imageRequests).toHaveLength(0)
  })

  it('does not cache when caching is turned off', async () => {
    const files = new Map<string, unknown>()
    const attributes = new Map<string, Map<string, string>>()

    const result = await runScript(scriptFor('Driver widget', false), {
      json: drivers,
      files,
      attributes,
    })

    expect(result.files.size).toBe(0)

    const second = await runScript(scriptFor('Driver widget', false), {
      json: drivers,
      files,
      attributes,
    })
    expect(second.requests.filter((request) => request.url.includes('formula1.com'))).toHaveLength(
      1,
    )
  })

  it('fetches again when the field holds a different image', async () => {
    const files = new Map<string, unknown>()
    const attributes = new Map<string, Map<string, string>>()

    const first = await runScript(scriptFor('Driver widget'), { json: drivers, files, attributes })

    const other = { ...drivers, headshot_url: 'https://example.com/other.png' }
    const second = await runScript(scriptFor('Driver widget'), {
      json: other,
      files,
      attributes,
    })

    expect(first.files.size).toBe(1)
    expect(second.requests.filter((request) => request.url.includes('other.png'))).toHaveLength(1)
  })
})

describe('the emitted script stays inside the Scriptable runtime', () => {
  const code = generateScript({
    projectName: 'X',
    sources: [
      source({
        transforms: [
          { id: 't', path: 'a', transform: { kind: 'number', decimals: 2, thousands: true } },
        ],
      }),
    ],
    elements: [
      {
        id: 'i',
        type: 'image',
        urlFromField: 'u',
        style: { cornerRadius: 8, fit: 'fit', opacity: 1 },
      },
    ],
    settings: SETTINGS,
  })

  it('escapes the regular expressions correctly', () => {
    // A single backslash in a template literal is eaten, which would turn
    // "\." into "." and match any character.
    expect(code).toContain('withoutQuery.match(/\\.([a-zA-Z0-9]{2,5})$/)')
    expect(code).toContain('parts[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",")')
  })

  it('does not rely on globals Scriptable may not have', () => {
    // Scriptable runs on JavaScriptCore, which has no WHATWG URL and no
    // guaranteed Intl. The script must not reach for either.
    expect(code).not.toContain('new URL(')
    expect(code).not.toContain('toLocaleString(')
    expect(code).not.toContain('Intl.')
  })

  it('formats numbers the same way the editor does', async () => {
    const numbers = [1234.5, 0.5, 1000000, -1234.5, 0]
    for (const value of numbers) {
      const expected = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        useGrouping: true,
      }).format(value)

      const formatted = await runScript(
        generateScript({
          projectName: 'X',
          sources: [
            source({
              transforms: [
                {
                  id: 't',
                  path: 'n',
                  transform: { kind: 'number', decimals: 2, thousands: true },
                },
              ],
            }),
          ],
          elements: [boundText('a', 'n')],
          settings: SETTINGS,
        }),
        { json: { n: value } },
      )

      expect(textOf(formatted.widget)).toEqual([expected])
    }
  })
})
