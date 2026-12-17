import { describe, expect, it } from 'vitest'

import type { ChartAggregate, ElementNode, SourceConfig, WidgetSettings } from '@scriptetl/shared'

import { buildChartGeometry, type ChartConfig } from '../src/charts/model.js'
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
    id: 'src',
    kind: 'rest',
    name: 'Test',
    key: 'test',
    http: { url: 'https://example.com/data.json', method: 'GET', headers: [] },
    transforms: [],
    cacheTtlSeconds: 300,
    noCache: false,
  }
}

type ChartElement = Extract<ElementNode, { type: 'chart' }>

function chartElement(overrides: Partial<ChartElement> = {}): ChartElement {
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

function configFor(element: ChartElement): ChartConfig {
  return {
    kind: element.kind,
    labelField: element.labelField,
    valueField: element.valueField,
    dateField: element.dateField,
    maxValue: element.maxValue,
    aggregate: element.aggregate,
    recordPrefix: element.recordsSource,
    recordsField: element.recordsField,
    ...element.style,
  }
}

/** Run the generated script and return the rectangles it drew. */
async function draw(element: ChartElement, records: unknown[]) {
  const code = generateScript({
    projectName: 'Charts',
    sources: [source()],
    elements: [element],
    settings: SETTINGS,
  })

  const result = await runScript(code, { json: records })
  const context = result.contexts[0]
  expect(context, 'the script did not draw anything').toBeTruthy()

  return (context?.shapes ?? []).filter((shape) => shape.kind === 'fillRect')
}

describe('a bar chart', () => {
  const records = [
    { name: 'Mon', score: 3 },
    { name: 'Tue', score: 7 },
    { name: 'Wed', score: 5 },
  ]

  it('draws one bar per record', async () => {
    const shapes = await draw(chartElement(), records)
    // The bars, plus the axis rectangle is a stroke, so only fills are counted.
    expect(shapes).toHaveLength(3)
  })

  it('matches the geometry the editor computes', async () => {
    const element = chartElement()
    const geometry = buildChartGeometry(records, configFor(element))
    const shapes = await draw(element, records)

    const expected = geometry.bars?.map((bar) => ({
      x: bar.x,
      y: bar.y,
      width: bar.width,
      height: bar.height,
    }))

    expect(shapes.map((shape) => shape.rect)).toEqual(expected)
  })

  it('scales the bars against the largest value', async () => {
    const element = chartElement()
    const geometry = buildChartGeometry(records, configFor(element))

    expect(geometry.max).toBe(7)
    // The tallest bar fills the plot area.
    const tallest = geometry.bars?.reduce((a, b) => (a.height > b.height ? a : b))
    expect(tallest?.height).toBeCloseTo(geometry.plot.height, 5)
  })

  it('plots a plain array of values', async () => {
    const element = chartElement({ labelField: '', valueField: '' })
    const geometry = buildChartGeometry([3, 7, 5], configFor(element))

    expect(geometry.bars?.map((bar) => bar.value)).toEqual([3, 7, 5])
    expect(geometry.bars).toHaveLength(3)

    const shapes = await draw(element, [3, 7, 5])
    expect(shapes).toHaveLength(3)
  })

  it('reads fields saved with the source namespace', () => {
    const element = chartElement({ labelField: 'test.name', valueField: 'test.score' })
    const geometry = buildChartGeometry(records, configFor(element))

    expect(geometry.bars?.map((bar) => bar.label)).toEqual(['Mon', 'Tue', 'Wed'])
  })

  it('plots a nested array of records', async () => {
    const element = chartElement({ recordsField: 'items' })
    const code = generateScript({
      projectName: 'Charts',
      sources: [source()],
      elements: [element],
      settings: SETTINGS,
    })

    const result = await runScript(code, {
      json: { items: records },
    })
    const shapes = (result.contexts[0]?.shapes ?? []).filter((shape) => shape.kind === 'fillRect')
    expect(shapes).toHaveLength(3)
  })

  it('reads fields saved with the source and records field prefixes', async () => {
    const element = chartElement({
      recordsField: 'items',
      labelField: 'test.items.name',
      valueField: 'test.items.score',
    })
    const geometry = buildChartGeometry(records, configFor(element))

    expect(geometry.bars?.map((bar) => bar.label)).toEqual(['Mon', 'Tue', 'Wed'])
    expect(geometry.bars?.map((bar) => bar.value)).toEqual([3, 7, 5])

    const code = generateScript({
      projectName: 'Charts',
      sources: [source()],
      elements: [element],
      settings: SETTINGS,
    })

    const result = await runScript(code, { json: { items: records } })
    const shapes = (result.contexts[0]?.shapes ?? []).filter((shape) => shape.kind === 'fillRect')
    expect(shapes).toHaveLength(3)
  })

  it('labels the bars', async () => {
    const code = generateScript({
      projectName: 'Charts',
      sources: [source()],
      elements: [chartElement()],
      settings: SETTINGS,
    })

    const result = await runScript(code, { json: records })
    const texts = result.contexts[0]?.shapes.filter((shape) => shape.kind === 'drawTextInRect')

    expect(texts?.map((shape) => shape.text)).toEqual(['Mon', 'Tue', 'Wed'])
  })
})

describe('a line chart', () => {
  const records = [
    { name: 'Mon', score: 3 },
    { name: 'Tue', score: 7 },
    { name: 'Wed', score: 5 },
  ]

  it('matches the geometry the editor computes', async () => {
    const element = chartElement({ kind: 'line' })
    const geometry = buildChartGeometry(records, configFor(element))

    const code = generateScript({
      projectName: 'Charts',
      sources: [source()],
      elements: [element],
      settings: SETTINGS,
    })
    const result = await runScript(code, { json: records })
    const context = result.contexts[0]

    // The dots are drawn as ellipses; the line is a path.
    const dots = context?.shapes.filter((shape) => shape.kind === 'fillEllipse')
    expect(dots?.map((dot) => ({ x: dot.rect?.x, y: dot.rect?.y }))).toEqual(
      geometry.points?.map((point) => ({ x: point.x - 2, y: point.y - 2 })),
    )

    const line = context?.shapes.find((shape) => shape.kind === 'strokePath')
    expect(line?.points).toEqual(geometry.points?.map((point) => ({ x: point.x, y: point.y })))
  })
})

describe('a heatmap', () => {
  const records = [
    { day: '2024-03-01', commits: 1 },
    { day: '2024-03-02', commits: 4 },
    { day: '2024-03-04', commits: 0 },
  ]

  it('matches the geometry the editor computes', async () => {
    const element = chartElement({
      kind: 'heatmap',
      labelField: '',
      valueField: 'commits',
      dateField: 'day',
    })
    const geometry = buildChartGeometry(records, configFor(element))
    const shapes = await draw(element, records)

    expect(shapes.map((shape) => shape.rect)).toEqual(
      geometry.cells?.map((cell) => ({
        x: cell.x,
        y: cell.y,
        width: cell.size,
        height: cell.size,
      })),
    )
  })

  it('puts each day in the right row of the week', () => {
    const element = chartElement({
      kind: 'heatmap',
      labelField: '',
      valueField: 'commits',
      dateField: 'day',
    })
    const geometry = buildChartGeometry(records, configFor(element))

    const first = geometry.cells?.[0]
    const cellSize = (first?.size ?? 0) + 1

    // 2024-03-01 was a Friday, so it sits on row 5.
    const weekday = new Date('2024-03-01').getDay()
    expect(weekday).toBe(5)
    expect(first?.y).toBeCloseTo(4 + weekday * cellSize, 5)
  })

  it('buckets the values into the palette', () => {
    const element = chartElement({
      kind: 'heatmap',
      labelField: '',
      valueField: 'commits',
      dateField: 'day',
    })
    const geometry = buildChartGeometry(records, configFor(element))

    const levels = geometry.cells?.map((cell) => cell.level)
    // 1 of 4 is the second bucket, 4 of 4 is the highest, and 0 is empty.
    expect(levels).toEqual([2, 4, 0])
  })
})

describe('a gauge', () => {
  const records = [{ percentage: 65 }]

  function gaugeElement(overrides: Partial<ChartElement> = {}): ChartElement {
    return chartElement({
      kind: 'gauge',
      labelField: '',
      valueField: 'percentage',
      maxValue: 100,
      ...overrides,
    })
  }

  it('matches the geometry the editor computes', async () => {
    const element = gaugeElement()
    const geometry = buildChartGeometry(records, configFor(element))
    const shapes = await draw(element, records)

    // The track and the filled part are both stroked paths.
    const code = generateScript({
      projectName: 'Charts',
      sources: [source()],
      elements: [element],
      settings: SETTINGS,
    })
    const result = await runScript(code, { json: records })
    const strokes = result.contexts[0]?.shapes.filter((shape) => shape.kind === 'strokePath')

    expect(strokes).toHaveLength(2)
    expect(strokes?.[0]?.points).toEqual(geometry.gauge?.track)
    expect(strokes?.[1]?.points).toEqual(geometry.gauge?.fill)
    expect(shapes).toHaveLength(0)
  })

  it('fills to the percentage', () => {
    const element = gaugeElement()
    const geometry = buildChartGeometry(records, configFor(element))

    expect(geometry.gauge?.percentage).toBe(65)
    // The filled arc is 65% of the way round the sweep.
    expect(geometry.gauge?.endAngle).toBeCloseTo(150 + 240 * 0.65, 5)
    expect(geometry.gauge?.fill.length).toBeLessThan(geometry.gauge?.track.length ?? 0)
  })

  it('treats the maximum as a full gauge', () => {
    const element = gaugeElement({ maxValue: 200 })
    const geometry = buildChartGeometry([{ percentage: 100 }], configFor(element))

    expect(geometry.gauge?.percentage).toBe(50)
  })

  it('clamps a value over the maximum', () => {
    const element = gaugeElement()
    const geometry = buildChartGeometry([{ percentage: 150 }], configFor(element))

    expect(geometry.gauge?.percentage).toBe(100)
  })

  it('is empty when there is no value', () => {
    const element = gaugeElement()
    const geometry = buildChartGeometry([], configFor(element))

    expect(geometry.gauge?.percentage).toBe(0)
    // Nothing is drawn when the value is zero.
    expect(geometry.gauge?.fill).toHaveLength(0)
  })
})

describe('combining records into a gauge', () => {
  const records = [{ score: 10 }, { score: 30 }, { score: 20 }]

  const aggregates: Array<[ChartAggregate, number]> = [
    ['first', 10],
    ['sum', 60],
    ['average', 20],
    ['min', 10],
    ['max', 30],
    ['count', 3],
  ]

  for (const [aggregate, expected] of aggregates) {
    it(`takes the ${aggregate}`, () => {
      const element = chartElement({
        kind: 'gauge',
        labelField: '',
        valueField: 'score',
        aggregate,
      })
      const geometry = buildChartGeometry(records, configFor(element))

      expect(geometry.gauge?.percentage).toBeCloseTo(expected, 5)
    })
  }

  it('fills further as the aggregate grows', () => {
    const first = chartElement({
      kind: 'gauge',
      labelField: '',
      valueField: 'score',
      aggregate: 'first',
    })
    const sum = chartElement({
      kind: 'gauge',
      labelField: '',
      valueField: 'score',
      aggregate: 'sum',
    })

    const small = buildChartGeometry(records, configFor(first))
    const large = buildChartGeometry(records, configFor(sum))

    expect(large.gauge?.endAngle).toBeGreaterThan(small.gauge?.endAngle ?? 0)
  })

  it('matches the geometry the editor computes', async () => {
    const element = chartElement({
      kind: 'gauge',
      labelField: '',
      valueField: 'score',
      aggregate: 'sum',
    })
    const geometry = buildChartGeometry(records, configFor(element))

    const code = generateScript({
      projectName: 'Charts',
      sources: [source()],
      elements: [element],
      settings: SETTINGS,
    })
    const result = await runScript(code, { json: records })
    const strokes = result.contexts[0]?.shapes.filter((shape) => shape.kind === 'strokePath')

    expect(strokes?.[1]?.points).toEqual(geometry.gauge?.fill)
  })

  it('is zero when there are no records', () => {
    const element = chartElement({
      kind: 'gauge',
      labelField: '',
      valueField: 'score',
      aggregate: 'sum',
    })
    const geometry = buildChartGeometry([], configFor(element))

    expect(geometry.gauge?.percentage).toBe(0)
  })

  it('clamps a total over the full scale', () => {
    const element = chartElement({
      kind: 'gauge',
      labelField: '',
      valueField: 'score',
      aggregate: 'sum',
      maxValue: 50,
    })
    const geometry = buildChartGeometry(records, configFor(element))

    expect(geometry.gauge?.percentage).toBe(100)
  })
})
