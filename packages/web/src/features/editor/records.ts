/**
 * Choosing the records for a chart or table.
 */

import type { BundleResult } from '@scriptetl/etl'
import { getAtPathScoped, resolveRecords } from '@scriptetl/etl'
import type { ChartElement, TableElement } from '@scriptetl/shared'

/**
 * The list a chart or table plots.
 *
 * The records source picks a source (empty means the first working one). A
 * chart can also point at an array nested inside that source. Paths saved
 * before fields became source-relative may still carry the source prefix, so
 * both forms are accepted.
 */
export function recordsForElement(
  result: BundleResult | null,
  element: ChartElement | TableElement,
): unknown[] {
  if (!result) return []

  const runs = result.sources
  const run = element.recordsSource
    ? runs.find((item) => item.key === element.recordsSource)
    : (runs.find((item) => item.result) ?? runs[0])
  if (!run?.result) return []

  const recordsField = element.type === 'chart' ? element.recordsField : ''
  if (!recordsField) return run.result.records

  const fromTransformed = getAtPathScoped(run.result.transformed, recordsField, run.key)
  if (Array.isArray(fromTransformed)) return fromTransformed

  return resolveRecords(run.result.raw, recordsField, run.key)
}
