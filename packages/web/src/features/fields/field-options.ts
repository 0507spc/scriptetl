/**
 * Turning the field tree into options for a picker.
 */

import type { FieldNode } from '@scriptetl/shared'

/**
 * The label shown for a field.
 *
 * A top-level field is labelled by its name; a nested one also shows its
 * path, because two fields can share a name.
 */
function optionLabel(field: FieldNode): string {
  return field.path.includes('.') ? `${field.label} (${field.path})` : field.label
}

/** Every field in the tree that holds a value, depth first. */
function leaves(fields: FieldNode[]): FieldNode[] {
  const found: FieldNode[] = []

  const visit = (nodes: FieldNode[]) => {
    for (const node of nodes) {
      if (node.kind !== 'object' && node.kind !== 'array') {
        found.push(node)
        continue
      }
      if (node.children) visit(node.children)
    }
  }

  visit(fields)
  return found
}

/** Every field that holds a value, as picker options. */
export function fieldOptions(fields: FieldNode[]): Array<{ value: string; label: string }> {
  return leaves(fields).map((field) => ({ value: field.path, label: optionLabel(field) }))
}

/** The fields that hold an image URL, as picker options. */
export function imageFieldOptions(fields: FieldNode[]): Array<{ value: string; label: string }> {
  return leaves(fields)
    .filter((field) => field.imageLike)
    .map((field) => ({ value: field.path, label: optionLabel(field) }))
}

function stripPrefix(path: string, prefix: string): string {
  if (!prefix) return path
  if (path === prefix) return ''
  return path.startsWith(`${prefix}.`) ? path.slice(prefix.length + 1) : path
}

function stripNodes(nodes: FieldNode[], prefix: string): FieldNode[] {
  return nodes.map((node) => ({
    ...node,
    path: stripPrefix(node.path, prefix),
    ...(node.children ? { children: stripNodes(node.children, prefix) } : {}),
  }))
}

function findNode(nodes: FieldNode[], path: string): FieldNode | null {
  for (const node of nodes) {
    if (node.path === path) return node
    if (node.children) {
      const found = findNode(node.children, path)
      if (found) return found
    }
  }
  return null
}

/**
 * The fields of one source, with the source's namespace removed.
 *
 * Chart records and table cells are read from the source's own records, not
 * the combined namespaced record, so their field paths must not start with the
 * source key. A plain field list (for example in tests) is returned unchanged.
 */
export function sourceFieldNodes(fields: FieldNode[], sourceKey: string): FieldNode[] {
  if (!sourceKey) return fields

  const branch = fields.find(
    (field) => field.path === sourceKey && (field.kind === 'object' || field.kind === 'array'),
  )
  if (branch) return stripNodes(branch.children ?? [], sourceKey)

  const prefixed = fields.filter((field) => field.path.startsWith(`${sourceKey}.`))
  if (prefixed.length > 0) return stripNodes(prefixed, sourceKey)

  return fields
}

/** Field options relative to one source's records. */
export function sourceFieldOptions(
  fields: FieldNode[],
  sourceKey: string,
): Array<{ value: string; label: string }> {
  return fieldOptions(sourceFieldNodes(fields, sourceKey))
}

/** Array fields of a source, as options for choosing a list of records. */
export function arrayFieldOptions(
  fields: FieldNode[],
  sourceKey: string,
): Array<{ value: string; label: string }> {
  const found: FieldNode[] = []

  const visit = (nodes: FieldNode[]) => {
    for (const node of nodes) {
      if (node.kind === 'array' && node.path) found.push(node)
      if (node.children) visit(node.children)
    }
  }

  visit(sourceFieldNodes(fields, sourceKey))
  return found.map((field) => ({ value: field.path, label: optionLabel(field) }))
}

/**
 * The fields within each record of the chosen list.
 *
 * When a nested array is the record list, the item fields are already nested
 * under it in the tree; strip that prefix so they read relative to a record.
 */
export function recordFieldNodes(
  fields: FieldNode[],
  sourceKey: string,
  recordsField: string,
): FieldNode[] {
  let nodes = sourceFieldNodes(fields, sourceKey)

  if (recordsField) {
    const relative = stripPrefix(recordsField, sourceKey)
    const list = findNode(nodes, relative) ?? findNode(nodes, recordsField)
    if (list?.children) nodes = stripNodes(list.children, list.path)
  }

  return nodes
}

/** Field options within each record of the chosen list. */
export function recordFieldOptions(
  fields: FieldNode[],
  sourceKey: string,
  recordsField: string,
): Array<{ value: string; label: string }> {
  return fieldOptions(recordFieldNodes(fields, sourceKey, recordsField))
}
