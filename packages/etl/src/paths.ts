/**
 * Path access for dotted field paths.
 *
 * A path such as `user.address.city` walks objects; a numeric segment indexes
 * into an array. This is the same convention the generated Scriptable code
 * uses, so what the editor shows matches what runs on the device.
 */

export function splitPath(path: string): string[] {
  return path.split('.').filter((segment) => segment.length > 0)
}

export function isIndexSegment(segment: string): boolean {
  return /^\d+$/.test(segment)
}

/** Read a value at a dotted path. Returns `undefined` when any step is missing. */
export function getAtPath(source: unknown, path: string): unknown {
  const segments = splitPath(path)
  let current: unknown = source

  for (const segment of segments) {
    if (current === null || current === undefined) return undefined

    if (Array.isArray(current)) {
      const index = Number.parseInt(segment, 10)
      if (!Number.isInteger(index)) return undefined
      current = current[index]
      continue
    }

    if (typeof current === 'object') {
      current = (current as Record<string, unknown>)[segment]
      continue
    }

    return undefined
  }

  return current
}

/**
 * Read a field from a record, tolerating a source namespace and record list
 * prefix.
 *
 * Text fields live under `source.field`, while the records a chart or table
 * plots are the source's own list, so their fields sit at `field`. Older saved
 * charts can also carry the source key and the array field (`source.items`)
 * in front of a record's field. This tries the path as written first, then
 * strips the namespace and record list prefix (or, as a last resort, the first
 * segment) so all forms resolve.
 */
export function getAtPathScoped(
  source: unknown,
  path: string,
  sourceKey = '',
  recordsField = '',
): unknown {
  if (!path) return undefined

  const direct = getAtPath(source, path)
  if (direct !== undefined) return direct

  let relative = path
  if (sourceKey && relative.startsWith(`${sourceKey}.`)) {
    relative = relative.slice(sourceKey.length + 1)
    const inside = getAtPath(source, relative)
    if (inside !== undefined) return inside
  }

  if (recordsField) {
    let list = recordsField
    if (sourceKey && list.startsWith(`${sourceKey}.`)) {
      list = list.slice(sourceKey.length + 1)
    }
    if (list && relative.startsWith(`${list}.`)) {
      const inside = getAtPath(source, relative.slice(list.length + 1))
      if (inside !== undefined) return inside
    }
  }

  const dot = relative.indexOf('.')
  if (dot > 0) return getAtPath(source, relative.slice(dot + 1))
  return undefined
}

/**
 * Write a value at a dotted path, returning a new structure.
 * Arrays are cloned along the path so the original object is never mutated.
 */
export function setAtPath<T>(source: T, path: string, value: unknown): T {
  const segments = splitPath(path)
  if (segments.length === 0) return value as T

  const [head, ...rest] = segments as [string, ...string[]]

  if (Array.isArray(source)) {
    const index = Number.parseInt(head, 10)
    if (!Number.isInteger(index)) return source
    const copy = [...source]
    copy[index] = rest.length === 0 ? value : setAtPath(copy[index], rest.join('.'), value)
    return copy as unknown as T
  }

  if (source === null || typeof source !== 'object') {
    // Create a plain object when the path does not exist yet.
    return { [head]: rest.length === 0 ? value : setAtPath(undefined, rest.join('.'), value) } as T
  }

  const copy = { ...(source as Record<string, unknown>) }
  copy[head] = rest.length === 0 ? value : setAtPath(copy[head], rest.join('.'), value)
  return copy as T
}

/** True when a path exists in the data. */
export function hasPath(source: unknown, path: string): boolean {
  const segments = splitPath(path)
  let current: unknown = source

  for (const segment of segments) {
    if (current === null || current === undefined) return false
    if (Array.isArray(current)) {
      const index = Number.parseInt(segment, 10)
      if (!Number.isInteger(index) || index >= current.length) return false
      current = current[index]
      continue
    }
    if (typeof current === 'object') {
      if (!(segment in (current as Record<string, unknown>))) return false
      current = (current as Record<string, unknown>)[segment]
      continue
    }
    return false
  }

  return true
}
