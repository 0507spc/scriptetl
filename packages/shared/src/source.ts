/**
 * Source configuration.
 *
 * A "source" describes where data comes from and how it is shaped into a field
 * tree. The same model is used by the ETL engine, the fetch proxy, and the
 * generated Scriptable script, so that what the user sees in the editor is what
 * runs on the device.
 */

export type SourceKind = 'rest' | 'html' | 'csv' | 'text' | 'file'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/** HTTP method + URL + headers, used by `rest` and `html` sources. */
export interface HttpConfig {
  url: string
  method: HttpMethod
  headers: HeaderEntry[]
  /** Request body template. Only meaningful for non-GET methods. */
  body?: string
}

export interface HeaderEntry {
  id: string
  name: string
  value: string
  enabled: boolean
}

/**
 * A CSS selector rule. `selector` picks the nodes; `field` names the value.
 * When `attribute` is set the attribute is read, otherwise `textContent`.
 */
export interface SelectorRule {
  id: string
  field: string
  selector: string
  attribute?: string
  /** Read all matches as an array rather than only the first. */
  multiple: boolean
}

/** A named regular expression used to pull fields out of plain text. */
export interface TextPattern {
  id: string
  field: string
  pattern: string
  /** Capture group index; defaults to 1. */
  group: number
}

/** How a CSV is separated. */
export type CsvDelimiter = ',' | ';' | '\t' | '|'

export interface CsvConfig {
  delimiter: CsvDelimiter
  /** Treat the first row as the header. When false, columns are named `column_1`, `column_2`, ... */
  hasHeader: boolean
  /** Skip this many leading rows (useful for files with a preamble). */
  skipRows: number
}

/**
 * A transform applied to a single field path.
 *
 * Transforms run in order. A field may carry several; the last one wins.
 */
export type Transform =
  | { kind: 'trim'; mode: 'both' | 'start' | 'end' }
  | { kind: 'case'; mode: 'upper' | 'lower' | 'title' }
  | { kind: 'number'; decimals: number; thousands: boolean; prefix?: string; suffix?: string }
  | { kind: 'date'; format: string }
  | { kind: 'template'; template: string }

export interface TransformRule {
  id: string
  /** Dot path of the field this transform applies to. */
  path: string
  transform: Transform
}

export interface SourceConfig {
  id: string
  kind: SourceKind
  name: string
  /**
   * The namespace this source's fields live under.
   *
   * A project can read from several sources at once — a driver list, the
   * standings, the track — and each one keeps its fields apart. A field's
   * path is the key followed by the path inside the source, so
   * `drivers.full_name` and `standings.position` never collide.
   */
  key: string
  http?: HttpConfig
  selectors?: SelectorRule[]
  patterns?: TextPattern[]
  csv?: CsvConfig
  /**
   * For `file` sources: the filename inside the Scriptable app's iCloud folder.
   * For `text` sources that read a local file, the same mechanism is used.
   */
  fileName?: string
  mimeType?: string
  transforms: TransformRule[]
  /** How long the server may cache a fetch of this source. 0 disables caching. */
  cacheTtlSeconds: number
  /** Server-side cache bypass, useful while iterating on a source. */
  noCache: boolean
}

export const DEFAULT_SOURCE: SourceConfig = {
  id: 'source_default',
  kind: 'rest',
  name: 'New source',
  key: 'source',
  http: {
    url: '',
    method: 'GET',
    headers: [],
  },
  transforms: [],
  cacheTtlSeconds: 300,
  noCache: false,
}

/** Field paths are dot-separated, with array indices written as `items.0.name`. */
export function pathToParts(path: string): string[] {
  return path.split('.').filter((part) => part.length > 0)
}

export function partsToPath(parts: string[]): string {
  return parts.join('.')
}

export function childPath(parent: string, key: string | number): string {
  return parent ? `${parent}.${key}` : String(key)
}

/**
 * A namespace key for a source.
 *
 * The key is what appears in a field path, so it is kept short and lowercase.
 */
export function toSourceKey(name: string, taken: string[] = []): string {
  const base =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || 'source'

  if (!taken.includes(base)) return base

  let index = 2
  while (taken.includes(`${base}_${index}`)) index += 1
  return `${base}_${index}`
}
