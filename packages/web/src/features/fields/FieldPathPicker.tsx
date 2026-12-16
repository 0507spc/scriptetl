/**
 * A picker for the field an element is bound to.
 *
 * Choosing from the tree is easier than typing a dotted path, and it cannot
 * be misspelled. A path that is not in the current data is still offered, so
 * a rule written before the source ran is not lost.
 */

import type { FieldNode } from '@scriptetl/shared'
import { useMemo } from 'react'

import { Select, TextInput } from '../../components/ui'
import { fieldOptions, imageFieldOptions } from './field-options'
import './FieldPathPicker.css'

export interface FieldPathPickerProps {
  value: string
  fields: FieldNode[]
  onChange: (path: string) => void
  placeholder?: string
  /** Only offer fields that hold an image URL. */
  imagesOnly?: boolean
  /** Label for the option that is not in the current data. */
  unknownLabel?: string
  /** Accessible name for the control. */
  name?: string
}

export function FieldPathPicker({
  value,
  fields,
  onChange,
  placeholder = 'field.path',
  imagesOnly = false,
  unknownLabel = 'Not in the current data',
  name = 'Field',
}: FieldPathPickerProps) {
  const available = useMemo(
    () => (imagesOnly ? imageFieldOptions(fields) : fieldOptions(fields)),
    [fields, imagesOnly],
  )

  // With no data at all there is nothing to pick from, so the path is typed.
  if (available.length === 0) {
    return (
      <TextInput
        value={value}
        aria-label={name}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        spellCheck={false}
        autoCapitalize="none"
        autoCorrect="off"
      />
    )
  }

  // Keep a path that is not in the data — it may be right, and the source
  // may simply not have been run yet.
  const options =
    value && !available.some((option) => option.value === value)
      ? [{ value, label: `${value} — ${unknownLabel}` }, ...available]
      : available

  return (
    <Select
      value={value}
      options={options}
      aria-label={name}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}
