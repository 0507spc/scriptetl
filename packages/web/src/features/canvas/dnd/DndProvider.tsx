import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { DndContext, parseZoneKey } from './dnd-context'
import type { DragPayload, DropZone } from './dnd-context'

/**
 * Pointer-based drag and drop.
 *
 * Pointer events are used instead of the HTML5 drag API so the same code
 * works with a mouse, a trackpad, and a finger. Drop indicators register
 * themselves and are hit-tested geometrically, which keeps nested containers
 * predictable.
 */
export function DndProvider({
  children,
  onDrop,
}: {
  children: ReactNode
  onDrop: (payload: DragPayload, zone: DropZone) => void
}) {
  const [payload, setPayload] = useState<DragPayload | null>(null)
  const [activeZone, setActiveZone] = useState<DropZone | null>(null)
  const [pointer, setPointer] = useState({ x: 0, y: 0 })

  const zoneElements = useRef(new Map<string, HTMLElement>())
  const dropHandler = useRef(onDrop)
  dropHandler.current = onDrop

  const registerZone = useCallback((key: string, element: HTMLElement | null) => {
    if (element) zoneElements.current.set(key, element)
    else zoneElements.current.delete(key)
  }, [])

  /**
   * Find the drop zone under the pointer. Zones that contain the pointer win;
   * otherwise the nearest horizontally-overlapping zone is used.
   */
  const resolveZone = useCallback((x: number, y: number): DropZone | null => {
    let containing: { zone: DropZone; area: number } | null = null
    let nearest: { zone: DropZone; distance: number } | null = null

    for (const [key, element] of zoneElements.current) {
      const rect = element.getBoundingClientRect()
      const overlapsX = x >= rect.left - 4 && x <= rect.right + 4

      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
        const area = rect.width * rect.height
        if (!containing || area < containing.area) {
          containing = { zone: parseZoneKey(key), area }
        }
        continue
      }

      if (!overlapsX) continue

      const distance = y < rect.top ? rect.top - y : y - rect.bottom
      if (!nearest || distance < nearest.distance) {
        nearest = { zone: parseZoneKey(key), distance }
      }
    }

    if (containing) return containing.zone
    if (nearest && nearest.distance < 48) return nearest.zone
    return null
  }, [])

  const endDrag = useCallback(() => {
    setPayload(null)
    setActiveZone(null)
    zoneElements.current.clear()
  }, [])

  useEffect(() => {
    if (!payload) return

    const onMove = (event: PointerEvent) => {
      event.preventDefault()
      setPointer({ x: event.clientX, y: event.clientY })
      setActiveZone(resolveZone(event.clientX, event.clientY))
    }

    const onUp = (event: PointerEvent) => {
      const zone = resolveZone(event.clientX, event.clientY)
      if (zone) dropHandler.current(payload, zone)
      endDrag()
    }

    const onCancel = () => endDrag()

    document.addEventListener('pointermove', onMove, { passive: false })
    document.addEventListener('pointerup', onUp)
    document.addEventListener('pointercancel', onCancel)

    return () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', onCancel)
    }
  }, [payload, resolveZone, endDrag])

  const startDrag = useCallback((next: DragPayload, event: React.PointerEvent) => {
    event.preventDefault()
    setPointer({ x: event.clientX, y: event.clientY })
    setPayload(next)
  }, [])

  const value = useMemo(
    () => ({ payload, activeZone, pointer, startDrag, registerZone, onDrop: dropHandler.current }),
    [payload, activeZone, pointer, startDrag, registerZone],
  )

  return <DndContext.Provider value={value}>{children}</DndContext.Provider>
}
