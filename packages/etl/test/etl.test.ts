import { describe, expect, it } from 'vitest'

import type { SourceConfig } from '@scriptetl/shared'

import { buildFieldTree, countRecords, findField, looksLikeImage } from '../src/fields.js'
import { runSource } from '../src/run.js'
import { parseCsvPayload } from '../src/parse/csv.js'
import { parseHtmlPayload } from '../src/parse/html.js'
import { parseJsonPayload } from '../src/parse/json.js'
import { parseTextPayload } from '../src/parse/text.js'
import { getAtPath, getAtPathScoped, hasPath, setAtPath } from '../src/paths.js'
import { applyTransforms, formatDate, renderTemplate } from '../src/transform.js'
import type { TransformRule } from '@scriptetl/shared'

describe('paths', () => {
  const data = { user: { name: 'Ada', tags: ['x', 'y'] }, count: 3 }

  it('reads nested values', () => {
    expect(getAtPath(data, 'user.name')).toBe('Ada')
    expect(getAtPath(data, 'user.tags.1')).toBe('y')
    expect(getAtPath(data, 'missing.path')).toBeUndefined()
    expect(getAtPathScoped(data, 'user.name')).toBe('Ada')
    expect(getAtPathScoped(data, 'source.user.name', 'source')).toBe('Ada')
    expect(getAtPathScoped(data, 'legacy.user.name', 'source')).toBe('Ada')
  })

  it('reports path existence', () => {
    expect(hasPath(data, 'user.tags.0')).toBe(true)
    expect(hasPath(data, 'user.tags.9')).toBe(false)
  })

  it('writes without mutating the original', () => {
    const next = setAtPath(data, 'user.name', 'Grace')
    expect(getAtPath(next, 'user.name')).toBe('Grace')
    expect(getAtPath(data, 'user.name')).toBe('Ada')
  })
})

describe('json parser', () => {
  it('parses valid JSON', () => {
    expect(parseJsonPayload('{"a":1}').data).toEqual({ a: 1 })
  })

  it('reports invalid JSON clearly', () => {
    expect(() => parseJsonPayload('{oops')).toThrow(/not valid JSON/)
  })

  it('unwraps a single data envelope', () => {
    expect(parseJsonPayload('{"data":{"name":"Ada"}}').data).toEqual({ name: 'Ada' })
  })

  it('keeps envelopes that carry sibling keys', () => {
    const payload = { data: { name: 'Ada' }, meta: { page: 1 } }
    expect(parseJsonPayload(JSON.stringify(payload)).data).toEqual(payload)
  })
})

describe('csv parser', () => {
  it('parses rows with a header', () => {
    const result = parseCsvPayload('name,age\nAda,36\nGrace,45')
    expect(result.data).toEqual([
      { name: 'Ada', age: 36 },
      { name: 'Grace', age: 45 },
    ])
  })

  it('handles quoted fields and embedded commas', () => {
    const result = parseCsvPayload('name,note\n"Ada","likes, commas"')
    expect(result.data).toEqual([{ name: 'Ada', note: 'likes, commas' }])
  })

  it('keeps leading zeros as strings', () => {
    const result = parseCsvPayload('zip,count\n01234,2')
    expect(result.data).toEqual([{ zip: '01234', count: 2 }])
  })

  it('names columns when there is no header', () => {
    const result = parseCsvPayload('Ada,36', { delimiter: ',', hasHeader: false, skipRows: 0 })
    expect(result.data).toEqual([{ column_1: 'Ada', column_2: 36 }])
  })

  it('skips preamble rows', () => {
    const result = parseCsvPayload('junk\nname\nAda', {
      delimiter: ',',
      hasHeader: true,
      skipRows: 1,
    })
    expect(result.data).toEqual([{ name: 'Ada' }])
  })
})

describe('html parser', () => {
  const html = `
    <html><body>
      <h1 class="title">Weather</h1>
      <ul id="days"><li>Mon</li><li>Tue</li></ul>
      <a href="/details">More</a>
    </body></html>`

  it('extracts text by selector', async () => {
    const result = await parseHtmlPayload(html, [
      { id: '1', field: 'title', selector: '.title', multiple: false },
    ])
    expect(result.data).toEqual({ title: 'Weather' })
  })

  it('extracts attributes', async () => {
    const result = await parseHtmlPayload(html, [
      { id: '1', field: 'link', selector: 'a', attribute: 'href', multiple: false },
    ])
    expect(result.data).toEqual({ link: '/details' })
  })

  it('extracts multiple matches as an array', async () => {
    const result = await parseHtmlPayload(html, [
      { id: '1', field: 'days', selector: '#days li', multiple: true },
    ])
    expect(result.data).toEqual({ days: ['Mon', 'Tue'] })
  })

  it('warns when a selector matches nothing', async () => {
    const result = await parseHtmlPayload(html, [
      { id: '1', field: 'nope', selector: '.missing', multiple: false },
    ])
    expect(result.warnings.join(' ')).toMatch(/No element matched/)
  })
})

describe('text parser', () => {
  it('extracts named capture groups', () => {
    const result = parseTextPayload('Temp: 21C in London', [
      { id: '1', field: 'temp', pattern: 'Temp:\\s*(\\d+)', group: 1 },
      { id: '2', field: 'city', pattern: 'in\\s+(\\w+)', group: 1 },
    ])
    expect(result.data).toEqual({ temp: '21', city: 'London' })
  })

  it('collects repeated matches into an array', () => {
    const result = parseTextPayload('a=1 a=2', [
      { id: '1', field: 'values', pattern: 'a=(\\d+)', group: 1 },
    ])
    expect(result.data).toEqual({ values: ['1', '2'] })
  })

  it('warns on invalid patterns', () => {
    const result = parseTextPayload('x', [{ id: '1', field: 'bad', pattern: '([', group: 1 }])
    expect(result.warnings.join(' ')).toMatch(/invalid/i)
  })
})

describe('field tree', () => {
  it('nests children under their parent', () => {
    const tree = buildFieldTree({ user: { name: 'Ada', age: 36 } })
    expect(tree.map((f) => f.path)).toEqual(['user'])
    expect(tree[0]?.children?.map((f) => f.path)).toEqual(['user.name', 'user.age'])
    expect(findField(tree, 'user.name')?.kind).toBe('string')
  })

  it('merges keys across array records', () => {
    const tree = buildFieldTree([{ a: 1 }, { b: 2 }])
    expect(tree.map((f) => f.path).sort()).toEqual(['a', 'b'])
    expect(countRecords([{ a: 1 }, { b: 2 }])).toBe(2)
  })

  it('marks image-like strings', () => {
    const tree = buildFieldTree({ avatar: 'https://cdn.example.com/a.png' })
    expect(findField(tree, 'avatar')?.imageLike).toBe(true)
  })

  it('does not treat numeric strings with leading zeros as numbers', () => {
    const tree = buildFieldTree({ zip: '01234' })
    expect(findField(tree, 'zip')?.kind).toBe('string')
  })
})

describe('transforms', () => {
  const rule = (path: string, transform: TransformRule['transform']): TransformRule => ({
    id: path,
    path,
    transform,
  })

  it('trims and changes case', () => {
    const { data } = applyTransforms({ name: '  ada  ' }, [
      rule('name', { kind: 'trim', mode: 'both' }),
      rule('name', { kind: 'case', mode: 'upper' }),
    ])
    expect(getAtPath(data, 'name')).toBe('ADA')
  })

  it('formats numbers with grouping and affixes', () => {
    const { data } = applyTransforms({ price: 1234.5 }, [
      rule('price', { kind: 'number', decimals: 2, thousands: true, prefix: '$' }),
    ])
    expect(getAtPath(data, 'price')).toBe('$1,234.50')
  })

  it('formats dates', () => {
    const { data } = applyTransforms({ when: '2024-03-05T08:30:00Z' }, [
      rule('when', { kind: 'date', format: 'YYYY-MM-DD' }),
    ])
    expect(getAtPath(data, 'when')).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('renders templates against sibling fields', () => {
    const root = { first: 'Ada', last: 'Lovelace' }
    expect(renderTemplate('Hi {{first}} {{last}}!', root)).toBe('Hi Ada Lovelace!')
  })

  it('leaves unknown placeholders in place', () => {
    expect(renderTemplate('Hi {{nope}}', { a: 1 })).toBe('Hi {{nope}}')
  })

  it('reports targets that were not found', () => {
    const result = applyTransforms({ a: 1 }, [rule('b', { kind: 'trim', mode: 'both' })])
    expect(result.missing).toEqual(['b'])
  })

  it('formats dates with a token pattern', () => {
    const date = new Date(2024, 0, 5, 14, 3, 9)
    expect(formatDate(date, 'YYYY-MM-DD HH:mm:ss')).toBe('2024-01-05 14:03:09')
    expect(formatDate(date, 'MMM D, YYYY')).toBe('Jan 5, 2024')
  })
})

describe('running a source', () => {
  const jsonSource: SourceConfig = {
    id: 'src',
    kind: 'rest',
    name: 'Drivers',
    key: 'drivers',
    http: { url: 'https://example.com/drivers', method: 'GET', headers: [] },
    transforms: [],
    cacheTtlSeconds: 300,
    noCache: false,
  }

  const drivers = [
    { full_name: 'Charles Leclerc', session_key: '9158' },
    { full_name: 'Max Verstappen', session_key: '9157' },
  ]

  const respondWith = (payload: unknown): typeof fetch =>
    (async () =>
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch

  it('merges a list into a single record', async () => {
    const result = await runSource(jsonSource, { fetchImpl: respondWith(drivers) })
    expect(result.transformed).toEqual({
      full_name: 'Charles Leclerc',
      session_key: '9158',
    })
    expect(result.fields.map((f) => f.path)).toEqual(['full_name', 'session_key'])
  })

  it('still reports how many records there were', async () => {
    const result = await runSource(jsonSource, { fetchImpl: respondWith(drivers) })
    expect(result.recordCount).toBe(2)
  })

  it('applies transforms to the record, not to the list', async () => {
    const result = await runSource(
      {
        ...jsonSource,
        transforms: [{ id: 't1', path: 'full_name', transform: { kind: 'case', mode: 'upper' } }],
      },
      { fetchImpl: respondWith(drivers) },
    )

    expect(result.transformed).toMatchObject({ full_name: 'CHARLES LECLERC' })
    expect(result.meta.warnings).toEqual([])
  })

  it('reports a transform target that is not in the record', async () => {
    const result = await runSource(
      {
        ...jsonSource,
        transforms: [{ id: 't1', path: 'not_here', transform: { kind: 'trim', mode: 'both' } }],
      },
      { fetchImpl: respondWith(drivers) },
    )

    expect(result.meta.warnings.join(' ')).toMatch(/No value found/)
  })
})

describe('recognising image fields', () => {
  it('spots an image extension', () => {
    expect(looksLikeImage('https://api.openf1.org/static/img/drivers/lando-norris.png')).toBe(true)
    expect(looksLikeImage('https://example.com/photo.jpg')).toBe(true)
    expect(looksLikeImage('https://example.com/photo.webp?v=2')).toBe(true)
  })

  it('spots an image path without an extension', () => {
    expect(looksLikeImage('https://example.com/media/portrait/9158')).toBe(true)
    expect(looksLikeImage('https://example.com/static/avatar/16')).toBe(true)
  })

  it('leaves ordinary values alone', () => {
    expect(looksLikeImage('https://example.com/drivers?session_key=9158')).toBe(false)
    expect(looksLikeImage('Lando NORRIS')).toBe(false)
    expect(looksLikeImage('')).toBe(false)
    expect(looksLikeImage(undefined)).toBe(false)
  })

  it('marks the field in the tree', async () => {
    const result = await runSource(
      {
        id: 'src',
        kind: 'rest',
        name: 'Drivers',
        key: 'drivers',
        http: { url: 'https://example.com/drivers', method: 'GET', headers: [] },
        transforms: [],
        cacheTtlSeconds: 300,
        noCache: false,
      },
      {
        fetchImpl: (async () =>
          new Response(
            JSON.stringify({
              full_name: 'Lando NORRIS',
              headshot_url: 'https://api.openf1.org/static/img/drivers/lando-norris.png',
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          )) as typeof fetch,
      },
    )

    const headshot = result.fields.find((field) => field.path === 'headshot_url')
    expect(headshot?.imageLike).toBe(true)
    expect(result.fields.find((field) => field.path === 'full_name')?.imageLike).toBeUndefined()
  })
})
