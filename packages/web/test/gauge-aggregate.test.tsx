/**
 * Combining records for a gauge.
 */

// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ElementNode, FieldNode } from '@scriptetl/shared'

import { ElementInspector } from '../src/features/inspector/ElementInspector'

const FIELDS: FieldNode[] = [
  { path: 'score', label: 'Score', kind: 'number', type: 'number', sample: '10' },
]

function gauge(overrides: Partial<ElementNode> = {}): ElementNode {
  return {
    id: 'gauge',
    type: 'chart',
    kind: 'gauge',
    recordsField: '',
    labelField: '',
    valueField: 'score',
    dateField: '',
    maxValue: 100,
    aggregate: 'first',
    style: {
      width: 160,
      height: 110,
      palette: ['#EBEDF0', '#9BE9A8', '#40C463', '#30A14E', '#216E39'],
      showLabels: true,
      showAxis: true,
      lineWidth: 2,
      cornerRadius: 3,
      thickness: 12,
      showValue: true,
    },
    ...overrides,
  } as ElementNode
}

describe('the gauge inspector', () => {
  afterEach(() => {
    cleanup()
  })

  it('offers the ways to combine records', () => {
    render(
      <ElementInspector
        node={gauge()}
        fields={FIELDS}
        onChange={() => undefined}
        onDelete={() => undefined}
      />,
    )

    const select = screen.getByRole('combobox', { name: 'Combine records' })
    const labels = [...(select as HTMLSelectElement).options].map((option) => option.textContent)

    expect(labels).toEqual([
      'The first record',
      'Sum of all records',
      'Average',
      'Smallest',
      'Largest',
      'How many records',
    ])
  })

  it('reports the chosen aggregate', () => {
    const onChange = vi.fn()
    render(
      <ElementInspector
        node={gauge()}
        fields={FIELDS}
        onChange={onChange}
        onDelete={() => undefined}
      />,
    )

    fireEvent.change(screen.getByRole('combobox', { name: 'Combine records' }), {
      target: { value: 'sum' },
    })

    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ aggregate: 'sum' }))
  })

  it('does not offer the aggregate for a bar chart', () => {
    render(
      <ElementInspector
        node={gauge({ kind: 'bar' } as Partial<ElementNode>)}
        fields={FIELDS}
        onChange={() => undefined}
        onDelete={() => undefined}
      />,
    )

    expect(screen.queryByRole('combobox', { name: /Combine records/i })).toBeNull()
  })
})
