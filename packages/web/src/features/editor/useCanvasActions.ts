/**
 * Canvas actions.
 *
 * Everything that changes the element tree lives here so the editor page
 * stays declarative.
 */

import type { ElementNode } from '@scriptetl/shared'
import {
  createId,
  createFieldElement,
  findElement,
  detachElement,
  insertElement,
  moveElement,
  moveElementBy,
  removeElement,
  replaceElement,
} from '@scriptetl/shared'
import { useCallback } from 'react'

import { createElement, type PaletteAction } from '../canvas/element-factory.js'
import type { DragPayload, DropZone } from '../canvas/dnd/dnd-context'

export interface CanvasActions {
  onDrop: (payload: DragPayload, zone: DropZone) => void
  onDelete: (id: string) => void
  onDuplicate: (id: string) => void
  onUpdate: (node: ElementNode) => void
  onAdd: (action: PaletteAction) => void
  onInsertField: (path: string, imageLike?: boolean) => void
  /** Move an element one slot up (-1) or down (+1) within its parent. */
  onMoveBy: (id: string, delta: number) => void
  /** Add an element inside a container. */
  onAddChild: (containerId: string, action: PaletteAction) => void
}

export function useCanvasActions(
  elements: ElementNode[],
  setElements: (next: ElementNode[]) => void,
): CanvasActions {
  const onDrop = useCallback(
    (payload: DragPayload, zone: DropZone) => {
      if (payload.kind === 'field') {
        const element = createFieldElement(payload.path, payload.imageLike)
        setElements(insertElement(elements, zone.containerId, zone.index, element))
        return
      }

      setElements(moveElement(elements, payload.id, zone.containerId, zone.index))
    },
    [elements, setElements],
  )

  const onDelete = useCallback(
    (id: string) => {
      setElements(removeElement(elements, id))
    },
    [elements, setElements],
  )

  const onDuplicate = useCallback(
    (id: string) => {
      const { node } = detachElement(elements, id)
      if (!node) return

      const copy = withNewIds(node)
      const parent = findParentContainer(elements, id)
      const index = parent ? parent.index : elements.length
      setElements(insertElement(elements, parent?.containerId ?? null, index + 1, copy))
    },
    [elements, setElements],
  )

  const onUpdate = useCallback(
    (node: ElementNode) => {
      setElements(replaceElement(elements, node.id, () => node))
    },
    [elements, setElements],
  )

  const onAdd = useCallback(
    (action: PaletteAction) => {
      setElements(insertElement(elements, null, elements.length, createElement(action)))
    },
    [elements, setElements],
  )

  const onMoveBy = useCallback(
    (id: string, delta: number) => {
      setElements(moveElementBy(elements, id, delta))
    },
    [elements, setElements],
  )

  const onInsertField = useCallback(
    (path: string, imageLike?: boolean) => {
      const element = createFieldElement(path, imageLike)
      setElements(insertElement(elements, null, elements.length, element))
    },
    [elements, setElements],
  )

  const onAddChild = useCallback(
    (containerId: string, action: PaletteAction) => {
      const element = createElement(action)
      setElements(insertElement(elements, containerId, childCount(elements, containerId), element))
    },
    [elements, setElements],
  )

  return {
    onDrop,
    onDelete,
    onDuplicate,
    onUpdate,
    onAdd,
    onInsertField,
    onMoveBy,
    onAddChild,
  }
}

/** Give a copied element — and all of its descendants — fresh ids. */
function withNewIds(node: ElementNode): ElementNode {
  if (node.type === 'container') {
    return { ...node, id: createId('el'), children: node.children.map(withNewIds) }
  }
  return { ...node, id: createId('el') }
}

/** How many children a container holds. */
function childCount(nodes: ElementNode[], containerId: string): number {
  const parent = findElement(nodes, containerId)?.node
  return parent && parent.type === 'container' ? parent.children.length : 0
}

function findParentContainer(
  elements: ElementNode[],
  id: string,
): { containerId: string | null; index: number } | null {
  const visit = (
    list: ElementNode[],
    containerId: string | null,
  ): { containerId: string | null; index: number } | null => {
    for (let index = 0; index < list.length; index += 1) {
      const node = list[index]
      if (!node) continue
      if (node.id === id) return { containerId, index }
      if (node.type === 'container') {
        const found: { containerId: string | null; index: number } | null = visit(
          node.children,
          node.id,
        )
        if (found) return found
      }
    }
    return null
  }
  return visit(elements, null)
}
