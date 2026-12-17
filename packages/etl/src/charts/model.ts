/**
 * The chart model.
 *
 * Turns a list of records into the geometry a chart draws. The editor
 * renders this as SVG and the generated script draws the same shapes with
 * Scriptable's `DrawContext`, so the preview and the widget agree.
 *
 * The generated script carries a JavaScript copy of this logic. A test runs
 * both over the same records and compares the result.
 */

import type { ChartAggregate, ChartKind } from '@scriptetl/shared'

import { getAtPathScoped } from '../paths.js'

export interface ChartConfig {
  kind: ChartKind
  labelField: string
  valueField: string
  dateField: string
  /** The value that counts as a full gauge. */
  maxValue: number
  /** How the records are combined into the number the gauge shows. */
  aggregate: ChartAggregate
  width: number
  height: number
  palette: string[]
  showLabels: boolean
  showAxis: boolean
  lineWidth: number
  cornerRadius: number
  /** Arc thickness of the gauge, in points. */
  thickness: number
  /** Draw the percentage in the middle of the gauge. */
  showValue: boolean
  /** The namespace the records came from, for fields saved with a prefix. */
  recordPrefix?: string
  /** The array field the records were read from, for older saved field paths. */
  recordsField?: string
}

export interface ChartRecord {
  label: string
  value: number
  /** Midnight of the record's date, as a timestamp. Null when there is none. */
  date: number | null
}

export interface BarShape {
  x: number
  y: number
  width: number
  height: number
  label: string
  value: number
}

export interface LinePoint {
  x: number
  y: number
  label: string
  value: number
}

export interface HeatCell {
  x: number
  y: number
  size: number
  level: number
  value: number
  date: number
}

export interface GaugeGeometry {
  /** The centre of the arc. */
  centreX: number
  centreY: number
  radius: number
  /** The angle the arc starts at, in degrees, measured clockwise from the right. */
  startAngle: number
  /** How far the arc sweeps, in degrees. */
  sweep: number
  /** The angle the filled part ends at. */
  endAngle: number
  /** The points along the unfilled track. */
  track: Array<{ x: number; y: number }>
  /** The points along the filled part. */
  fill: Array<{ x: number; y: number }>
  /** The value as a percentage of the maximum. */
  percentage: number
}

export interface ChartGeometry {
  kind: ChartKind
  /** The largest value in the data. */
  max: number
  /** Bars, for a bar chart. */
  bars?: BarShape[]
  /** Points, for a line chart. */
  points?: LinePoint[]
  /** Cells, for a heatmap. */
  cells?: HeatCell[]
  /** The arc, for a gauge. */
  gauge?: GaugeGeometry
  /** The area the chart is drawn in. */
  plot: { left: number; top: number; width: number; height: number }
}

/** The gauge's arc starts at the lower left and sweeps over the top. */
const GAUGE_START_ANGLE = 150
const GAUGE_SWEEP = 240
/** How many straight segments the arc is drawn with. */
const GAUGE_STEPS = 48

const DAY = 86400000

/** Read the fields a chart needs out of each record. */
export function readChartRecords(records: unknown[], config: ChartConfig): ChartRecord[] {
  const read: ChartRecord[] = []

  for (let index = 0; index < records.length; index += 1) {
    const record = records[index]
    const primitive = record !== null && typeof record !== 'object'

    // A list of plain values (for example `[3, 7, 5]`) has no fields to pick,
    // so each item is its own value.
    const pickedValue = config.valueField
      ? getAtPathScoped(record, config.valueField, config.recordPrefix, config.recordsField)
      : undefined
    const rawValue = pickedValue !== undefined ? pickedValue : primitive ? record : undefined
    const numeric = typeof rawValue === 'number' ? rawValue : Number(rawValue)
    if (!Number.isFinite(numeric)) continue

    const pickedLabel = config.labelField
      ? getAtPathScoped(record, config.labelField, config.recordPrefix, config.recordsField)
      : undefined
    const rawLabel =
      pickedLabel !== undefined ? pickedLabel : primitive && config.labelField ? record : undefined
    const label =
      rawLabel === undefined || rawLabel === null || rawLabel === ''
        ? String(index + 1)
        : String(rawLabel)

    read.push({
      label,
      value: numeric,
      date: readDate(record, config.dateField, config.recordPrefix, config.recordsField),
    })
  }

  return read
}

/** The date of a record, at midnight, or null. */
function readDate(
  record: unknown,
  field: string,
  recordPrefix = '',
  recordsField = '',
): number | null {
  if (!field) return null

  const raw = getAtPathScoped(record, field, recordPrefix, recordsField)
  if (raw === undefined || raw === null || raw === '') return null

  let date: Date
  if (raw instanceof Date) date = raw
  else if (typeof raw === 'number') date = new Date(raw < 1e12 ? raw * 1000 : raw)
  else date = new Date(String(raw))

  if (Number.isNaN(date.getTime())) return null

  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

/** Build the geometry for a chart. */
export function buildChartGeometry(records: unknown[], config: ChartConfig): ChartGeometry {
  const points = readChartRecords(records, config)
  const max = points.reduce((highest, point) => Math.max(highest, point.value), 0)

  if (config.kind === 'heatmap') {
    return buildHeatmap(points, config, max)
  }

  if (config.kind === 'gauge') {
    return buildGauge(points, config)
  }

  const left = config.showAxis ? 30 : 8
  const right = 8
  const top = 8
  const bottom = config.showLabels ? 20 : 8

  const plot = {
    left,
    top,
    width: Math.max(1, config.width - left - right),
    height: Math.max(1, config.height - top - bottom),
  }

  if (config.kind === 'line') {
    return { kind: 'line', max, plot, points: buildLinePoints(points, plot, max) }
  }

  return { kind: 'bar', max, plot, bars: buildBars(points, plot, max) }
}

function buildBars(
  points: ChartRecord[],
  plot: { left: number; top: number; width: number; height: number },
  max: number,
): BarShape[] {
  if (points.length === 0) return []

  const band = plot.width / points.length
  const barWidth = Math.max(1, band * 0.7)

  return points.map((point, index) => {
    const height = max > 0 ? Math.max(1, (point.value / max) * plot.height) : 1
    return {
      x: plot.left + index * band + (band - barWidth) / 2,
      y: plot.top + plot.height - height,
      width: barWidth,
      height,
      label: point.label,
      value: point.value,
    }
  })
}

function buildLinePoints(
  points: ChartRecord[],
  plot: { left: number; top: number; width: number; height: number },
  max: number,
): LinePoint[] {
  if (points.length === 0) return []

  return points.map((point, index) => {
    const x =
      points.length === 1
        ? plot.left + plot.width / 2
        : plot.left + (index * plot.width) / (points.length - 1)
    const y = plot.top + plot.height - (max > 0 ? (point.value / max) * plot.height : 0)
    return { x, y, label: point.label, value: point.value }
  })
}

/**
 * The heatmap.
 *
 * A column per week and a row per day of the week, the way GitHub draws its
 * contribution graph. The first column starts on the Sunday of the week the
 * earliest record falls in.
 */
function buildHeatmap(points: ChartRecord[], config: ChartConfig, max: number): ChartGeometry {
  const dated = points.filter(
    (point): point is ChartRecord & { date: number } => point.date !== null,
  )

  if (dated.length === 0) {
    return { kind: 'heatmap', max, plot: { left: 0, top: 0, width: 0, height: 0 }, cells: [] }
  }

  const dates = dated.map((point) => point.date as number)
  const first = Math.min(...dates)
  const last = Math.max(...dates)

  // Start on the Sunday of the first week.
  const firstDate = new Date(first)
  const start = new Date(
    firstDate.getFullYear(),
    firstDate.getMonth(),
    firstDate.getDate() - firstDate.getDay(),
  ).getTime()

  const weeks = Math.max(1, Math.round((last - start) / DAY / 7) + 1)

  const cellSize = Math.max(2, Math.min((config.width - 8) / weeks, (config.height - 8) / 7))

  const levels = Math.max(1, config.palette.length - 1)
  const cells: HeatCell[] = []

  for (const point of dated) {
    const date = new Date(point.date as number)
    const week = Math.round(((point.date as number) - start) / DAY / 7)
    const day = date.getDay()

    let level = 0
    if (point.value > 0) {
      level = 1 + Math.floor((point.value / (max || 1)) * levels)
      if (level > levels) level = levels
    }

    cells.push({
      x: 4 + week * cellSize,
      y: 4 + day * cellSize,
      size: Math.max(1, cellSize - 1),
      level,
      value: point.value,
      date: point.date as number,
    })
  }

  return {
    kind: 'heatmap',
    max,
    plot: { left: 0, top: 0, width: config.width, height: config.height },
    cells,
  }
}

/**
 * Combine the records into the single number a gauge shows.
 */
export function aggregateValue(points: ChartRecord[], aggregate: ChartAggregate): number {
  if (points.length === 0) return 0

  switch (aggregate) {
    case 'sum':
      return points.reduce((total, point) => total + point.value, 0)
    case 'average':
      return points.reduce((total, point) => total + point.value, 0) / points.length
    case 'min':
      return points.reduce((lowest, point) => Math.min(lowest, point.value), points[0]!.value)
    case 'max':
      return points.reduce((highest, point) => Math.max(highest, point.value), points[0]!.value)
    case 'count':
      return points.length
    case 'first':
    default:
      return points[0]!.value
  }
}

/**
 * The gauge.
 *
 * A horseshoe: an arc that starts at the lower left, sweeps over the top and
 * ends at the lower right, filled from the start to the value. The value is
 * shown as a percentage of the maximum.
 */
function buildGauge(points: ChartRecord[], config: ChartConfig): ChartGeometry {
  const thickness = Math.max(2, config.thickness)

  const radius = Math.max(4, Math.min(config.width / 2, (config.height * 2) / 3) - thickness / 2)
  const centreX = config.width / 2
  // The arc reaches from centreY - radius to centreY + radius / 2, so the
  // centre is placed to sit that span in the middle of the chart.
  const centreY = (config.height - 1.5 * radius) / 2 + radius

  const value = aggregateValue(points, config.aggregate)
  const max = config.maxValue && config.maxValue > 0 ? config.maxValue : 100
  const ratio = Math.max(0, Math.min(1, value / max))

  const endAngle = GAUGE_START_ANGLE + GAUGE_SWEEP * ratio

  return {
    kind: 'gauge',
    max,
    plot: { left: 0, top: 0, width: config.width, height: config.height },
    gauge: {
      centreX,
      centreY,
      radius,
      startAngle: GAUGE_START_ANGLE,
      sweep: GAUGE_SWEEP,
      endAngle,
      track: arcPoints(centreX, centreY, radius, GAUGE_START_ANGLE, GAUGE_SWEEP),
      fill: arcPoints(centreX, centreY, radius, GAUGE_START_ANGLE, GAUGE_SWEEP * ratio),
      percentage: ratio * 100,
    },
  }
}

/** The points along an arc, as a polyline. */
function arcPoints(
  centreX: number,
  centreY: number,
  radius: number,
  startAngle: number,
  sweep: number,
): Array<{ x: number; y: number }> {
  // Nothing to draw when the value is zero.
  if (sweep === 0) return []

  const steps = Math.max(2, Math.ceil(GAUGE_STEPS * (Math.abs(sweep) / GAUGE_SWEEP)))
  const points: Array<{ x: number; y: number }> = []

  for (let step = 0; step <= steps; step += 1) {
    const angle = ((startAngle + (sweep * step) / steps) * Math.PI) / 180
    points.push({
      x: centreX + radius * Math.cos(angle),
      y: centreY + radius * Math.sin(angle),
    })
  }

  return points
}
