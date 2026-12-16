/**
 * Adding an element inside a stack — the "columns" question.
 */

// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ElementNode } from '@scriptetl/shared'

import { CanvasElement } from '../src/features/canvas/CanvasElement'
import { DndProvider } from '../src/features/canvas/dnd/DndProvider'

const ROW: ElementNode = {
  id: 'row',
  type: 'container',
  axis: 'horizontal',
  spacing: 4,
  alignment: 'start',
  children: [],
}

describe('a stack on the canvas', () => {
  afterEach(() => {
    cleanup()
  })

  it('says that it is a row', () => {
    render(
      <DndProvider onDrop={() => undefined}>
        <CanvasElement
          node={ROW}
          selected={false}
          values={{}}
          fields={[]}
          onSelect={() => undefined}
          onDelete={() => undefined}
          onDuplicate={() => undefined}
        />
      </DndProvider>,
    )

    expect(screen.getByText('HStack')).toBeTruthy()
  })

  it('says that it is a stack', () => {
    const { container } = render(
      <DndProvider onDrop={() => undefined}>
        <CanvasElement
          node={{ ...ROW, axis: 'vertical' }}
          selected={false}
          values={{}}
          fields={[]}
          onSelect={() => undefined}
          onDelete={() => undefined}
          onDuplicate={() => undefined}
        />
      </DndProvider>,
    )

    expect(container.textContent).toContain('VStack')
  })

  it('offers to add an element inside it', () => {
    const onAddChild = vi.fn()

    render(
      <DndProvider onDrop={() => undefined}>
        <CanvasElement
          node={ROW}
          selected={false}
          values={{}}
          fields={[]}
          onSelect={() => undefined}
          onDelete={() => undefined}
          onDuplicate={() => undefined}
          onAddChild={onAddChild}
        />
      </DndProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Add an element to this row' }))

    // The menu offers the elements that can be added.
    expect(screen.getByRole('menuitem', { name: /Text/ })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: /Row/ })).toBeTruthy()
    expect(screen.getByRole('menuitem', { name: /Gauge/ })).toBeTruthy()

    fireEvent.click(screen.getByRole('menuitem', { name: /Row/ }))
    expect(onAddChild).toHaveBeenCalledWith('row', 'hstack')
  })
})
