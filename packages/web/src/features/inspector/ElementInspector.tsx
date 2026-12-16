/**
 * The element inspector.
 *
 * Edits whichever element is selected on the canvas. Each element type shows
 * only the properties that apply to it.
 */

import type {
  Alignment,
  Axis,
  ColorToken,
  ElementNode,
  FieldNode,
  FontToken,
  FontWeight,
  ImageFit,
  TextAlignment,
} from '@scriptetl/shared'
import { replaceElement } from '@scriptetl/shared'

import { IconTrash } from '../../components/icons'
import {
  Button,
  Field,
  FieldGroup,
  Segmented,
  Select,
  TextInput,
  Toggle,
} from '../../components/ui'
import { FieldPathPicker } from '../fields/FieldPathPicker'
import { ChartControls } from './ChartControls'
import { TableControls } from './TableControls'
import { fieldOptions, imageFieldOptions } from '../fields/field-options'
import './ElementInspector.css'

const FONT_OPTIONS: Array<{ value: FontToken; label: string }> = [
  { value: 'body', label: 'Body' },
  { value: 'caption', label: 'Caption' },
  { value: 'caption2', label: 'Caption 2' },
  { value: 'footnote', label: 'Footnote' },
  { value: 'headline', label: 'Headline' },
  { value: 'subheadline', label: 'Subheadline' },
  { value: 'title1', label: 'Title 1' },
  { value: 'title2', label: 'Title 2' },
  { value: 'title3', label: 'Title 3' },
  { value: 'monospace', label: 'Monospace' },
  { value: 'custom', label: 'Custom' },
]

const WEIGHT_OPTIONS: Array<{ value: FontWeight; label: string }> = [
  { value: 'regular', label: 'Regular' },
  { value: 'medium', label: 'Medium' },
  { value: 'semibold', label: 'Semibold' },
  { value: 'bold', label: 'Bold' },
]

const COLOR_OPTIONS: Array<{ value: ColorToken; label: string }> = [
  { value: 'primary', label: 'Primary' },
  { value: 'secondary', label: 'Secondary' },
  { value: 'tertiary', label: 'Tertiary' },
  { value: 'accent', label: 'Accent' },
  { value: 'success', label: 'Green' },
  { value: 'warning', label: 'Orange' },
  { value: 'danger', label: 'Red' },
  { value: 'label', label: 'Label' },
  { value: 'custom', label: 'Custom' },
]

const ALIGN_OPTIONS: Array<{ value: TextAlignment; label: string }> = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
]

const CONTAINER_ALIGN_OPTIONS: Array<{ value: Alignment; label: string }> = [
  { value: 'start', label: 'Start' },
  { value: 'center', label: 'Center' },
  { value: 'end', label: 'End' },
]

const FIT_OPTIONS: Array<{ value: ImageFit; label: string }> = [
  { value: 'fit', label: 'Fit' },
  { value: 'fill', label: 'Fill' },
  { value: 'stretch', label: 'Stretch' },
]

export interface ElementInspectorProps {
  node: ElementNode
  /** The fields the current source exposes, used to offer image fields. */
  fields?: FieldNode[]
  /** The values those fields currently hold, used for previews. */
  values?: Record<string, string>
  /** The sources the project reads from. */
  sources?: Array<{ key: string; name: string }>
  onChange: (node: ElementNode) => void
  onDelete: (id: string) => void
}

export function ElementInspector({
  node,
  fields = [],
  values = {},
  sources = [],
  onChange,
  onDelete,
}: ElementInspectorProps) {
  const update = (mutate: (current: ElementNode) => ElementNode) => {
    const [updated] = replaceElement([node], node.id, mutate)
    if (updated) onChange(updated)
  }

  return (
    <div className="inspector">
      <div className="inspector__header">
        <span className="inspector__type">{describeType(node)}</span>
        <Button
          variant="danger"
          size="sm"
          icon={<IconTrash size={13} />}
          onClick={() => onDelete(node.id)}
        >
          Delete
        </Button>
      </div>

      {node.type === 'text' ? <TextControls node={node} fields={fields} update={update} /> : null}
      {node.type === 'image' ? (
        <ImageControls node={node} fields={fields} values={values} update={update} />
      ) : null}
      {node.type === 'chart' ? (
        <ChartControls node={node} fields={fields} sources={sources} update={update} />
      ) : null}
      {node.type === 'table' ? (
        <TableControls node={node} fields={fields} sources={sources} update={update} />
      ) : null}
      {node.type === 'container' ? <ContainerControls node={node} update={update} /> : null}
      {node.type === 'spacer' ? <SpacerControls node={node} update={update} /> : null}
      {node.type === 'divider' ? <DividerControls node={node} update={update} /> : null}
    </div>
  )
}

type Update = (mutate: (current: ElementNode) => ElementNode) => void

function TextControls({
  node,
  fields,
  update,
}: {
  node: Extract<ElementNode, { type: 'text' }>
  fields: FieldNode[]
  update: Update
}) {
  const contentKind = node.content.kind
  const templateFields = fieldOptions(fields)

  /** Put a field into the template as a placeholder. */
  const insertIntoTemplate = (path: string) => {
    const current = node.content.kind === 'template' ? node.content.value : ''
    const separator = current && !current.endsWith(' ') ? ' ' : ''
    const next = `${current}${separator}{{${path}}} `

    update((element) =>
      element.type === 'text'
        ? { ...element, content: { kind: 'template', value: next } }
        : element,
    )
  }

  return (
    <>
      <FieldGroup title="Content">
        <Field label="Type">
          <Select
            value={contentKind}
            options={[
              { value: 'literal', label: 'Fixed text' },
              { value: 'field', label: 'Data field' },
              { value: 'template', label: 'Template' },
            ]}
            onChange={(event) => {
              const kind = event.target.value as 'literal' | 'field' | 'template'
              update((current) =>
                current.type === 'text'
                  ? {
                      ...current,
                      content:
                        kind === 'literal'
                          ? { kind: 'literal', value: '' }
                          : kind === 'field'
                            ? { kind: 'field', path: '' }
                            : { kind: 'template', value: '' },
                    }
                  : current,
              )
            }}
          />
        </Field>

        {contentKind === 'literal' ? (
          <Field label="Text">
            <TextInput
              value={node.content.kind === 'literal' ? node.content.value : ''}
              placeholder="Hello"
              onChange={(event) =>
                update((current) =>
                  current.type === 'text'
                    ? { ...current, content: { kind: 'literal', value: event.target.value } }
                    : current,
                )
              }
            />
          </Field>
        ) : null}

        {contentKind === 'field' ? (
          <>
            <Field label="Field path" hint="For example user.name">
              <FieldPathPicker
                value={node.content.kind === 'field' ? node.content.path : ''}
                fields={fields}
                onChange={(path) =>
                  update((current) =>
                    current.type === 'text'
                      ? {
                          ...current,
                          content: { kind: 'field', path },
                          binding: { path },
                        }
                      : current,
                  )
                }
                placeholder="user.name"
                name="Field path"
              />
            </Field>
            <Field label="Fallback" hint="Shown when the field is missing or empty.">
              <TextInput
                value={node.content.kind === 'field' ? (node.content.fallback ?? '') : ''}
                onChange={(event) =>
                  update((current) =>
                    current.type === 'text' && current.content.kind === 'field'
                      ? {
                          ...current,
                          content: { ...current.content, fallback: event.target.value },
                        }
                      : current,
                  )
                }
              />
            </Field>
          </>
        ) : null}

        {contentKind === 'template' ? (
          <>
            <Field label="Template" hint="Use {{field.path}} to insert values.">
              <TextInput
                value={node.content.kind === 'template' ? node.content.value : ''}
                placeholder="Hi {{user.name}}"
                onChange={(event) =>
                  update((current) =>
                    current.type === 'text'
                      ? { ...current, content: { kind: 'template', value: event.target.value } }
                      : current,
                  )
                }
                spellCheck={false}
              />
            </Field>

            {templateFields.length > 0 ? (
              <Field label="Insert a field">
                <div className="inspector__chips">
                  {templateFields.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className="inspector__chip"
                      onClick={() => insertIntoTemplate(option.value)}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </Field>
            ) : null}
          </>
        ) : null}
      </FieldGroup>

      <FieldGroup title="Typography">
        <Field label="Font">
          <Select
            value={node.style.font}
            options={FONT_OPTIONS}
            onChange={(event) =>
              update((current) =>
                current.type === 'text'
                  ? {
                      ...current,
                      style: { ...current.style, font: event.target.value as FontToken },
                    }
                  : current,
              )
            }
          />
        </Field>

        {node.style.font === 'custom' ? (
          <Field label="Size">
            <TextInput
              type="number"
              min={8}
              max={72}
              value={node.style.size ?? 16}
              onChange={(event) =>
                update((current) =>
                  current.type === 'text'
                    ? {
                        ...current,
                        style: {
                          ...current.style,
                          size: Math.max(
                            8,
                            Math.min(72, Number.parseInt(event.target.value, 10) || 16),
                          ),
                        },
                      }
                    : current,
                )
              }
            />
          </Field>
        ) : null}

        <Field label="Weight">
          <Select
            value={node.style.weight}
            options={WEIGHT_OPTIONS}
            onChange={(event) =>
              update((current) =>
                current.type === 'text'
                  ? {
                      ...current,
                      style: { ...current.style, weight: event.target.value as FontWeight },
                    }
                  : current,
              )
            }
          />
        </Field>

        <Field label="Colour">
          <Select
            value={node.style.color}
            options={COLOR_OPTIONS}
            onChange={(event) =>
              update((current) =>
                current.type === 'text'
                  ? {
                      ...current,
                      style: { ...current.style, color: event.target.value as ColorToken },
                    }
                  : current,
              )
            }
          />
        </Field>

        {node.style.color === 'custom' ? (
          <Field label="Hex colour">
            <TextInput
              value={node.style.colorHex ?? ''}
              placeholder="#0A84FF"
              onChange={(event) =>
                update((current) =>
                  current.type === 'text'
                    ? { ...current, style: { ...current.style, colorHex: event.target.value } }
                    : current,
                )
              }
              spellCheck={false}
            />
          </Field>
        ) : null}

        <Field label="Alignment">
          <Select
            value={node.style.alignment}
            options={ALIGN_OPTIONS}
            onChange={(event) =>
              update((current) =>
                current.type === 'text'
                  ? {
                      ...current,
                      style: { ...current.style, alignment: event.target.value as TextAlignment },
                    }
                  : current,
              )
            }
          />
        </Field>

        <Field label="Line limit">
          <TextInput
            type="number"
            min={1}
            max={20}
            value={node.style.lineLimit ?? ''}
            placeholder="Unlimited"
            onChange={(event) => {
              const raw = event.target.value
              const parsed = Number.parseInt(raw, 10)
              update((current) =>
                current.type === 'text'
                  ? {
                      ...current,
                      style: {
                        ...current.style,
                        lineLimit: raw === '' || !Number.isFinite(parsed) ? undefined : parsed,
                      },
                    }
                  : current,
              )
            }}
          />
        </Field>

        <Field inline label="Italic">
          <Toggle
            label="Italic"
            checked={node.style.italic}
            onChange={(next) =>
              update((current) =>
                current.type === 'text'
                  ? { ...current, style: { ...current.style, italic: next } }
                  : current,
              )
            }
          />
        </Field>
      </FieldGroup>
    </>
  )
}

function ImageControls({
  node,
  fields,
  values,
  update,
}: {
  node: Extract<ElementNode, { type: 'image' }>
  fields: FieldNode[]
  values: Record<string, string>
  update: Update
}) {
  return (
    <>
      <FieldGroup title="Source">
        <Segmented
          size="sm"
          value={node.urlFromField ? 'field' : 'url'}
          onChange={(mode) =>
            update((current) =>
              current.type === 'image' ? switchImageSource(current, mode, fields) : current,
            )
          }
          options={[
            { value: 'url', label: 'Fixed URL' },
            { value: 'field', label: 'From a field' },
          ]}
        />

        {node.urlFromField ? (
          <>
            <Field label="Image field" hint="The field must hold an image URL.">
              <FieldPathPicker
                value={node.urlFromField}
                fields={fields}
                imagesOnly
                onChange={(path) =>
                  update((current) =>
                    current.type === 'image'
                      ? {
                          ...current,
                          urlFromField: path,
                          binding: path ? { path } : undefined,
                        }
                      : current,
                  )
                }
                placeholder="headshot_url"
                name="Image field"
              />
            </Field>

            {imageFieldOptions(fields).length > 0 ? (
              <Field label="Preview" hint="The value this field holds right now.">
                <p className="inspector__value">{previewOf(node.urlFromField, values)}</p>
              </Field>
            ) : null}
          </>
        ) : (
          <Field label="Image URL">
            <TextInput
              value={node.url ?? ''}
              placeholder="https://example.com/photo.jpg"
              onChange={(event) =>
                update((current) =>
                  current.type === 'image' ? { ...current, url: event.target.value } : current,
                )
              }
              spellCheck={false}
            />
          </Field>
        )}
      </FieldGroup>

      <FieldGroup title="Caching">
        <Field inline label="Keep a copy on the device">
          <Toggle
            label="Keep a copy on the device"
            checked={node.cache !== false}
            onChange={(next) =>
              update((current) =>
                current.type === 'image' ? { ...current, cache: next } : current,
              )
            }
          />
        </Field>
        <p className="field__hint">
          The image is stored in Scriptable&apos;s cache, so the widget can render it without going
          to the network. Other scripts can reuse the same copy.
        </p>
      </FieldGroup>

      <FieldGroup title="Appearance">
        <div className="inspector__pair">
          <Field label="Width">
            <TextInput
              type="number"
              min={0}
              value={node.style.width ?? ''}
              placeholder="Auto"
              onChange={(event) =>
                update((current) =>
                  current.type === 'image'
                    ? {
                        ...current,
                        style: { ...current.style, width: numberOrUndefined(event.target.value) },
                      }
                    : current,
                )
              }
            />
          </Field>
          <Field label="Height">
            <TextInput
              type="number"
              min={0}
              value={node.style.height ?? ''}
              placeholder="Auto"
              onChange={(event) =>
                update((current) =>
                  current.type === 'image'
                    ? {
                        ...current,
                        style: { ...current.style, height: numberOrUndefined(event.target.value) },
                      }
                    : current,
                )
              }
            />
          </Field>
        </div>

        <Field label="Corner radius">
          <TextInput
            type="number"
            min={0}
            value={node.style.cornerRadius}
            onChange={(event) =>
              update((current) =>
                current.type === 'image'
                  ? {
                      ...current,
                      style: {
                        ...current.style,
                        cornerRadius: Math.max(0, Number.parseInt(event.target.value, 10) || 0),
                      },
                    }
                  : current,
              )
            }
          />
        </Field>

        <Field label="Scaling">
          <Select
            value={node.style.fit}
            options={FIT_OPTIONS}
            onChange={(event) =>
              update((current) =>
                current.type === 'image'
                  ? { ...current, style: { ...current.style, fit: event.target.value as ImageFit } }
                  : current,
              )
            }
          />
        </Field>

        <Field label="Opacity">
          <TextInput
            type="number"
            min={0}
            max={1}
            step={0.05}
            value={node.style.opacity}
            onChange={(event) =>
              update((current) =>
                current.type === 'image'
                  ? {
                      ...current,
                      style: {
                        ...current.style,
                        opacity: Math.max(
                          0,
                          Math.min(1, Number.parseFloat(event.target.value) || 1),
                        ),
                      },
                    }
                  : current,
              )
            }
          />
        </Field>
      </FieldGroup>
    </>
  )
}

function ContainerControls({
  node,
  update,
}: {
  node: Extract<ElementNode, { type: 'container' }>
  update: Update
}) {
  return (
    <FieldGroup title="Layout">
      <Field label="Direction">
        <Select
          value={node.axis}
          options={[
            { value: 'vertical', label: 'Vertical (VStack)' },
            { value: 'horizontal', label: 'Horizontal (HStack)' },
          ]}
          onChange={(event) =>
            update((current) =>
              current.type === 'container'
                ? { ...current, axis: event.target.value as Axis }
                : current,
            )
          }
        />
      </Field>

      <Field label="Spacing">
        <TextInput
          type="number"
          min={0}
          value={node.spacing}
          onChange={(event) =>
            update((current) =>
              current.type === 'container'
                ? { ...current, spacing: Math.max(0, Number.parseInt(event.target.value, 10) || 0) }
                : current,
            )
          }
        />
      </Field>

      <Field label="Alignment">
        <Select
          value={node.alignment}
          options={CONTAINER_ALIGN_OPTIONS}
          onChange={(event) =>
            update((current) =>
              current.type === 'container'
                ? { ...current, alignment: event.target.value as Alignment }
                : current,
            )
          }
        />
      </Field>
    </FieldGroup>
  )
}

function SpacerControls({
  node,
  update,
}: {
  node: Extract<ElementNode, { type: 'spacer' }>
  update: Update
}) {
  return (
    <FieldGroup title="Spacer">
      <Field label="Height" hint="Leave empty for a flexible spacer.">
        <TextInput
          type="number"
          min={0}
          value={node.size ?? ''}
          placeholder="Flexible"
          onChange={(event) =>
            update((current) =>
              current.type === 'spacer'
                ? { ...current, size: numberOrUndefined(event.target.value) }
                : current,
            )
          }
        />
      </Field>
    </FieldGroup>
  )
}

function DividerControls({
  node,
  update,
}: {
  node: Extract<ElementNode, { type: 'divider' }>
  update: Update
}) {
  return (
    <FieldGroup title="Divider">
      <Field label="Colour">
        <Select
          value={node.color}
          options={COLOR_OPTIONS.filter((option) => option.value !== 'custom')}
          onChange={(event) =>
            update((current) =>
              current.type === 'divider'
                ? { ...current, color: event.target.value as ColorToken }
                : current,
            )
          }
        />
      </Field>
    </FieldGroup>
  )
}

/** Switch an image between a fixed URL and a bound field. */
function switchImageSource(
  node: Extract<ElementNode, { type: 'image' }>,
  mode: 'url' | 'field',
  fields: FieldNode[],
): Extract<ElementNode, { type: 'image' }> {
  if (mode === 'url') {
    return { ...node, urlFromField: undefined, binding: undefined }
  }

  const path = node.urlFromField || imageFieldOptions(fields)[0]?.value || ''
  return {
    ...node,
    url: undefined,
    urlFromField: path,
    binding: path ? { path } : undefined,
  }
}

/** The value a field currently holds, for the inspector preview. */
function previewOf(path: string, values: Record<string, string>): string {
  const value = values[path]
  if (!value) return 'No value in the current data'
  return value
}

function numberOrUndefined(raw: string): number | undefined {
  if (raw.trim() === '') return undefined
  const parsed = Number.parseInt(raw, 10)
  return Number.isFinite(parsed) ? parsed : undefined
}

function describeType(node: ElementNode): string {
  switch (node.type) {
    case 'text':
      return 'Text'
    case 'image':
      return 'Image'
    case 'spacer':
      return 'Spacer'
    case 'divider':
      return 'Divider'
    case 'chart':
      return node.kind === 'bar' ? 'Bar chart' : node.kind === 'line' ? 'Line chart' : 'Heatmap'
    case 'table':
      return 'Table'
    case 'container':
      return node.axis === 'vertical' ? 'VStack' : 'HStack'
  }
}
