/**
 * The field tree.
 *
 * After a source is fetched and parsed, it is flattened into a tree of
 * `FieldNode`s. The editor renders this tree so the user can see exactly what
 * data is available and drag it onto the canvas.
 */

export type FieldKind = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null' | 'image'

export interface FieldNode {
  /** Dot path used to bind an element to this field. */
  path: string
  /** Human-friendly label — the last path segment, prettified. */
  label: string
  kind: FieldKind
  /** Concrete runtime type of the value, e.g. `string`, `number`. */
  type: string
  /** A short preview of the value, safe to display. */
  sample: string
  /** Child fields, for objects and arrays. */
  children?: FieldNode[]
  /** Number of entries, for arrays and tabular sources. */
  count?: number
  /** True when the value is an image URL and can be bound to an Image element. */
  imageLike?: boolean
}

/**
 * The result of a source run.
 *
 * A payload that is a list is merged into a single *primary record* — the
 * union of its keys — because that is what a widget shows. Field paths are
 * relative to that record, which is also how the generated script reads them.
 */
export interface SourceResult {
  /** The parsed payload, before the records were merged or transformed. */
  raw: unknown
  /**
   * The payload as a list of records. A list payload is used as-is; an object
   * becomes a single record. This is what a chart plots.
   */
  records: unknown[]
  /** The primary record after transforms have been applied. */
  transformed: unknown
  /** Fields available after transforms. */
  fields: FieldNode[]
  /** Number of records in the payload, before they were merged. */
  recordCount: number
  /** Where the data came from, for display in the inspector. */
  meta: SourceResultMeta
}

export interface SourceResultMeta {
  url?: string
  status?: number
  contentType?: string
  /** True when the fetch proxy answered from its cache. */
  fromCache?: boolean
  fetchedAt: string
  /** Non-fatal problems encountered while parsing. */
  warnings: string[]
  durationMs: number
}
