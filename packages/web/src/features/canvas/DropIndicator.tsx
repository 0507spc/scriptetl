import { useCallback, useRef } from 'react'

import { useDnd, zoneKey } from './dnd/dnd-context'
import type { DropZone } from './dnd/dnd-context'

/**
 * The line that appears between elements to show where a dragged element will
 * land. It is also the hit target used to resolve the drop zone.
 */
export function DropIndicator({ zone }: { zone: DropZone }) {
  const { activeZone, registerZone } = useDnd()
  const ref = useRef<HTMLDivElement | null>(null)

  const key = zoneKey(zone)
  const isActive =
    activeZone !== null &&
    activeZone.containerId === zone.containerId &&
    activeZone.index === zone.index

  const setRef = useCallback(
    (element: HTMLDivElement | null) => {
      ref.current = element
      registerZone(key, element)
    },
    [key, registerZone],
  )

  return <div className={`canvas__drop ${isActive ? 'is-active' : ''}`} ref={setRef} aria-hidden />
}
