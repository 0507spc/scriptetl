import { WIDGET_SIZES, type WidgetSize } from '@scriptetl/shared'

/**
 * A frame that mimics an iOS home-screen widget, so the canvas preview reads
 * at roughly the size it will actually appear on the device.
 */
export function WidgetFrame({
  size,
  theme,
  children,
}: {
  size: WidgetSize
  theme: 'light' | 'dark'
  children: React.ReactNode
}) {
  const dims = WIDGET_SIZES[size]
  // Cap the on-screen scale so large widgets stay inside the viewport.
  const scale = Math.min(1, 340 / dims.width)

  return (
    <div
      className="widget-frame"
      style={{ width: dims.width * scale, height: dims.height * scale }}
    >
      <div
        className={`widget-frame__surface widget-frame__surface--${theme}`}
        style={{
          width: dims.width * scale,
          height: dims.height * scale,
          borderRadius: 22 * scale,
        }}
      >
        {children}
      </div>
    </div>
  )
}
