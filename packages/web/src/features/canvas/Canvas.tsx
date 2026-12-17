import type { ChartElement, TableElement } from '@scriptetl/shared'
import { walkElements, type ElementNode, type FieldNode } from '@scriptetl/shared'
import { Fragment, useMemo } from 'react'

import { CanvasElement } from './CanvasElement'
import { DropIndicator } from './DropIndicator'
import type { PaletteAction } from './element-factory.js'
import './Canvas.css'

export interface CanvasProps {
  elements: ElementNode[]
  selectedId: string | null
  values: Record<string, string>
  fields: FieldNode[]
  onSelect: (id: string | null) => void
  onDelete: (id: string) => void
  onDuplicate: (id: string) => void
  onBackgroundClick: () => void
  /** Move the selected element one slot up or down within its parent. */
  onMoveBy?: (id: string, delta: number) => void
  /** The list of records a chart plots. */
  records?: unknown[]
  /** Pick the records for each chart or table. */
  recordsFor?: (node: ChartElement | TableElement) => unknown[]
  /** Add an element inside a container. */
  onAddChild?: (containerId: string, action: PaletteAction) => void
}

/**
 * The widget canvas.
 *
 * Renders the element tree the way the generated widget will look, with drop
 * targets between every element so elements can be reordered or nested.
 */
export function Canvas({
  elements,
  selectedId,
  values,
  fields,
  onSelect,
  onDelete,
  onDuplicate,
  onBackgroundClick,
  onMoveBy,
  records = [],
  recordsFor,
  onAddChild,
}: CanvasProps) {
  // A flat, depth-first list of the elements, used for keyboard navigation.
  const order = useMemo(() => {
    const list: ElementNode[] = []
    walkElements(elements, (node) => list.push(node))
    return list
  }, [elements])

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (order.length === 0) return

    const currentIndex = order.findIndex((node) => node.id === selectedId)

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const delta = event.key === 'ArrowDown' ? 1 : -1

      if (event.altKey) {
        if (selectedId && onMoveBy) onMoveBy(selectedId, delta)
        return
      }

      const nextIndex =
        currentIndex === -1 ? 0 : Math.max(0, Math.min(order.length - 1, currentIndex + delta))
      const next = order[nextIndex]
      if (next) onSelect(next.id)
      return
    }

    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      const next = event.key === 'Home' ? order[0] : order[order.length - 1]
      if (next) onSelect(next.id)
      return
    }

    if (event.key === 'Escape') {
      onBackgroundClick()
    }
  }

  return (
    <div
      className="canvas"
      role="tree"
      aria-label="Widget canvas"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onBackgroundClick()
      }}
    >
      <Stack
        nodes={elements}
        containerId={null}
        depth={0}
        selectedId={selectedId}
        values={values}
        fields={fields}
        onSelect={onSelect}
        onDelete={onDelete}
        onDuplicate={onDuplicate}
        onMoveBy={onMoveBy}
        records={records}
        recordsFor={recordsFor}
        onAddChild={onAddChild}
      />
    </div>
  )
}

interface StackProps {
  nodes: ElementNode[]
  containerId: string | null
  depth: number
  selectedId: string | null
  values: Record<string, string>
  fields: FieldNode[]
  onSelect: (id: string | null) => void
  onDelete: (id: string) => void
  onDuplicate: (id: string) => void
  onMoveBy?: (id: string, delta: number) => void
  records?: unknown[]
  recordsFor?: (node: ChartElement | TableElement) => unknown[]
  onAddChild?: (containerId: string, action: PaletteAction) => void
}

function Stack({
  nodes,
  containerId,
  depth,
  selectedId,
  values,
  fields,
  onSelect,
  onDelete,
  onDuplicate,
  onMoveBy,
  records = [],
  recordsFor,
  onAddChild,
}: StackProps) {
  return (
    <>
      {nodes.map((node, index) => (
        <Fragment key={node.id}>
          <DropIndicator zone={{ containerId, index }} />
          <CanvasElement
            node={node}
            selected={selectedId === node.id}
            values={values}
            fields={fields}
            onSelect={onSelect}
            onDelete={onDelete}
            onDuplicate={onDuplicate}
            onMoveBy={onMoveBy}
            records={records}
            recordsFor={recordsFor}
            onAddChild={onAddChild}
          >
            {node.type === 'container' ? (
              <Stack
                nodes={node.children}
                containerId={node.id}
                depth={depth + 1}
                selectedId={selectedId}
                values={values}
                fields={fields}
                onSelect={onSelect}
                onDelete={onDelete}
                onDuplicate={onDuplicate}
                onMoveBy={onMoveBy}
                records={records}
                recordsFor={recordsFor}
                onAddChild={onAddChild}
              />
            ) : undefined}
          </CanvasElement>
        </Fragment>
      ))}
      <DropIndicator zone={{ containerId, index: nodes.length }} />
    </>
  )
}
