/**
 * The chart preview.
 */

// @vitest-environment jsdom

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import type { ChartElement } from '@scriptetl/shared'

import { ChartPreview } from '../src/features/charts/ChartPreview'

const RECORDS = [
  { name: 'Mon', score: 3 },
  { name: 'Tue', score: 7 },
  { name: 'Wed', score: 5 },
]

function chart(overrides: Partial<ChartElement> = {}): ChartElement {
  return {
    id: 'chart',
    type: 'chart',
    kind: 'bar',
    recordsSource: 'test',
    recordsField: '',
    labelField: 'name',
    valueField: 'score',
    dateField: '',
    maxValue: 100,
    aggregate: 'first',
    style: {
      width: 300,
      height: 150,
      palette: ['#EBEDF0', '#9BE9A8', '#40C463', '#30A14E', '#216E39'],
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

describe('the chart preview', () => {
  afterEach(() => {
    cleanup()
  })

  it('draws one bar per record', () => {
    const { container } = render(<ChartPreview element={chart()} records={RECORDS} />)

    const bars = container.querySelectorAll('svg > rect')
    // Three bars, plus the axis.
    expect(bars.length).toBe(4)
  })

  it('labels the bars', () => {
    const { container } = render(<ChartPreview element={chart()} records={RECORDS} />)

    const labels = [...container.querySelectorAll('text')].map((node) => node.textContent)
    expect(labels).toEqual(['Mon', 'Tue', 'Wed'])
  })

  it('plots a plain array of values', () => {
    const { container } = render(
      <ChartPreview element={chart({ labelField: '', valueField: '' })} records={[3, 7, 5]} />,
    )

    // Three bars plus the axis.
    expect(container.querySelectorAll('svg > rect')).toHaveLength(4)
  })

  it('reads fields saved with the source namespace', () => {
    const { container } = render(
      <ChartPreview
        element={chart({
          recordsSource: 'test',
          labelField: 'test.name',
          valueField: 'test.score',
        })}
        records={RECORDS}
      />,
    )

    const labels = [...container.querySelectorAll('text')].map((node) => node.textContent)
    expect(labels).toEqual(['Mon', 'Tue', 'Wed'])
  })

  it('reads fields saved with the source and records field prefixes', () => {
    const { container } = render(
      <ChartPreview
        element={chart({
          recordsSource: 'test',
          recordsField: 'items',
          labelField: 'test.items.name',
          valueField: 'test.items.score',
        })}
        records={RECORDS}
      />,
    )

    const labels = [...container.querySelectorAll('text')].map((node) => node.textContent)
    expect(labels).toEqual(['Mon', 'Tue', 'Wed'])
    // Three bars plus the axis.
    expect(container.querySelectorAll('svg > rect')).toHaveLength(4)
  })

  it('draws a line through the points', () => {
    const { container } = render(
      <ChartPreview element={chart({ kind: 'line' })} records={RECORDS} />,
    )

    expect(container.querySelectorAll('polyline')).toHaveLength(1)
    expect(container.querySelectorAll('circle')).toHaveLength(3)
  })

  it('draws one cell per day in a heatmap', () => {
    const { container } = render(
      <ChartPreview
        element={chart({ kind: 'heatmap', labelField: '', valueField: 'score', dateField: 'name' })}
        records={[
          { name: '2024-03-01', score: 1 },
          { name: '2024-03-02', score: 2 },
        ]}
      />,
    )

    const cells = container.querySelectorAll('svg > rect')
    expect(cells).toHaveLength(2)
  })

  it('shows nothing when there is no data', () => {
    const { container } = render(<ChartPreview element={chart()} records={[]} />)

    expect(container.querySelectorAll('svg > rect')).toHaveLength(1)
  })
})

describe('the gauge preview', () => {
  it('draws a track and a filled arc', () => {
    const { container } = render(
      <ChartPreview
        element={chart({ kind: 'gauge', labelField: '', valueField: 'score' })}
        records={[{ score: 65 }]}
      />,
    )

    const paths = container.querySelectorAll('path')
    expect(paths).toHaveLength(2)
  })

  it('shows the percentage', () => {
    const { container } = render(
      <ChartPreview
        element={chart({ kind: 'gauge', labelField: '', valueField: 'score' })}
        records={[{ score: 65 }]}
      />,
    )

    expect(container.querySelector('text')?.textContent).toBe('65%')
  })

  it('fills further as the value grows', () => {
    const small = render(
      <ChartPreview
        element={chart({ kind: 'gauge', labelField: '', valueField: 'score' })}
        records={[{ score: 25 }]}
      />,
    )
      .container.querySelectorAll('path')[1]
      ?.getAttribute('d')

    const large = render(
      <ChartPreview
        element={chart({ kind: 'gauge', labelField: '', valueField: 'score' })}
        records={[{ score: 90 }]}
      />,
    )
      .container.querySelectorAll('path')[1]
      ?.getAttribute('d')

    expect(small).not.toBe(large)
    expect((large ?? '').length).toBeGreaterThan((small ?? '').length)
  })
})
