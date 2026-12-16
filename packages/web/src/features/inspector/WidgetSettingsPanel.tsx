/**
 * Widget settings.
 *
 * Shown in the inspector when no element is selected — the settings that
 * apply to the whole widget rather than to one element.
 */

import type { WidgetSize, WidgetTheme } from '@scriptetl/shared'

import { Field, FieldGroup, Select, TextInput } from '../../components/ui'
import './ElementInspector.css'

export interface WidgetSettingsPanelProps {
  size: WidgetSize
  theme: WidgetTheme
  margin: number
  onChange: (patch: { size?: WidgetSize; theme?: WidgetTheme; margin?: number }) => void
}

export function WidgetSettingsPanel({ size, theme, margin, onChange }: WidgetSettingsPanelProps) {
  return (
    <div className="inspector">
      <div className="inspector__header">
        <span className="inspector__type">Widget</span>
      </div>

      <FieldGroup title="Layout">
        <Field label="Size">
          <Select
            value={size}
            options={[
              { value: 'small', label: 'Small (158 × 158)' },
              { value: 'medium', label: 'Medium (338 × 158)' },
              { value: 'large', label: 'Large (338 × 338)' },
            ]}
            onChange={(event) => onChange({ size: event.target.value as WidgetSize })}
          />
        </Field>

        <Field label="Appearance">
          <Select
            value={theme}
            options={[
              { value: 'auto', label: 'Follow device' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
            onChange={(event) => onChange({ theme: event.target.value as WidgetTheme })}
          />
        </Field>

        <Field label="Margin" hint="Padding around the widget, in points.">
          <TextInput
            type="number"
            min={0}
            max={40}
            value={margin}
            onChange={(event) =>
              onChange({ margin: Math.max(0, Number.parseInt(event.target.value, 10) || 0) })
            }
          />
        </Field>
      </FieldGroup>
    </div>
  )
}
