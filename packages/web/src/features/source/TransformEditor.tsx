/**
 * The transform editor.
 *
 * Transforms reshape a field before it reaches the canvas — trimming a title,
 * formatting a number, or combining several fields into one sentence.
 */

import type { FieldNode, Transform, TransformRule } from '@scriptetl/shared'
import { createId } from '@scriptetl/shared'
import { useMemo } from 'react'

import { defaultTransform } from './transform-defaults'

import { IconPlus, IconTrash } from '../../components/icons'
import { Button, Field, Select, TextInput } from '../../components/ui'
import { FieldPathPicker } from '../fields/FieldPathPicker'
import { fieldOptions } from '../fields/field-options'
import './TransformEditor.css'

const KIND_OPTIONS: Array<{ value: Transform['kind']; label: string }> = [
  { value: 'trim', label: 'Trim spaces' },
  { value: 'case', label: 'Change case' },
  { value: 'number', label: 'Format number' },
  { value: 'date', label: 'Format date' },
  { value: 'template', label: 'Template' },
]

export interface TransformEditorProps {
  rules: TransformRule[]
  fields: FieldNode[]
  onChange: (rules: TransformRule[]) => void
}

export function TransformEditor({ rules, fields, onChange }: TransformEditorProps) {
  // The first field of the current data, used as the default target.
  const firstPath = useMemo(() => fieldOptions(fields)[0]?.value ?? '', [fields])

  const update = (id: string, patch: Partial<TransformRule>) => {
    onChange(rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)))
  }

  const updateTransform = (id: string, transform: Transform) => {
    onChange(rules.map((rule) => (rule.id === id ? { ...rule, transform } : rule)))
  }

  return (
    <div className="transform-editor">
      {rules.length === 0 ? (
        <p className="transform-editor__empty">
          No transforms yet. Transforms reshape a field before it reaches the canvas.
        </p>
      ) : null}

      {rules.map((rule) => (
        <div className="transform-editor__rule" key={rule.id}>
          <div className="transform-editor__rule-head">
            <Select
              value={rule.transform.kind}
              options={KIND_OPTIONS}
              onChange={(event) =>
                updateTransform(rule.id, defaultTransform(event.target.value as Transform['kind']))
              }
            />
            <button
              type="button"
              className="transform-editor__remove"
              aria-label="Remove transform"
              onClick={() => onChange(rules.filter((item) => item.id !== rule.id))}
            >
              <IconTrash size={15} />
            </button>
          </div>

          <Field label="Field">
            <FieldPathPicker
              value={rule.path}
              fields={fields}
              onChange={(path) => update(rule.id, { path })}
              placeholder="user.name"
              name="Field to transform"
            />
          </Field>

          <TransformOptions
            transform={rule.transform}
            onChange={(next) => updateTransform(rule.id, next)}
          />
        </div>
      ))}

      <Button
        variant="tinted"
        size="sm"
        icon={<IconPlus size={14} />}
        onClick={() =>
          onChange([
            ...rules,
            {
              id: createId('tr'),
              path: firstPath,
              transform: defaultTransform('trim'),
            },
          ])
        }
      >
        Add transform
      </Button>
    </div>
  )
}

function TransformOptions({
  transform,
  onChange,
}: {
  transform: Transform
  onChange: (next: Transform) => void
}) {
  switch (transform.kind) {
    case 'trim':
      return (
        <Field label="Mode">
          <Select
            value={transform.mode}
            options={[
              { value: 'both', label: 'Both ends' },
              { value: 'start', label: 'Start only' },
              { value: 'end', label: 'End only' },
            ]}
            onChange={(event) =>
              onChange({ ...transform, mode: event.target.value as 'both' | 'start' | 'end' })
            }
          />
        </Field>
      )

    case 'case':
      return (
        <Field label="Mode">
          <Select
            value={transform.mode}
            options={[
              { value: 'upper', label: 'UPPERCASE' },
              { value: 'lower', label: 'lowercase' },
              { value: 'title', label: 'Title Case' },
            ]}
            onChange={(event) =>
              onChange({ ...transform, mode: event.target.value as 'upper' | 'lower' | 'title' })
            }
          />
        </Field>
      )

    case 'number':
      return (
        <>
          <Field label="Decimals">
            <TextInput
              type="number"
              min={0}
              max={10}
              value={transform.decimals}
              onChange={(event) =>
                onChange({
                  ...transform,
                  decimals: Math.max(0, Math.min(10, Number.parseInt(event.target.value, 10) || 0)),
                })
              }
            />
          </Field>
          <Field inline label="Thousands separator">
            <input
              type="checkbox"
              checked={transform.thousands}
              onChange={(event) => onChange({ ...transform, thousands: event.target.checked })}
              aria-label="Thousands separator"
            />
          </Field>
          <div className="transform-editor__pair">
            <Field label="Prefix">
              <TextInput
                value={transform.prefix ?? ''}
                onChange={(event) => onChange({ ...transform, prefix: event.target.value })}
              />
            </Field>
            <Field label="Suffix">
              <TextInput
                value={transform.suffix ?? ''}
                onChange={(event) => onChange({ ...transform, suffix: event.target.value })}
              />
            </Field>
          </div>
        </>
      )

    case 'date':
      return (
        <Field label="Format" hint="Tokens: YYYY, MM, DD, HH, mm, ss, MMM, ddd">
          <TextInput
            value={transform.format}
            placeholder="DD MMM YYYY"
            onChange={(event) => onChange({ ...transform, format: event.target.value })}
            spellCheck={false}
          />
        </Field>
      )

    case 'template':
      return (
        <Field label="Template" hint="Use {{field.path}} to pull in other values.">
          <TextInput
            value={transform.template}
            placeholder="Hi {{user.name}}, {{user.city}}"
            onChange={(event) => onChange({ ...transform, template: event.target.value })}
            spellCheck={false}
          />
        </Field>
      )
  }
}
