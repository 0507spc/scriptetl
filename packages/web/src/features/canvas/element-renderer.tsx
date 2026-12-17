import type { ChartElement, ElementNode, FieldNode, TableElement } from '@scriptetl/shared'

import { ChartPreview } from '../charts/ChartPreview'
import { TablePreview } from '../tables/TablePreview'
import { CanvasImage } from './CanvasImage'
import { colorValue, containerStyle, textStyle } from './widget-styles'
import './CanvasElement.css'

/** Render a node the way the generated Scriptable code would. */
export function renderNode(
  node: ElementNode,
  values: Record<string, string>,
  fields: FieldNode[],
  records: unknown[] = [],
  recordsFor?: (node: ChartElement | TableElement) => unknown[],
): React.ReactNode {
  switch (node.type) {
    case 'text': {
      const content = resolveContent(node, values)
      return (
        <p className="canvas-text" style={textStyle(node)}>
          {content}
        </p>
      )
    }

    case 'image':
      return <CanvasImage node={node} values={values} />

    case 'chart':
      return <ChartPreview element={node} records={recordsFor ? recordsFor(node) : records} />

    case 'table':
      return <TablePreview element={node} records={recordsFor ? recordsFor(node) : records} />

    case 'spacer':
      return <div className="canvas-spacer" style={spacerStyle(node)} />

    case 'divider':
      return <hr className="canvas-divider" style={{ borderColor: colorValue(node.color) }} />

    case 'container':
      return (
        <div className="canvas-container" style={containerStyle(node)}>
          {node.children.map((child) => (
            <div key={child.id} className="canvas-container__child">
              {renderNode(child, values, fields, records, recordsFor)}
            </div>
          ))}
        </div>
      )
  }
}

function spacerStyle(node: Extract<ElementNode, { type: 'spacer' }>): React.CSSProperties {
  return node.size
    ? { height: `${node.size}px`, flex: '0 0 auto' }
    : { flex: '1 1 auto', minHeight: 8 }
}

/** Resolve a text element's content to a display string. */
export function resolveContent(
  node: Extract<ElementNode, { type: 'text' }>,
  values: Record<string, string>,
): string {
  switch (node.content.kind) {
    case 'literal':
      return node.content.value
    case 'field': {
      const value = values[node.content.path]
      if (value === undefined || value === '') return node.content.fallback ?? '—'
      return value
    }
    case 'template':
      return node.content.value.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (match, path: string) => {
        const value = values[path.trim()]
        return value === undefined ? match : value
      })
  }
}
