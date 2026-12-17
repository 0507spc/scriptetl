/**
 * The chart preview.
 *
 * Draws the chart with the same geometry the generated script uses, so what
 * you see in the editor is what the widget shows.
 */

import { buildChartGeometry, type ChartConfig } from '@scriptetl/etl'
import type { ChartElement } from '@scriptetl/shared'
import { useMemo } from 'react'

import './ChartPreview.css'

export interface ChartPreviewProps {
  element: ChartElement
  records: unknown[]
}

export function ChartPreview({ element, records }: ChartPreviewProps) {
  const config: ChartConfig = {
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

  const geometry = useMemo(
    () => buildChartGeometry(records, config),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      records,
      element.kind,
      element.labelField,
      element.valueField,
      element.dateField,
      element.maxValue,
      element.aggregate,
      element.recordsSource,
      element.recordsField,
      element.style,
    ],
  )

  const { width, height } = element.style

  if (geometry.kind === 'heatmap') {
    return (
      <svg
        className="chart-preview"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Heatmap"
      >
        {geometry.cells?.map((cell, index) => (
          <rect
            key={`${cell.date}-${index}`}
            x={cell.x}
            y={cell.y}
            width={cell.size}
            height={cell.size}
            rx={1}
            fill={element.style.palette[cell.level] ?? element.style.palette[0]}
          />
        ))}
      </svg>
    )
  }

  if (geometry.kind === 'gauge') {
    const gauge = geometry.gauge
    if (!gauge) return null

    const toPath = (points: Array<{ x: number; y: number }>) =>
      points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' ')

    return (
      <svg
        className="chart-preview"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Gauge at ${Math.round(gauge.percentage)} percent`}
      >
        <path
          d={toPath(gauge.track)}
          fill="none"
          stroke="var(--fill-tertiary)"
          strokeWidth={element.style.thickness}
          strokeLinecap="round"
        />
        <path
          d={toPath(gauge.fill)}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={element.style.thickness}
          strokeLinecap="round"
        />
        {element.style.showValue ? (
          <text
            x={gauge.centreX}
            y={gauge.centreY - gauge.radius * 0.55 + 18}
            className="chart-preview__value"
            textAnchor="middle"
          >
            {Math.round(gauge.percentage)}%
          </text>
        ) : null}
      </svg>
    )
  }

  if (geometry.kind === 'line') {
    const points = geometry.points ?? []
    const path = points.map((point) => `${point.x},${point.y}`).join(' ')

    return (
      <svg
        className="chart-preview"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Line chart"
      >
        {element.style.showAxis ? (
          <rect
            x={geometry.plot.left}
            y={geometry.plot.top}
            width={geometry.plot.width}
            height={geometry.plot.height}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.18}
            strokeWidth={1}
          />
        ) : null}

        {points.length > 1 ? (
          <polyline
            points={path}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={element.style.lineWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}

        {points.map((point, index) => (
          <circle
            key={`${point.label}-${index}`}
            cx={point.x}
            cy={point.y}
            r={2.5}
            fill="var(--accent)"
          />
        ))}

        {element.style.showLabels
          ? points.map((point, index) => (
              <text
                key={`label-${point.label}-${index}`}
                x={point.x}
                y={geometry.plot.top + geometry.plot.height + 12}
                className="chart-preview__label"
                textAnchor="middle"
              >
                {point.label}
              </text>
            ))
          : null}
      </svg>
    )
  }

  return (
    <svg
      className="chart-preview"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Bar chart"
    >
      {element.style.showAxis ? (
        <rect
          x={geometry.plot.left}
          y={geometry.plot.top}
          width={geometry.plot.width}
          height={geometry.plot.height}
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.18}
          strokeWidth={1}
        />
      ) : null}

      {geometry.bars?.map((bar, index) => (
        <rect
          key={`${bar.label}-${index}`}
          x={bar.x}
          y={bar.y}
          width={bar.width}
          height={bar.height}
          rx={Math.min(element.style.cornerRadius, bar.width / 2)}
          fill="var(--accent)"
        />
      ))}

      {element.style.showLabels
        ? geometry.bars?.map((bar, index) => (
            <text
              key={`label-${bar.label}-${index}`}
              x={bar.x + bar.width / 2}
              y={geometry.plot.top + geometry.plot.height + 12}
              className="chart-preview__label"
              textAnchor="middle"
            >
              {bar.label}
            </text>
          ))
        : null}
    </svg>
  )
}
