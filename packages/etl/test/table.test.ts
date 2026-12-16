import { describe, expect, it } from 'vitest'

import type { ElementNode, SourceConfig, WidgetSettings } from '@scriptetl/shared'

import { buildTableGeometry } from '../src/charts/table.js'
import { generateScript } from '../src/codegen/index.js'
import { runScript } from './scriptable-mock.js'

const SETTINGS: WidgetSettings = {
  size: 'medium',
  theme: 'auto',
  margin: 16,
  previewWithSampleData: true,
}

function source(): SourceConfig {
  return {
    id: 'src_drivers',
    key: 'drivers',
    kind: 'rest',
    name: 'Drivers',
    http: { url: 'https://example.com/drivers.json', method: 'GET', headers: [] },
    transforms: [],
    cacheTtlSeconds: 300,
    noCache: false,
  }
}

type TableElement = Extract<ElementNode, { type: 'table' }>

function table(overrides: Partial<TableElement> = {}): TableElement {
  return {
    id: 'table',
    type: 'table',
    recordsSource: 'drivers',
    columns: ['full_name', 'position'],
    rowCount: 5,
    style: {
      width: 300,
      height: 120,
      fontSize: 11,
      rowHeight: 18,
      showHeader: true,
      alternateRows: true,
      showGrid: false,
    },
    ...overrides,
  }
}

const RECORDS = [
  { full_name: 'Lando NORRIS', position: 1 },
  { full_name: 'Max Verstappen', position: 2 },
  { full_name: 'Charles Leclerc', position: 3 },
]

describe('a table', () => {
  it('splits the width between the columns', () => {
    const geometry = buildTableGeometry(RECORDS, table())

    expect(geometry.columns.map((column) => column.field)).toEqual(['full_name', 'position'])
    expect(geometry.columns[0]?.x).toBe(0)
    expect(geometry.columns[1]?.x).toBe(150)
    expect(geometry.columns[0]?.width).toBe(150)
  })

  it('titles each column', () => {
    const geometry = buildTableGeometry(RECORDS, table())

    expect(geometry.columns.map((column) => column.label)).toEqual(['Full name', 'Position'])
  })

  it('shows the values of each record', () => {
    const geometry = buildTableGeometry(RECORDS, table())

    expect(geometry.rows).toHaveLength(3)
    expect(geometry.rows[0]?.cells.map((cell) => cell.text)).toEqual(['Lando NORRIS', '1'])
    expect(geometry.rows[2]?.cells[0]?.text).toBe('Charles Leclerc')
  })

  it('leaves a missing value empty', () => {
    const geometry = buildTableGeometry([{ full_name: 'Ada' }], table())

    expect(geometry.rows[0]?.cells.map((cell) => cell.text)).toEqual(['Ada', ''])
  })

  it('shows only as many rows as fit', () => {
    const element = table()
    const geometry = buildTableGeometry(RECORDS, {
      ...element,
      style: { ...element.style, height: 40, rowHeight: 18 },
    })

    // One row of heading and one row of data.
    expect(geometry.rows).toHaveLength(1)
  })

  it('matches the geometry the editor computes', async () => {
    const element = table()
    const geometry = buildTableGeometry(RECORDS, element as never)

    const code = generateScript({
      projectName: 'Standings',
      sources: [source()],
      elements: [element],
      settings: SETTINGS,
    })

    const result = await runScript(code, { json: RECORDS })
    const texts = result.contexts[0]?.shapes.filter((shape) => shape.kind === 'drawTextInRect')

    const expected = [
      ...(geometry.header?.cells ?? []).map((cell) => cell.text),
      ...geometry.rows.flatMap((row) => row.cells.map((cell) => cell.text)),
    ]
    expect(texts?.map((shape) => shape.text)).toEqual(expected)
  })

  it('draws a header and the rows', async () => {
    const code = generateScript({
      projectName: 'Standings',
      sources: [source()],
      elements: [table()],
      settings: SETTINGS,
    })

    const result = await runScript(code, { json: RECORDS })
    const texts = result.contexts[0]?.shapes.filter((shape) => shape.kind === 'drawTextInRect')

    expect(texts?.[0]?.text).toBe('Full name')
    expect(texts?.[2]?.text).toBe('Lando NORRIS')
  })
})
