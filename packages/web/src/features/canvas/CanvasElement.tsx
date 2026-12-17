import type { ChartElement, ElementNode, FieldNode, TableElement } from '@scriptetl/shared'
import { useMemo, useState } from 'react'

import {
  IconArrowDown,
  IconArrowUp,
  IconCopy,
  IconGrip,
  IconPlus,
  IconTrash,
} from '../../components/icons'
import { useDnd } from './dnd/dnd-context'
import { renderNode } from './element-renderer'
import { CHART_ACTIONS, PALETTE_ACTIONS, type PaletteAction } from './element-factory.js'
import './CanvasElement.css'

export interface CanvasElementProps {
  node: ElementNode
  selected: boolean
  /** Values keyed by field path, used to fill data-bound elements. */
  values: Record<string, string>
  fields: FieldNode[]
  onSelect: (id: string) => void
  onDelete: (id: string) => void
  onDuplicate: (id: string) => void
  /** Move the element one slot up (-1) or down (+1) within its parent. */
  onMoveBy?: (id: string, delta: number) => void
  /** The list of records a chart plots. */
  records?: unknown[]
  /** Pick the records for each chart or table. */
  recordsFor?: (node: ChartElement | TableElement) => unknown[]
  /** Add an element inside this one, when it is a container. */
  onAddChild?: (containerId: string, action: PaletteAction) => void
  children?: React.ReactNode
}

export function CanvasElement({
  node,
  selected,
  values,
  fields,
  onSelect,
  onDelete,
  onDuplicate,
  onMoveBy,
  records = [],
  recordsFor,
  onAddChild,
  children,
}: CanvasElementProps) {
  const { startDrag } = useDnd()
  const [menuOpen, setMenuOpen] = useState(false)

  const label = useMemo(() => describe(node), [node])

  return (
    <div
      className={`canvas-element ${selected ? 'is-selected' : ''}`}
      role="treeitem"
      aria-selected={selected}
      onPointerDown={(event) => {
        if ((event.target as HTMLElement).closest('.canvas-element__action')) return
        event.stopPropagation()
        onSelect(node.id)
      }}
    >
      <div className="canvas-element__toolbar">
        <button
          type="button"
          className="canvas-element__action canvas-element__grip"
          aria-label={`Move ${label}`}
          title="Drag to move"
          onPointerDown={(event) => {
            event.stopPropagation()
            startDrag({ kind: 'element', id: node.id }, event)
          }}
        >
          <IconGrip size={14} />
        </button>
        {node.type === 'container' && onAddChild ? (
          <div className="canvas-element__add">
            <button
              type="button"
              className="canvas-element__action"
              aria-label={`Add an element to this ${node.axis === 'vertical' ? 'stack' : 'row'}`}
              title="Add to this stack"
              onClick={(event) => {
                event.stopPropagation()
                setMenuOpen((open) => !open)
              }}
            >
              <IconPlus size={13} />
            </button>

            {menuOpen ? (
              <div className="canvas-element__menu" role="menu">
                {[...PALETTE_ACTIONS, ...CHART_ACTIONS].map((item) => (
                  <button
                    key={item.action}
                    type="button"
                    role="menuitem"
                    onClick={(event) => {
                      event.stopPropagation()
                      onAddChild(node.id, item.action)
                      setMenuOpen(false)
                    }}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {onMoveBy ? (
          <>
            <button
              type="button"
              className="canvas-element__action"
              aria-label={`Move ${label} up`}
              title="Move up"
              onClick={(event) => {
                event.stopPropagation()
                onMoveBy(node.id, -1)
              }}
            >
              <IconArrowUp size={13} />
            </button>
            <button
              type="button"
              className="canvas-element__action"
              aria-label={`Move ${label} down`}
              title="Move down"
              onClick={(event) => {
                event.stopPropagation()
                onMoveBy(node.id, 1)
              }}
            >
              <IconArrowDown size={13} />
            </button>
          </>
        ) : null}
        <button
          type="button"
          className="canvas-element__action"
          aria-label={`Duplicate ${label}`}
          title="Duplicate"
          onClick={(event) => {
            event.stopPropagation()
            onDuplicate(node.id)
          }}
        >
          <IconCopy size={13} />
        </button>
        <button
          type="button"
          className="canvas-element__action canvas-element__action--danger"
          aria-label={`Delete ${label}`}
          title="Delete"
          onClick={(event) => {
            event.stopPropagation()
            onDelete(node.id)
          }}
        >
          <IconTrash size={13} />
        </button>
      </div>

      <div className="canvas-element__body">
        {node.type === 'container' ? (
          <div className="canvas-element__stack">
            <span className="canvas-element__stack-label">
              {node.axis === 'vertical' ? 'VStack' : 'HStack'}
            </span>
            {children ?? renderNode(node, values, fields, records, recordsFor)}
          </div>
        ) : (
          (children ?? renderNode(node, values, fields, records, recordsFor))
        )}
      </div>
    </div>
  )
}

function describe(node: ElementNode): string {
  switch (node.type) {
    case 'text':
      if (node.content.kind === 'field') return node.content.path
      if (node.content.kind === 'literal' && node.content.value) return node.content.value
      return 'text'
    case 'image':
      return node.urlFromField ?? node.url ?? 'image'
    case 'spacer':
      return 'spacer'
    case 'divider':
      return 'divider'
    case 'chart':
      return node.kind === 'bar' ? 'Bar chart' : node.kind === 'line' ? 'Line chart' : 'Heatmap'
    case 'table':
      return 'Table'
    case 'container':
      return node.axis === 'vertical' ? 'stack' : 'row'
  }
}
