import { useDnd } from './dnd-context'
import './DragOverlay.css'

/**
 * The floating ghost that follows the pointer while dragging.
 * It uses `position: fixed` so it is unaffected by the canvas scroll.
 */
export function DragOverlay() {
  const { payload, pointer } = useDnd()
  if (!payload) return null

  const label = payload.kind === 'field' ? payload.label : 'Element'

  return (
    <div
      className="drag-overlay"
      style={{ left: `${pointer.x}px`, top: `${pointer.y}px` }}
      aria-hidden
    >
      <span className="drag-overlay__chip">{label}</span>
    </div>
  )
}
