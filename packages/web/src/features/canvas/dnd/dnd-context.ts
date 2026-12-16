import { createContext, useContext } from 'react'

/**
 * What is being dragged.
 *
 * `field` drags a new element in from the data palette; `element` moves an
 * element that is already on the canvas.
 */
export type DragPayload =
  | {
      kind: 'field'
      path: string
      label: string
      /** True when the field holds an image URL, so it becomes an image element. */
      imageLike?: boolean
    }
  | { kind: 'element'; id: string }

/** Where a drop would land. `containerId` of `null` means the root stack. */
export interface DropZone {
  containerId: string | null
  index: number
}

export interface DndContextValue {
  payload: DragPayload | null
  activeZone: DropZone | null
  /** Pointer position of the drag, for the floating ghost. */
  pointer: { x: number; y: number }
  startDrag: (payload: DragPayload, event: React.PointerEvent) => void
  /** Registers a drop indicator element so the zone can be hit-tested. */
  registerZone: (key: string, element: HTMLElement | null) => void
  /** Called when a drag finishes over a valid zone. */
  onDrop: (payload: DragPayload, zone: DropZone) => void
}

export const DndContext = createContext<DndContextValue | null>(null)

export function useDnd(): DndContextValue {
  const context = useContext(DndContext)
  if (!context) throw new Error('useDnd must be used inside a DndProvider')
  return context
}

export function zoneKey(zone: DropZone): string {
  return `${zone.containerId ?? 'root'}::${zone.index}`
}

export function parseZoneKey(key: string): DropZone {
  const separator = key.lastIndexOf('::')
  const container = key.slice(0, separator)
  const index = Number.parseInt(key.slice(separator + 2), 10)
  return { containerId: container === 'root' ? null : container, index }
}
