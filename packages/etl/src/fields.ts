/**
 * Field tree extraction.
 *
 * Turns a parsed payload into the tree of fields the editor shows. The tree is
 * built from a *primary record*: for an array payload that is the union of the
 * keys of every record, and for an object payload it is the object itself.
 */

import type { FieldKind, FieldNode } from '@scriptetl/shared'

import { getAtPathScoped } from './paths.js'

export interface BuildFieldTreeOptions {
  /** How deep to descend before stopping. */
  maxDepth?: number
  /** How many array items to sample when merging keys. */
  maxArraySamples?: number
  /** Maximum number of children kept per node. */
  maxChildren?: number
}

const IMAGE_EXTENSIONS = /\.(png|jpe?g|gif|webp|heic|heif|bmp|svg|tiff?|avif)(\?.*)?$/i

/**
 * Path segments that usually mean "this URL points at an image".
 *
 * Plenty of APIs serve images from URLs without an image extension — a
 * headshot at `/static/img/drivers/lando-norris.png` is easy, but one at
 * `/media/portrait/9158` is not. These segments catch the common cases
 * without guessing too wildly.
 */
const IMAGE_PATH_SEGMENTS =
  /\/(img|image|images|photo|photos|avatar|avatars|headshot|headshots|thumbnail|thumbnails|picture|pictures|media)\//i

/**
 * Build the field tree for a payload.
 *
 * @param payload the parsed data
 * @returns the fields of the primary record
 */
export function buildFieldTree(payload: unknown, options: BuildFieldTreeOptions = {}): FieldNode[] {
  const maxDepth = options.maxDepth ?? 8
  const maxArraySamples = options.maxArraySamples ?? 50
  const maxChildren = options.maxChildren ?? 250

  const record = toPrimaryRecord(payload)
  return buildChildren(record, '', 0, { maxDepth, maxArraySamples, maxChildren })
}

/** The record the field paths are relative to. */
export function toPrimaryRecord(payload: unknown): unknown {
  if (Array.isArray(payload)) {
    if (payload.length === 0) return {}
    // Merge keys across records so a sparse API still exposes every field.
    const merged: Record<string, unknown> = {}
    let foundObject = false
    for (const item of payload) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        foundObject = true
        for (const key of Object.keys(item as Record<string, unknown>)) {
          if (!(key in merged)) merged[key] = (item as Record<string, unknown>)[key]
        }
      }
    }
    // A list of plain values (numbers, strings) has no keys to merge. Expose
    // it under `value` so it can still be plotted or bound to a text element.
    if (!foundObject) return { value: payload[0] }
    return merged
  }
  if (payload && typeof payload === 'object') return payload
  return { value: payload }
}

/**
 * The payload as a list of records.
 *
 * A list payload is used as it is; an object becomes a single record. This is
 * the shape a chart plots, and the shape the generated script reads.
 */
export function toRecords(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload
  if (payload && typeof payload === 'object') return [payload]
  return [{ value: payload }]
}

export function countRecords(payload: unknown): number {
  if (Array.isArray(payload)) return payload.length
  if (payload && typeof payload === 'object') return 1
  return 0
}

/**
 * Pick the list of records a chart or table should plot.
 *
 * An empty field means the source's own list. Otherwise the field is read
 * from the payload, accepting both a relative path (`items`) and a namespaced
 * one (`source.items`).
 */
export function resolveRecords(payload: unknown, recordsField: string, sourceKey = ''): unknown[] {
  if (!recordsField) return toRecords(payload)
  const value = getAtPathScoped(payload, recordsField, sourceKey)
  return Array.isArray(value) ? value : []
}

function buildChildren(
  value: unknown,
  path: string,
  depth: number,
  limits: { maxDepth: number; maxArraySamples: number; maxChildren: number },
): FieldNode[] {
  if (depth > limits.maxDepth) return []
  if (!value || typeof value !== 'object') return []

  if (Array.isArray(value)) {
    const items = value.slice(0, limits.maxArraySamples)
    const merged = mergeArrayItems(items)
    return buildChildren(merged, path, depth + 1, limits).slice(0, limits.maxChildren)
  }

  const entries = Object.entries(value as Record<string, unknown>).slice(0, limits.maxChildren)
  return entries.map(([key, child]) =>
    buildNode(key, child, path ? `${path}.${key}` : key, depth, limits),
  )
}

/** Merge the keys of several array items into one object. */
function mergeArrayItems(items: unknown[]): Record<string, unknown> {
  const merged: Record<string, unknown> = {}
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    for (const [key, value] of Object.entries(item as Record<string, unknown>)) {
      if (!(key in merged)) merged[key] = value
    }
  }
  return merged
}

function buildNode(
  key: string,
  value: unknown,
  path: string,
  depth: number,
  limits: { maxDepth: number; maxArraySamples: number; maxChildren: number },
): FieldNode {
  const label = prettifyKey(key)

  if (Array.isArray(value)) {
    const children = buildChildren(value, path, depth + 1, limits)
    return {
      path,
      label,
      kind: 'array',
      type: 'array',
      sample: `Array(${value.length})`,
      count: value.length,
      ...(children.length > 0 ? { children } : {}),
    }
  }

  if (value && typeof value === 'object') {
    const children = buildChildren(value, path, depth + 1, limits)
    return {
      path,
      label,
      kind: 'object',
      type: 'object',
      sample: `Object(${children.length})`,
      ...(children.length > 0 ? { children } : {}),
    }
  }

  const kind = kindOf(value)
  const type = typeOf(value)
  const sample = sampleOf(value)

  const node: FieldNode = {
    path,
    label,
    kind,
    type,
    sample,
  }

  if (kind === 'string' && looksLikeImage(value)) {
    node.imageLike = true
  }

  return node
}

function kindOf(value: unknown): FieldKind {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  switch (typeof value) {
    case 'string':
      return 'string'
    case 'number':
      return 'number'
    case 'boolean':
      return 'boolean'
    case 'object':
      return 'object'
    default:
      return 'string'
  }
}

function typeOf(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'array'
  return typeof value
}

/** A short, safe preview of a value. */
export function sampleOf(value: unknown): string {
  if (value === null) return 'null'
  if (value === undefined) return '—'
  if (typeof value === 'string') {
    const collapsed = value.replace(/\s+/g, ' ').trim()
    return collapsed.length > 60 ? `${collapsed.slice(0, 57)}…` : collapsed
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return `Array(${value.length})`
  return 'Object'
}

export function looksLikeImage(value: unknown): boolean {
  if (typeof value !== 'string') return false

  const trimmed = value.trim()
  if (trimmed === '') return false
  if (IMAGE_EXTENSIONS.test(trimmed)) return true

  // Only consider it a URL before looking at its path.
  if (!/^https?:\/\//i.test(trimmed)) return false

  try {
    const url = new URL(trimmed)
    return IMAGE_PATH_SEGMENTS.test(url.pathname)
  } catch {
    return false
  }
}

/** Turn `first_name` / `firstName` / `FIRST_NAME` into `First name`. */
export function prettifyKey(key: string): string {
  const spaced = key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
  if (!spaced) return key
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

/** Flatten the tree into a list, depth first. */
export function flattenFields(nodes: FieldNode[]): FieldNode[] {
  const flat: FieldNode[] = []
  const visit = (list: FieldNode[]) => {
    for (const node of list) {
      flat.push(node)
      if (node.children) visit(node.children)
    }
  }
  visit(nodes)
  return flat
}

/** Find a field by exact path. */
export function findField(nodes: FieldNode[], path: string): FieldNode | null {
  for (const node of nodes) {
    if (node.path === path) return node
    if (node.children) {
      const found = findField(node.children, path)
      if (found) return found
    }
  }
  return null
}
