/**
 * The table preview.
 *
 * Draws the table with the same geometry the generated script uses, so what
 * you see in the editor is what the widget shows.
 */

import { buildTableGeometry } from '@scriptetl/etl'
import type { TableElement } from '@scriptetl/shared'
import { useMemo } from 'react'

import './TablePreview.css'

export function TablePreview({ element, records }: { element: TableElement; records: unknown[] }) {
  const geometry = useMemo(
    () => buildTableGeometry(records, element),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [records, element.columns, element.rowCount, element.style],
  )

  const { width, height } = element.style
  const header = geometry.header

  return (
    <svg
      className="table-preview"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Table"
    >
      {geometry.rows.map((row) => (
        <g key={row.index}>
          {geometry.alternate && row.index % 2 === 1 ? (
            <rect x={0} y={row.y} width={width} height={row.height} fill="var(--fill-tertiary)" />
          ) : null}
          {element.style.showGrid ? (
            <rect
              x={0}
              y={row.y}
              width={width}
              height={row.height}
              fill="none"
              stroke="var(--separator-opaque)"
              strokeWidth={1}
            />
          ) : null}
          {row.cells.map((cell, index) => (
            <text
              key={`${row.index}-${index}`}
              x={cell.x + 2}
              y={row.y + row.height - element.style.fontSize / 2 - 2}
              className="table-preview__cell"
            >
              {cell.text}
            </text>
          ))}
        </g>
      ))}

      {header ? (
        <g>
          <line
            x1={0}
            y1={header.height}
            x2={width}
            y2={header.height}
            stroke="var(--separator-opaque)"
            strokeWidth={1}
          />
          {header.cells.map((cell, index) => (
            <text
              key={`head-${index}`}
              x={cell.x + 2}
              y={header.height - element.style.fontSize / 2 - 2}
              className="table-preview__head"
            >
              {cell.text}
            </text>
          ))}
        </g>
      ) : null}
    </svg>
  )
}
