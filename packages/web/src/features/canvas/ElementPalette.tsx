/**
 * The element palette.
 *
 * Adds the elements that are not bound to data: literal text, an image, a
 * spacer, a divider, and the two container types.
 */

import { CHART_ACTIONS, PALETTE_ACTIONS, type PaletteAction } from './element-factory.js'
import './ElementPalette.css'

export function ElementPalette({ onAdd }: { onAdd: (action: PaletteAction) => void }) {
  return (
    <div className="element-palette">
      <span className="element-palette__label">Add</span>
      {PALETTE_ACTIONS.map((item) => (
        <button
          key={item.action}
          type="button"
          className="element-palette__button"
          onClick={() => onAdd(item.action)}
          title={`Add ${item.label}`}
          aria-label={`Add ${item.label}`}
        >
          {item.icon}
        </button>
      ))}

      <span className="element-palette__separator" aria-hidden />

      {CHART_ACTIONS.map((item) => (
        <button
          key={item.action}
          type="button"
          className="element-palette__button"
          onClick={() => onAdd(item.action)}
          title={`Add ${item.label}`}
          aria-label={`Add ${item.label}`}
        >
          {item.icon}
        </button>
      ))}
    </div>
  )
}
