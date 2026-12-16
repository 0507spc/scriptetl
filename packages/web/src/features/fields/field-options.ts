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
