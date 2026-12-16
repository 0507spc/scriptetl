import type { FieldNode } from '@scriptetl/shared'

/**
 * Filter the tree by label or path. Branches that contain a match are kept.
 */
export function filterFields(fields: FieldNode[], query: string): FieldNode[] {
  const trimmed = query.trim().toLowerCase()
  if (trimmed === '') return fields

  const filter = (nodes: FieldNode[]): FieldNode[] => {
    const result: FieldNode[] = []
    for (const node of nodes) {
      const matches =
        node.label.toLowerCase().includes(trimmed) || node.path.toLowerCase().includes(trimmed)
      const children = node.children ? filter(node.children) : []
      if (matches || children.length > 0) {
        result.push({ ...node, ...(children.length > 0 ? { children } : {}) })
      }
    }
    return result
  }

  return filter(fields)
}
