/**
 * Flattens transformed source data into a lookup of field path → value.
 *
 * The canvas uses this to fill data-bound elements with the values from the
 * last source run, so the preview shows real data rather than placeholders.
 * The paths match the ones the generated script reads, which is what keeps
 * the preview and the widget in agreement.
 */

export function buildValues(data: unknown): Record<string, string> {
  const values: Record<string, string> = {}
  if (data === null || data === undefined) return values

  const visit = (value: unknown, path: string) => {
    if (value === null || value === undefined) {
      values[path] = ''
      return
    }

    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, path ? `${path}.${index}` : String(index)))
      return
    }

    if (typeof value === 'object') {
      for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        visit(child, path ? `${path}.${key}` : key)
      }
      return
    }

    values[path] = typeof value === 'string' ? value : String(value)
  }

  visit(data, '')
  return values
}
