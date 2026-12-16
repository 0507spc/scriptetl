/**
 * The transform pipeline.
 *
 * Transforms are declared per field path and applied in order. They run on the
 * parsed payload before the field tree is built, so the editor always shows the
 * transformed values — the same values the generated script will produce.
 */

import type { Transform, TransformRule } from '@scriptetl/shared'

import { getAtPath, setAtPath } from './paths.js'

export interface ApplyTransformsResult {
  data: unknown
  /** Paths that a rule targeted but could not be found. */
  missing: string[]
}

/**
 * Apply every rule to the data.
 *
 * Rules run sequentially, so a later rule sees the output of an earlier one.
 * The input is never mutated.
 */
export function applyTransforms(data: unknown, rules: TransformRule[]): ApplyTransformsResult {
  let current = data
  const missing: string[] = []

  for (const rule of rules) {
    const value = getAtPath(current, rule.path)
    if (value === undefined) {
      if (!missing.includes(rule.path)) missing.push(rule.path)
      continue
    }

    const next = applyTransform(value, rule.transform, current)
    current = setAtPath(current, rule.path, next)
  }

  return { data: current, missing }
}

/** Apply a single transform to a single value. */
export function applyTransform(value: unknown, transform: Transform, root: unknown): unknown {
  switch (transform.kind) {
    case 'trim':
      return trimValue(value, transform.mode)
    case 'case':
      return caseValue(value, transform.mode)
    case 'number':
      return numberValue(value, transform)
    case 'date':
      return dateValue(value, transform.format)
    case 'template':
      return renderTemplate(transform.template, root)
  }
}

function trimValue(value: unknown, mode: 'both' | 'start' | 'end'): unknown {
  if (typeof value !== 'string') return value
  if (mode === 'start') return value.replace(/^\s+/, '')
  if (mode === 'end') return value.replace(/\s+$/, '')
  return value.trim()
}

function caseValue(value: unknown, mode: 'upper' | 'lower' | 'title'): unknown {
  if (typeof value !== 'string') return value
  if (mode === 'upper') return value.toUpperCase()
  if (mode === 'lower') return value.toLowerCase()
  return value.replace(
    /\w\S*/g,
    (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
  )
}

function numberValue(value: unknown, transform: Extract<Transform, { kind: 'number' }>): unknown {
  const numeric = toNumber(value, transform.thousands)
  if (numeric === null) return value

  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: transform.decimals,
    maximumFractionDigits: transform.decimals,
    useGrouping: transform.thousands,
  }).format(numeric)

  return `${transform.prefix ?? ''}${formatted}${transform.suffix ?? ''}`
}

function toNumber(value: unknown, stripThousands: boolean): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null

  let cleaned = value.trim()
  if (stripThousands) cleaned = cleaned.replace(/,/g, '')
  else cleaned = cleaned.replace(/[^\d.\-+eE]/g, '')

  if (cleaned === '' || cleaned === '-' || cleaned === '+') return null
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? parsed : null
}

function dateValue(value: unknown, format: string): unknown {
  const date = toDate(value)
  if (!date) return value
  return formatDate(date, format)
}

function toDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value === 'number') {
    const fromEpoch = new Date(value)
    return Number.isNaN(fromEpoch.getTime()) ? null : fromEpoch
  }
  if (typeof value !== 'string') return null

  const trimmed = value.trim()
  if (trimmed === '') return null

  // A bare number in a string is treated as a Unix timestamp.
  if (/^\d+$/.test(trimmed)) {
    const numeric = Number(trimmed)
    const fromEpoch = new Date(numeric < 1e12 ? numeric * 1000 : numeric)
    return Number.isNaN(fromEpoch.getTime()) ? null : fromEpoch
  }

  const parsed = new Date(trimmed)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/**
 * Format a date using a small, readable pattern language.
 *
 * Supported tokens: `YYYY`, `YY`, `MMMM`, `MMM`, `MM`, `M`, `DD`, `D`,
 * `HH`, `H`, `hh`, `h`, `mm`, `m`, `ss`, `s`, `A`, `dddd`, `ddd`.
 * Anything else is copied through literally.
 */
export function formatDate(date: Date, format: string): string {
  const pad = (value: number, length = 2) => String(value).padStart(length, '0')

  const replacements: Array<[RegExp, () => string]> = [
    [/YYYY/g, () => pad(date.getFullYear(), 4)],
    [/MMMM/g, () => MONTHS[date.getMonth()] ?? ''],
    [/MMM/g, () => (MONTHS[date.getMonth()] ?? '').slice(0, 3)],
    [/MM/g, () => pad(date.getMonth() + 1)],
    [/dddd/g, () => DAYS[date.getDay()] ?? ''],
    [/ddd/g, () => (DAYS[date.getDay()] ?? '').slice(0, 3)],
    [/YY/g, () => pad(date.getFullYear() % 100)],
    [/DD/g, () => pad(date.getDate())],
    [/HH/g, () => pad(date.getHours())],
    [/hh/g, () => pad(date.getHours() % 12 || 12)],
    [/mm/g, () => pad(date.getMinutes())],
    [/ss/g, () => pad(date.getSeconds())],
    [/A/g, () => (date.getHours() < 12 ? 'AM' : 'PM')],
    [/M/g, () => String(date.getMonth() + 1)],
    [/D/g, () => String(date.getDate())],
    [/H/g, () => String(date.getHours())],
    [/h/g, () => String(date.getHours() % 12 || 12)],
    [/m/g, () => String(date.getMinutes())],
    [/s/g, () => String(date.getSeconds())],
  ]

  let output = format
  for (const [pattern, replace] of replacements) {
    output = output.replace(pattern, replace)
  }
  return output
}

/**
 * Replace `{{path}}` placeholders with values from the data.
 * Unknown placeholders are left untouched so the author can see the mistake.
 */
export function renderTemplate(template: string, root: unknown): string {
  return template.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (match, rawPath: string) => {
    const value = getAtPath(root, rawPath)
    if (value === undefined || value === null) return match
    if (typeof value === 'object') return match
    return String(value)
  })
}
