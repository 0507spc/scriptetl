/**
 * The table model.
 *
 * A table shows a few records as rows and fields as columns. The editor
 * renders it as SVG and the generated script draws the same shapes with
 * Scriptable's `DrawContext`.
 */

import type { TableElement } from '@scriptetl/shared'

import { getAtPathScoped } from '../paths.js'

export interface TableColumn {
  /** The field the column shows. */
  field: string
  /** The heading shown above the column. */
  label: string
  x: number
  width: number
}

export interface TableCell {
  text: string
  x: number
  width: number
}

export interface TableRow {
  cells: TableCell[]
  y: number
  height: number
  /** The row's position, used to shade alternate rows. */
  index: number
}

export interface TableGeometry {
  kind: 'table'
  columns: TableColumn[]
  rows: TableRow[]
  /** The heading row, when there is one. */
  header: { cells: TableCell[]; height: number } | null
  width: number
  height: number
  rowHeight: number
  /** The shade used for alternate rows. */
  alternate: boolean
}

/**
 * Build the geometry for a table.
 *
 * The columns share the width evenly. Only as many rows as fit are shown, so
 * a table never spills outside the space it was given.
 */
export function buildTableGeometry(
  records: unknown[],
  element: Pick<TableElement, 'columns' | 'rowCount' | 'style'> & { recordsSource?: string },
): TableGeometry {
  const { columns, rowCount, style } = element

  const width = Math.max(1, style.width)
  const rowHeight = Math.max(8, style.rowHeight)
  const headerHeight = style.showHeader ? rowHeight : 0

  const columnWidth = columns.length > 0 ? width / columns.length : width

  const tableColumns: TableColumn[] = columns.map((field, index) => ({
    field,
    label: labelFor(field),
    x: index * columnWidth,
    width: columnWidth,
  }))

  const available = Math.max(0, style.height - headerHeight)
  const rowsThatFit = Math.max(0, Math.floor(available / rowHeight))
  // Never more rows than there are records, or the table would show blanks.
  const rowsToDraw = Math.min(Math.max(0, rowCount), rowsThatFit, records.length)

  const rows: TableRow[] = []
  for (let index = 0; index < rowsToDraw; index += 1) {
    const record = records[index]
    rows.push({
      index,
      y: headerHeight + index * rowHeight,
      height: rowHeight,
      cells: tableColumns.map((column) => ({
        text: cellText(record, column.field, element.recordsSource ?? ''),
        x: column.x,
        width: column.width,
      })),
    })
  }

  return {
    kind: 'table',
    columns: tableColumns,
    rows,
    header: style.showHeader
      ? {
          height: headerHeight,
          cells: tableColumns.map((column) => ({
            text: column.label,
            x: column.x,
            width: column.width,
          })),
        }
      : null,
    width,
    height: style.height,
    rowHeight,
    alternate: style.alternateRows,
  }
}

/** The heading for a column — the field's last segment, prettified. */
function labelFor(field: string): string {
  const segments = field.split('.')
  const last = segments[segments.length - 1] ?? field
  const words = last
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
  if (!words) return field
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** The text of one cell. */
function cellText(record: unknown, field: string, recordPrefix = ''): string {
  const value = getAtPathScoped(record, field, recordPrefix)
  if (value === undefined || value === null) return ''
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}
