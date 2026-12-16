/**
 * The touch-friendly controls on the canvas and in the field tree.
 */

// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ElementNode, FieldNode } from '@scriptetl/shared'

import { CanvasElement } from '../src/features/canvas/CanvasElement'
import { DndProvider } from '../src/features/canvas/dnd/DndProvider'
import { FieldTreeView } from '../src/features/source/FieldTreeView'

const FIELDS: FieldNode[] = [
  {
    path: 'user',
    label: 'User',
    kind: 'object',
    type: 'object',
    sample: 'Object(2)',
    children: [{ path: 'user.name', label: 'Name', kind: 'string', type: 'string', sample: 'Ada' }],
  },
]

const TEXT: ElementNode = {
  id: 'el_1',
  type: 'text',
  content: { kind: 'literal', value: 'Title' },
  style: { font: 'body', weight: 'regular', italic: false, color: 'primary', alignment: 'left' },
}

describe('the field tree', () => {
  beforeEach(() => {
    const writeText = vi.fn(async () => undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    ;(navigator.clipboard as unknown as { writeText: typeof writeText }).writeText = writeText
  })

  afterEach(() => {
    cleanup()
  })

  it('copies the path of a field', () => {
    render(
      <DndProvider onDrop={() => undefined}>
        <FieldTreeView fields={FIELDS} />
      </DndProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Copy the path of Name' }))

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('user.name')
  })
})

describe('the canvas element toolbar', () => {
  afterEach(() => {
    cleanup()
  })

  it('can move an element up', () => {
    const onMoveBy = vi.fn()

    render(
      <DndProvider onDrop={() => undefined}>
        <CanvasElement
          node={TEXT}
          selected={false}
          values={{}}
          fields={[]}
          onSelect={() => undefined}
          onDelete={() => undefined}
          onDuplicate={() => undefined}
          onMoveBy={onMoveBy}
        />
      </DndProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Move Title up' }))
    expect(onMoveBy).toHaveBeenCalledWith('el_1', -1)
  })

  it('can move an element down', () => {
    const onMoveBy = vi.fn()

    render(
      <DndProvider onDrop={() => undefined}>
        <CanvasElement
          node={TEXT}
          selected={false}
          values={{}}
          fields={[]}
          onSelect={() => undefined}
          onDelete={() => undefined}
          onDuplicate={() => undefined}
          onMoveBy={onMoveBy}
        />
      </DndProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Move Title down' }))
    expect(onMoveBy).toHaveBeenCalledWith('el_1', 1)
  })
})
