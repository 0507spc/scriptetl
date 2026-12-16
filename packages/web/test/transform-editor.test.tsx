/**
 * The transform editor picks the field it applies to.
 */

// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ElementNode, FieldNode, TransformRule } from '@scriptetl/shared'

import { ElementInspector } from '../src/features/inspector/ElementInspector'
import { TransformEditor } from '../src/features/source/TransformEditor'

const FIELDS: FieldNode[] = [
  { path: 'full_name', label: 'Full name', kind: 'string', type: 'string', sample: 'Lando' },
  { path: 'score', label: 'Score', kind: 'number', type: 'number', sample: '10' },
]

const RULE: TransformRule = {
  id: 't1',
  path: 'score',
  transform: { kind: 'case', mode: 'upper' },
}

describe('the transform editor', () => {
  afterEach(() => {
    cleanup()
  })

  it('offers the fields of the current source', () => {
    render(<TransformEditor rules={[RULE]} fields={FIELDS} onChange={() => undefined} />)

    const select = screen.getByRole('combobox', { name: 'Field to transform' }) as HTMLSelectElement
    expect([...select.options].map((option) => option.value)).toEqual(['full_name', 'score'])
  })

  it('reports the chosen field', () => {
    const onChange = vi.fn()
    render(<TransformEditor rules={[RULE]} fields={FIELDS} onChange={onChange} />)

    fireEvent.change(screen.getByRole('combobox', { name: 'Field to transform' }), {
      target: { value: 'full_name' },
    })

    expect(onChange).toHaveBeenCalledWith([{ ...RULE, path: 'full_name' }])
  })

  it('starts a new transform on the first field', () => {
    const onChange = vi.fn()
    render(<TransformEditor rules={[]} fields={FIELDS} onChange={onChange} />)

    fireEvent.click(screen.getByRole('button', { name: /Add transform/ }))

    const [rules] = onChange.mock.calls[0] as [TransformRule[]]
    expect(rules[0]?.path).toBe('full_name')
  })
})

describe('the template editor', () => {
  afterEach(() => {
    cleanup()
  })

  it('offers the fields as placeholders', () => {
    const onChange = vi.fn()
    const node: ElementNode = {
      id: 'el_1',
      type: 'text',
      content: { kind: 'template', value: 'Hi' },
      style: {
        font: 'body',
        weight: 'regular',
        italic: false,
        color: 'primary',
        alignment: 'left',
      },
    }

    render(
      <ElementInspector
        node={node}
        fields={FIELDS}
        onChange={onChange}
        onDelete={() => undefined}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Score' }))

    const [updated] = onChange.mock.calls[0] as [{ content: { kind: 'template'; value: string } }]
    expect(updated.content.value).toBe('Hi {{score}} ')
  })
})
