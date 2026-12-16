/**
 * Identifier helpers.
 *
 * IDs are generated on the client (before a project is persisted), so they need
 * to be unique without a round-trip to the server. `crypto.randomUUID` is
 * available in every browser we target and in Node 20+.
 */

export function createId(prefix = ''): string {
  const raw =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36)
  return prefix ? `${prefix}_${raw}` : raw
}

export function isId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}
