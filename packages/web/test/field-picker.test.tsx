/**
 * Choosing the field an element or a transform is bound to.
 */

// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { FieldNode } from '@scriptetl/shared'

import { FieldPathPicker } from '../src/features/fields/FieldPathPicker'
import {
  fieldOptions,
  imageFieldOptions,
  recordFieldOptions,
} from '../src/features/fields/field-options'

const FIELDS: FieldNode[] = [
  {
    path: 'user',
    label: 'User',
    kind: 'object',
    type: 'object',
    sample: 'Object(2)',
    children: [
      { path: 'user.name', label: 'Name', kind: 'string', type: 'string', sample: 'Ada' },
      {
        path: 'user.headshot_url',
        label: 'Headshot url',
        kind: 'string',
        type: 'string',
        sample: 'https://example.com/a.png',
        imageLike: true,
      },
    ],
  },
  { path: 'full_name', label: 'Full name', kind: 'string', type: 'string', sample: 'Lando' },
]

describe('the field options', () => {
  it('offers every field that holds a value', () => {
    const options = fieldOptions(FIELDS)
    expect(options.map((option) => option.value)).toEqual([
      'user.name',
      'user.headshot_url',
      'full_name',
    ])
  })

  it('shows the path when a field is nested', () => {
    const options = fieldOptions(FIELDS)
    expect(options[0]?.label).toBe('Name (user.name)')
    expect(options[2]?.label).toBe('Full name')
  })

  it('offers only the image fields when asked', () => {
    expect(imageFieldOptions(FIELDS).map((option) => option.value)).toEqual(['user.headshot_url'])
  })

  it('offers fields relative to the chosen list of records', () => {
    const namespaced: FieldNode[] = [
      {
        path: 'arc',
        label: 'Arc',
        kind: 'object',
        type: 'object',
        sample: 'Object(1)',
        children: [
          {
            path: 'arc.data',
            label: 'Data',
            kind: 'array',
            type: 'array',
            sample: 'Array(2)',
            children: [
              {
                path: 'arc.data.summary',
                label: 'Summary',
                kind: 'object',
                type: 'object',
                sample: 'Object(1)',
                children: [
                  {
                    path: 'arc.data.summary.success',
                    label: 'Success',
                    kind: 'number',
                    type: 'number',
                    sample: '1',
                  },
                ],
              },
            ],
          },
        ],
      },
    ]

    expect(
      recordFieldOptions(namespaced, 'arc', 'data').map((option) => option.value),
    ).toEqual(['summary.success'])
  })
})

describe('the field path picker', () => {
  afterEach(() => {
    cleanup()
  })

  it('lists the fields of the current source', () => {
    render(<FieldPathPicker value="" fields={FIELDS} onChange={() => undefined} />)

    const select = screen.getByRole('combobox') as HTMLSelectElement
    expect([...select.options].map((option) => option.value)).toEqual([
      'user.name',
      'user.headshot_url',
      'full_name',
    ])
  })

  it('reports the chosen path', () => {
    const onChange = vi.fn()
    render(<FieldPathPicker value="" fields={FIELDS} onChange={onChange} />)

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'full_name' } })
    expect(onChange).toHaveBeenCalledWith('full_name')
  })

  it('keeps a path that is not in the current data', () => {
    render(<FieldPathPicker value="older.path" fields={FIELDS} onChange={() => undefined} />)

    const select = screen.getByRole('combobox') as HTMLSelectElement
    expect(select.value).toBe('older.path')
    expect(select.options[0]?.textContent).toContain('Not in the current data')
  })

  it('falls back to a text field when there is no data', () => {
    render(<FieldPathPicker value="user.name" fields={[]} onChange={() => undefined} />)

    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.getByDisplayValue('user.name')).toBeTruthy()
  })

  it('offers only the image fields when asked', () => {
    render(<FieldPathPicker value="" fields={FIELDS} onChange={() => undefined} imagesOnly />)

    const select = screen.getByRole('combobox') as HTMLSelectElement
    expect([...select.options].map((option) => option.value)).toEqual(['user.headshot_url'])
  })
})
