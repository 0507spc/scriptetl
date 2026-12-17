import { describe, expect, it } from 'vitest'

import type { BundleResult, SourceRun } from '@scriptetl/etl'
import type { ChartElement } from '@scriptetl/shared'

import { recordsForElement } from '../src/features/editor/records'

function run(key: string, raw: unknown, records: unknown[]): SourceRun {
  return {
    key,
    name: key,
    ok: true,
    result: {
      raw,
      records,
      transformed: raw,
      fields: [],
      recordCount: records.length,
      meta: { fetchedAt: new Date().toISOString(), warnings: [], durationMs: 1 },
    },
  }
}

function chart(overrides: Partial<ChartElement> = {}): ChartElement {
  return {
    id: 'chart',
    type: 'chart',
    kind: 'bar',
    recordsSource: '',
    recordsField: '',
    labelField: 'name',
    valueField: 'score',
    dateField: '',
    maxValue: 100,
    aggregate: 'first',
    style: {
      width: 300,
      height: 150,
      palette: [],
      showLabels: true,
      showAxis: true,
      lineWidth: 2,
      cornerRadius: 3,
      thickness: 12,
      showValue: true,
    },
    ...overrides,
  }
}

describe('choosing records for a chart', () => {
  const rows = [
    { name: 'Mon', score: 3 },
    { name: 'Tue', score: 7 },
  ]
  const result: BundleResult = {
    sources: [run('sales', { meta: {}, items: rows }, rows)],
    transformed: { sales: { meta: {}, items: rows } },
    fields: [],
    recordCount: 2,
    meta: { fetchedAt: new Date().toISOString(), warnings: [], durationMs: 1 },
  }

  it('uses the source records by default', () => {
    expect(recordsForElement(result, chart())).toEqual(rows)
  })

  it('reads a nested array, with a relative or namespaced path', () => {
    expect(
      recordsForElement(result, chart({ recordsSource: 'sales', recordsField: 'items' })),
    ).toEqual(rows)
    expect(
      recordsForElement(result, chart({ recordsSource: 'sales', recordsField: 'sales.items' })),
    ).toEqual(rows)
  })
})
