/**
 * The chart inspector.
 *
 * Chooses what a chart plots and how it looks. The fields are picked from
 * the source, so a chart cannot point at data that is not there.
 */

import type {
  ChartAggregate,
  ChartElement,
  ChartKind,
  ElementNode,
  FieldNode,
} from '@scriptetl/shared'

import { Button, Field, FieldGroup, Select, TextInput } from '../../components/ui'
import { FieldPathPicker } from '../fields/FieldPathPicker'
import { arrayFieldOptions, fieldOptions, recordFieldNodes } from '../fields/field-options'
import './ChartControls.css'

const AGGREGATE_OPTIONS: Array<{ value: ChartAggregate; label: string }> = [
  { value: 'first', label: 'The first record' },
  { value: 'sum', label: 'Sum of all records' },
  { value: 'average', label: 'Average' },
  { value: 'min', label: 'Smallest' },
  { value: 'max', label: 'Largest' },
  { value: 'count', label: 'How many records' },
]

const KIND_OPTIONS: Array<{ value: ChartKind; label: string }> = [
  { value: 'bar', label: 'Bar chart' },
  { value: 'line', label: 'Line chart' },
  { value: 'heatmap', label: 'Heatmap' },
  { value: 'gauge', label: 'Gauge' },
]

export interface ChartControlsProps {
  node: ChartElement
  fields: FieldNode[]
  /** The sources the project reads from, as picker options. */
  sources?: Array<{ key: string; name: string }>
  update: (mutate: (node: ElementNode) => ElementNode) => void
}

/** Apply a change to the chart, leaving other element types alone. */
function change(node: ElementNode, mutate: (chart: ChartElement) => ChartElement): ElementNode {
  return node.type === 'chart' ? mutate(node) : node
}

export function ChartControls({ node, fields, sources = [], update }: ChartControlsProps) {
  const sourceOptions = [
    { value: '', label: sources.length > 1 ? 'The first source' : 'The source' },
    ...sources.map((source) => ({ value: source.key, label: source.name })),
  ]

  // Fields are stored relative to the source's records, not under the
  // namespace used for text bindings.
  const sourceKey = node.recordsSource || sources[0]?.key || ''
  const listFields = arrayFieldOptions(fields, sourceKey)
  const recordFields = recordFieldNodes(fields, sourceKey, node.recordsField)
  const options = fieldOptions(recordFields)

  return (
    <>
      <FieldGroup title="Chart">
        <Field label="Type">
          <Select
            value={node.kind}
            options={KIND_OPTIONS}
            aria-label="Chart type"
            onChange={(event) =>
              update((current) =>
                change(current, (chart) => ({ ...chart, kind: event.target.value as ChartKind })),
              )
            }
          />
        </Field>

        <Field label="Records from" hint="The source whose records the chart plots.">
          <Select
            value={node.recordsSource}
            options={sourceOptions}
            aria-label="Records from"
            onChange={(event) =>
              update((current) =>
                change(current, (chart) => ({ ...chart, recordsSource: event.target.value })),
              )
            }
          />
        </Field>

        <Field label="Records" hint="Leave empty to plot the source's own list.">
          <Select
            value={node.recordsField}
            options={[{ value: '', label: "The source's records" }, ...listFields]}
            aria-label="Records"
            onChange={(event) =>
              update((current) =>
                change(current, (chart) => ({ ...chart, recordsField: event.target.value })),
              )
            }
          />
        </Field>

        {node.kind === 'gauge' ? (
          <>
            <Field label="Combine records" hint="How the records become the one number.">
              <Select
                value={node.aggregate}
                options={AGGREGATE_OPTIONS}
                aria-label="Combine records"
                onChange={(event) =>
                  update((current) =>
                    change(current, (chart) => ({
                      ...chart,
                      aggregate: event.target.value as ChartAggregate,
                    })),
                  )
                }
              />
            </Field>

            <Field label="Full scale" hint="The value that counts as a full gauge.">
              <TextInput
                type="number"
                min={1}
                value={node.maxValue}
                onChange={(event) =>
                  update((current) =>
                    change(current, (chart) => ({
                      ...chart,
                      maxValue: Math.max(1, Number.parseInt(event.target.value, 10) || 100),
                    })),
                  )
                }
              />
            </Field>
          </>
        ) : node.kind === 'heatmap' ? (
          <Field label="Date field" hint="The day each record belongs to.">
            <FieldPathPicker
              value={node.dateField}
              fields={recordFields}
              onChange={(path) =>
                update((current) => change(current, (chart) => ({ ...chart, dateField: path })))
              }
              placeholder="date"
              name="Date field"
            />
          </Field>
        ) : (
          <Field label="Label field" hint="The category under each bar or point.">
            <FieldPathPicker
              value={node.labelField}
              fields={recordFields}
              onChange={(path) =>
                update((current) => change(current, (chart) => ({ ...chart, labelField: path })))
              }
              placeholder="name"
              name="Label field"
            />
          </Field>
        )}

        <Field
          label="Value field"
          hint={
            node.kind === 'gauge' ? 'The number the gauge fills to.' : 'The number that is plotted.'
          }
        >
          <FieldPathPicker
            value={node.valueField}
            fields={recordFields}
            onChange={(path) =>
              update((current) => change(current, (chart) => ({ ...chart, valueField: path })))
            }
            placeholder="score"
            name="Value field"
          />
        </Field>

        {options.length === 0 ? (
          <p className="chart-controls__hint">
            Run the source to see its fields, then choose what to plot.
          </p>
        ) : null}
      </FieldGroup>

      <FieldGroup title="Size">
        <div className="chart-controls__pair">
          <Field label="Width">
            <TextInput
              type="number"
              min={40}
              max={1000}
              value={node.style.width}
              onChange={(event) =>
                update((current) =>
                  change(current, (chart) => ({
                    ...chart,
                    style: {
                      ...chart.style,
                      width: Math.max(40, Number.parseInt(event.target.value, 10) || 40),
                    },
                  })),
                )
              }
            />
          </Field>
          <Field label="Height">
            <TextInput
              type="number"
              min={40}
              max={1000}
              value={node.style.height}
              onChange={(event) =>
                update((current) =>
                  change(current, (chart) => ({
                    ...chart,
                    style: {
                      ...chart.style,
                      height: Math.max(40, Number.parseInt(event.target.value, 10) || 40),
                    },
                  })),
                )
              }
            />
          </Field>
        </div>
      </FieldGroup>

      {node.kind === 'gauge' ? (
        <FieldGroup title="Gauge">
          <Field label="Thickness">
            <TextInput
              type="number"
              min={2}
              max={60}
              value={node.style.thickness}
              onChange={(event) =>
                update((current) =>
                  change(current, (chart) => ({
                    ...chart,
                    style: {
                      ...chart.style,
                      thickness: Math.max(2, Number.parseInt(event.target.value, 10) || 2),
                    },
                  })),
                )
              }
            />
          </Field>
          <Field inline label="Show the percentage">
            <input
              type="checkbox"
              checked={node.style.showValue}
              onChange={(event) =>
                update((current) =>
                  change(current, (chart) => ({
                    ...chart,
                    style: { ...chart.style, showValue: event.target.checked },
                  })),
                )
              }
              aria-label="Show the percentage"
            />
          </Field>
        </FieldGroup>
      ) : node.kind === 'heatmap' ? (
        <FieldGroup title="Colours">
          <div className="chart-controls__palette">
            {node.style.palette.map((colour, index) => (
              <label key={index} className="chart-controls__swatch">
                <input
                  type="color"
                  value={colour}
                  onChange={(event) =>
                    update((current) =>
                      change(current, (chart) => {
                        const palette = [...chart.style.palette]
                        palette[index] = event.target.value
                        return { ...chart, style: { ...chart.style, palette } }
                      }),
                    )
                  }
                  aria-label={`Colour ${index + 1}`}
                />
                <span>
                  {index === 0 ? 'Empty' : index === node.style.palette.length - 1 ? 'Most' : ''}
                </span>
              </label>
            ))}
          </div>
        </FieldGroup>
      ) : (
        <FieldGroup title="Style">
          <Field inline label="Show labels">
            <input
              type="checkbox"
              checked={node.style.showLabels}
              onChange={(event) =>
                update((current) =>
                  change(current, (chart) => ({
                    ...chart,
                    style: { ...chart.style, showLabels: event.target.checked },
                  })),
                )
              }
              aria-label="Show labels"
            />
          </Field>
          <Field inline label="Show axis">
            <input
              type="checkbox"
              checked={node.style.showAxis}
              onChange={(event) =>
                update((current) =>
                  change(current, (chart) => ({
                    ...chart,
                    style: { ...chart.style, showAxis: event.target.checked },
                  })),
                )
              }
              aria-label="Show axis"
            />
          </Field>
          {node.kind === 'line' ? (
            <Field label="Line width">
              <TextInput
                type="number"
                min={1}
                max={12}
                value={node.style.lineWidth}
                onChange={(event) =>
                  update((current) =>
                    change(current, (chart) => ({
                      ...chart,
                      style: {
                        ...chart.style,
                        lineWidth: Math.max(1, Number.parseInt(event.target.value, 10) || 1),
                      },
                    })),
                  )
                }
              />
            </Field>
          ) : null}
        </FieldGroup>
      )}

      <Button
        variant="gray"
        size="sm"
        fullWidth
        onClick={() =>
          update((current) =>
            change(current, (chart) => ({
              ...chart,
              style: { ...chart.style, cornerRadius: 3 },
            })),
          )
        }
      >
        Reset the style
      </Button>
    </>
  )
}
