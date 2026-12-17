/**
 * The table inspector.
 *
 * Chooses the columns, how many rows to show, and how the table looks.
 */

import type { ElementNode, FieldNode, TableElement } from '@scriptetl/shared'

import { IconPlus, IconTrash } from '../../components/icons'
import { Button, Field, FieldGroup, Select, TextInput } from '../../components/ui'
import { sourceFieldOptions } from '../fields/field-options'
import './TableControls.css'

export interface TableControlsProps {
  node: TableElement
  fields: FieldNode[]
  sources?: Array<{ key: string; name: string }>
  update: (mutate: (node: ElementNode) => ElementNode) => void
}

function change(node: ElementNode, mutate: (table: TableElement) => TableElement): ElementNode {
  return node.type === 'table' ? mutate(node) : node
}

export function TableControls({ node, fields, sources = [], update }: TableControlsProps) {
  const options = sourceFieldOptions(fields, node.recordsSource || sources[0]?.key || '')

  const sourceOptions = [
    { value: '', label: sources.length > 1 ? 'The first source' : 'The source' },
    ...sources.map((source) => ({ value: source.key, label: source.name })),
  ]

  const setColumn = (index: number, path: string) => {
    update((current) =>
      change(current, (table) => {
        const columns = [...table.columns]
        columns[index] = path
        return { ...table, columns }
      }),
    )
  }

  const removeColumn = (index: number) => {
    update((current) =>
      change(current, (table) => ({
        ...table,
        columns: table.columns.filter((_, position) => position !== index),
      })),
    )
  }

  const addColumn = () => {
    update((current) =>
      change(current, (table) => {
        const next = options.find((option) => !table.columns.includes(option.value))
        return { ...table, columns: [...table.columns, next?.value ?? ''] }
      }),
    )
  }

  return (
    <>
      <FieldGroup title="Table">
        <Field label="Records from" hint="The source whose records are shown.">
          <Select
            value={node.recordsSource}
            options={sourceOptions}
            aria-label="Records from"
            onChange={(event) =>
              update((current) =>
                change(current, (table) => ({ ...table, recordsSource: event.target.value })),
              )
            }
          />
        </Field>

        <Field label="Rows" hint="How many records to show at most.">
          <TextInput
            type="number"
            min={1}
            max={50}
            value={node.rowCount}
            onChange={(event) =>
              update((current) =>
                change(current, (table) => ({
                  ...table,
                  rowCount: Math.max(1, Number.parseInt(event.target.value, 10) || 1),
                })),
              )
            }
          />
        </Field>
      </FieldGroup>

      <FieldGroup title="Columns">
        {node.columns.length === 0 ? (
          <p className="table-controls__empty">Add the fields the table shows.</p>
        ) : null}

        {node.columns.map((column, index) => (
          <div className="table-controls__column" key={index}>
            {options.length > 0 ? (
              <Select
                value={column}
                options={[
                  { value: '', label: 'Choose a field' },
                  ...options.filter((option) => option.value !== column),
                ]}
                aria-label={`Column ${index + 1}`}
                onChange={(event) => setColumn(index, event.target.value)}
              />
            ) : (
              <TextInput
                value={column}
                placeholder="field.path"
                aria-label={`Column ${index + 1}`}
                onChange={(event) => setColumn(index, event.target.value)}
                spellCheck={false}
              />
            )}
            <button
              type="button"
              className="table-controls__remove"
              aria-label={`Remove column ${index + 1}`}
              onClick={() => removeColumn(index)}
            >
              <IconTrash size={14} />
            </button>
          </div>
        ))}

        <Button variant="tinted" size="sm" icon={<IconPlus size={14} />} onClick={addColumn}>
          Add a column
        </Button>
      </FieldGroup>

      <FieldGroup title="Style">
        <div className="table-controls__pair">
          <Field label="Width">
            <TextInput
              type="number"
              min={60}
              max={1000}
              value={node.style.width}
              onChange={(event) =>
                update((current) =>
                  change(current, (table) => ({
                    ...table,
                    style: {
                      ...table.style,
                      width: Math.max(60, Number.parseInt(event.target.value, 10) || 60),
                    },
                  })),
                )
              }
            />
          </Field>
          <Field label="Height">
            <TextInput
              type="number"
              min={30}
              max={1000}
              value={node.style.height}
              onChange={(event) =>
                update((current) =>
                  change(current, (table) => ({
                    ...table,
                    style: {
                      ...table.style,
                      height: Math.max(30, Number.parseInt(event.target.value, 10) || 30),
                    },
                  })),
                )
              }
            />
          </Field>
        </div>

        <div className="table-controls__pair">
          <Field label="Text size">
            <TextInput
              type="number"
              min={7}
              max={24}
              value={node.style.fontSize}
              onChange={(event) =>
                update((current) =>
                  change(current, (table) => ({
                    ...table,
                    style: {
                      ...table.style,
                      fontSize: Math.max(7, Number.parseInt(event.target.value, 10) || 11),
                    },
                  })),
                )
              }
            />
          </Field>
          <Field label="Row height">
            <TextInput
              type="number"
              min={10}
              max={60}
              value={node.style.rowHeight}
              onChange={(event) =>
                update((current) =>
                  change(current, (table) => ({
                    ...table,
                    style: {
                      ...table.style,
                      rowHeight: Math.max(10, Number.parseInt(event.target.value, 10) || 18),
                    },
                  })),
                )
              }
            />
          </Field>
        </div>

        <Field inline label="Column names">
          <input
            type="checkbox"
            checked={node.style.showHeader}
            onChange={(event) =>
              update((current) =>
                change(current, (table) => ({
                  ...table,
                  style: { ...table.style, showHeader: event.target.checked },
                })),
              )
            }
            aria-label="Column names"
          />
        </Field>

        <Field inline label="Shade alternate rows">
          <input
            type="checkbox"
            checked={node.style.alternateRows}
            onChange={(event) =>
              update((current) =>
                change(current, (table) => ({
                  ...table,
                  style: { ...table.style, alternateRows: event.target.checked },
                })),
              )
            }
            aria-label="Shade alternate rows"
          />
        </Field>

        <Field inline label="Lines between rows">
          <input
            type="checkbox"
            checked={node.style.showGrid}
            onChange={(event) =>
              update((current) =>
                change(current, (table) => ({
                  ...table,
                  style: { ...table.style, showGrid: event.target.checked },
                })),
              )
            }
            aria-label="Lines between rows"
          />
        </Field>
      </FieldGroup>
    </>
  )
}
