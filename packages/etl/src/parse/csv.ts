/**
 * CSV adapter.
 *
 * A small RFC 4180 parser: quoted fields, escaped quotes, embedded newlines.
 * Column types are inferred so numbers do not stay strings.
 */

import type { CsvConfig } from '@scriptetl/shared'

import type { ParseOutcome } from './json.js'

export const DEFAULT_CSV_CONFIG: CsvConfig = {
  delimiter: ',',
  hasHeader: true,
  skipRows: 0,
}

export function parseCsvPayload(
  text: string,
  config: CsvConfig = DEFAULT_CSV_CONFIG,
): ParseOutcome {
  const warnings: string[] = []
  const rows = splitCsvRows(text, config.delimiter)

  let usable = rows
  if (config.skipRows > 0) {
    if (usable.length <= config.skipRows) {
      throw new Error(`The file has no rows after skipping ${config.skipRows} row(s)`)
    }
    usable = usable.slice(config.skipRows)
  }

  if (usable.length === 0) {
    return { data: [], warnings }
  }

  let headers: string[]
  let bodyRows: string[][]

  if (config.hasHeader) {
    const headerRow = usable[0] as string[]
    headers = makeUniqueHeaders(headerRow)
    bodyRows = usable.slice(1)
    if (headers.length === 0) {
      throw new Error('The CSV header row is empty')
    }
  } else {
    const columnCount = Math.max(...usable.map((row) => row.length))
    headers = Array.from({ length: columnCount }, (_, index) => `column_${index + 1}`)
    bodyRows = usable
    warnings.push('No header row detected — columns were named column_1, column_2, …')
  }

  const records = bodyRows
    .filter((row) => row.some((cell) => cell.trim() !== ''))
    .map((row) => {
      const record: Record<string, unknown> = {}
      headers.forEach((header, index) => {
        record[header] = row[index] ?? ''
      })
      return record
    })

  const coerced = coerceColumnTypes(records, headers)

  return { data: coerced, warnings }
}

/** Split CSV text into rows of cells. */
export function splitCsvRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  let index = 0

  const source = text.replace(/^\uFEFF/, '')

  while (index < source.length) {
    const char = source[index] as string

    if (inQuotes) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"'
          index += 2
          continue
        }
        inQuotes = false
        index += 1
        continue
      }
      cell += char
      index += 1
      continue
    }

    if (char === '"') {
      inQuotes = true
      index += 1
      continue
    }

    if (char === delimiter) {
      row.push(cell)
      cell = ''
      index += 1
      continue
    }

    if (char === '\r') {
      index += 1
      continue
    }

    if (char === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      index += 1
      continue
    }

    cell += char
    index += 1
  }

  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }

  return rows
}

/** Ensure header names are unique and non-empty. */
export function makeUniqueHeaders(headerRow: string[]): string[] {
  const seen = new Map<string, number>()
  return headerRow.map((raw, index) => {
    const base = raw.trim() || `column_${index + 1}`
    const count = seen.get(base) ?? 0
    seen.set(base, count + 1)
    return count === 0 ? base : `${base}_${count + 1}`
  })
}

/**
 * Infer column types. A column becomes numeric only when every non-empty cell
 * is a plain number with no leading zeros — postal codes stay strings.
 */
export function coerceColumnTypes(
  records: Array<Record<string, unknown>>,
  headers: string[],
): Array<Record<string, unknown>> {
  const numeric = new Set<string>()
  const boolean = new Set<string>()

  for (const header of headers) {
    const values = records
      .map((record) => record[header])
      .filter((value): value is string => typeof value === 'string' && value.trim() !== '')

    if (values.length === 0) continue

    const allNumeric = values.every((value) => {
      const trimmed = value.trim()
      if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return false
      // Preserve "007" and "01234" as strings.
      if (/^-?0\d/.test(trimmed)) return false
      return true
    })

    if (allNumeric) {
      numeric.add(header)
      continue
    }

    const allBoolean = values.every((value) => {
      const lowered = value.trim().toLowerCase()
      return lowered === 'true' || lowered === 'false'
    })
    if (allBoolean) boolean.add(header)
  }

  return records.map((record) => {
    const copy: Record<string, unknown> = { ...record }
    for (const header of headers) {
      const value = copy[header]
      if (typeof value !== 'string') continue
      const trimmed = value.trim()
      if (trimmed === '') continue

      if (numeric.has(header)) {
        const parsed = Number(trimmed)
        if (Number.isFinite(parsed)) copy[header] = parsed
      } else if (boolean.has(header)) {
        copy[header] = trimmed.toLowerCase() === 'true'
      }
    }
    return copy
  })
}
