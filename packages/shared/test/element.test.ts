import { describe, expect, it } from 'vitest'

import type { ContainerElement, ElementNode, TextElement } from '../src/element.js'
import {
  collectBindings,
  createFieldElement,
  describeElement,
  elementDepth,
  findContainerId,
  findElement,
  insertElement,
  mapContainer,
  moveElement,
  moveElementBy,
  removeElement,
  replaceElement,
  resolveBindings,
  walkElements,
} from '../src/element.js'

function text(id: string, path?: string): TextElement {
  return {
    id,
    type: 'text',
    content: path ? { kind: 'field', path } : { kind: 'literal', value: id },
    style: { font: 'body', weight: 'regular', italic: false, color: 'primary', alignment: 'left' },
  }
}

function container(id: string, children: ElementNode[] = []): ContainerElement {
  return { id, type: 'container', axis: 'vertical', spacing: 0, alignment: 'start', children }
}

describe('tree traversal', () => {
  it('finds nested elements', () => {
    const tree = [text('a'), container('row', [text('b'), container('cell', [text('c')])])]
    expect(findElement(tree, 'c')?.node.id).toBe('c')
    expect(findElement(tree, 'nope')).toBeNull()
  })

  it('walks every element depth first', () => {
    const tree = [text('a'), container('row', [text('b'), container('cell', [text('c')])])]
    const seen: string[] = []
    walkElements(tree, (node) => seen.push(node.id))
    expect(seen).toEqual(['a', 'row', 'b', 'cell', 'c'])
  })

  it('reports the containing container', () => {
    const tree = [text('a'), container('row', [text('b')])]
    expect(findContainerId(tree, 'a')).toBeNull()
    expect(findContainerId(tree, 'b')).toBe('row')
  })

  it('reports depth', () => {
    const tree = [text('a'), container('row', [container('cell', [text('c')])])]
    expect(elementDepth(tree, 'a')).toBe(0)
    expect(elementDepth(tree, 'row')).toBe(0)
    expect(elementDepth(tree, 'cell')).toBe(1)
    expect(elementDepth(tree, 'c')).toBe(2)
  })
})

describe('editing', () => {
  it('replaces an element immutably', () => {
    const tree = [text('a'), container('row', [text('b')])]
    const next = replaceElement(tree, 'b', (node) => ({ ...node, id: 'b2' }) as TextElement)
    expect(next).not.toBe(tree)
    expect(findElement(next, 'b2')).not.toBeNull()
    expect(findElement(tree, 'b')).not.toBeNull()
  })

  it('removes an element', () => {
    const tree = [text('a'), text('b')]
    expect(removeElement(tree, 'a').map((n) => n.id)).toEqual(['b'])
    expect(removeElement(tree, 'zzz')).toBe(tree)
  })

  it('inserts at an index', () => {
    const tree = [text('a'), text('c')]
    const next = insertElement(tree, null, 1, text('b'))
    expect(next.map((n) => n.id)).toEqual(['a', 'b', 'c'])
  })

  it('inserts into a nested container', () => {
    const tree = [container('row', [text('a')])]
    const next = insertElement(tree, 'row', 1, text('b'))
    const row = next[0]
    expect(row?.type === 'container' && row.children.map((n) => n.id)).toEqual(['a', 'b'])
  })

  it('maps a container in place', () => {
    const tree = [container('row', [text('a')])]
    const next = mapContainer(tree, 'row', (children) => [...children, text('b')])
    const row = next[0]
    expect(row?.type === 'container' && row.children).toHaveLength(2)
  })
})

describe('moving elements', () => {
  it('moves an element later in the same container', () => {
    const tree = [text('a'), text('b'), text('c')]
    const next = moveElement(tree, 'a', null, 3)
    expect(next.map((n) => n.id)).toEqual(['b', 'c', 'a'])
  })

  it('moves an element earlier in the same container', () => {
    const tree = [text('a'), text('b'), text('c')]
    const next = moveElement(tree, 'c', null, 0)
    expect(next.map((n) => n.id)).toEqual(['c', 'a', 'b'])
  })

  it('moves an element into a container', () => {
    const tree = [text('a'), container('row', [text('b')])]
    const next = moveElement(tree, 'a', 'row', 0)
    expect(next.map((n) => n.id)).toEqual(['row'])
    const row = next[0]
    expect(row?.type === 'container' && row.children.map((n) => n.id)).toEqual(['a', 'b'])
  })

  it('moves an element out of a container', () => {
    const tree = [container('row', [text('a')]), text('b')]
    const next = moveElement(tree, 'a', null, 1)
    expect(next.map((n) => n.id)).toEqual(['row', 'a', 'b'])
  })

  it('ignores an unknown element', () => {
    const tree = [text('a')]
    expect(moveElement(tree, 'zzz', null, 0)).toBe(tree)
  })

  it('keeps the tree stable when nothing changes', () => {
    const tree = [text('a'), text('b')]
    expect(moveElement(tree, 'a', null, 0)).toBe(tree)
  })
})

describe('moving an element by one slot', () => {
  it('moves down', () => {
    const tree = [text('a'), text('b'), text('c')]
    expect(moveElementBy(tree, 'a', 1).map((n) => n.id)).toEqual(['b', 'a', 'c'])
  })

  it('moves up', () => {
    const tree = [text('a'), text('b'), text('c')]
    expect(moveElementBy(tree, 'c', -1).map((n) => n.id)).toEqual(['a', 'c', 'b'])
  })

  it('stops at the top', () => {
    const tree = [text('a'), text('b')]
    expect(moveElementBy(tree, 'a', -1)).toBe(tree)
  })

  it('stops at the bottom', () => {
    const tree = [text('a'), text('b')]
    expect(moveElementBy(tree, 'b', 1)).toBe(tree)
  })

  it('stays inside its own container', () => {
    const tree = [container('row', [text('a'), text('b')]), text('c')]
    const next = moveElementBy(tree, 'a', 1)
    const row = next[0]
    expect(row?.type === 'container' && row.children.map((n) => n.id)).toEqual(['b', 'a'])
    expect(next.map((n) => n.id)).toEqual(['row', 'c'])
  })
})

describe('bindings', () => {
  it('collects every bound path', () => {
    const tree = [text('a', 'user.name'), container('row', [text('b', 'user.age')])]
    expect(collectBindings(tree)).toEqual(['user.name', 'user.age'])
  })

  it('resolves bindings against a field tree', () => {
    const tree = [text('a', 'user.name'), text('b', 'missing.path')]
    const fields = [
      {
        path: 'user',
        label: 'User',
        kind: 'object' as const,
        type: 'object',
        sample: 'Object(1)',
        children: [
          {
            path: 'user.name',
            label: 'Name',
            kind: 'string' as const,
            type: 'string',
            sample: 'Ada',
          },
        ],
      },
    ]
    const result = resolveBindings(tree, fields)
    expect(result.resolved).toEqual(['user.name'])
    expect(result.missing).toEqual(['missing.path'])
  })
})

describe('descriptions', () => {
  it('describes each element type', () => {
    expect(describeElement(text('a', 'user.name'))).toBe('{{user.name}}')
    expect(describeElement(container('row'))).toBe('VStack')
    expect(describeElement({ id: 'd', type: 'divider', color: 'tertiary' })).toBe('Divider')
  })
})

describe('creating an element from a field', () => {
  it('makes a text element for an ordinary field', () => {
    const node = createFieldElement('user.name')
    expect(node.type).toBe('text')
    expect(node.type === 'text' && node.content).toEqual({ kind: 'field', path: 'user.name' })
    expect(node.binding).toEqual({ path: 'user.name' })
  })

  it('makes an image element for an image field', () => {
    const node = createFieldElement('headshot_url', true)
    expect(node.type).toBe('image')
    expect(node.type === 'image' && node.urlFromField).toBe('headshot_url')
    expect(node.binding).toEqual({ path: 'headshot_url' })
  })

  it('gives every element an id', () => {
    const first = createFieldElement('a')
    const second = createFieldElement('a')
    expect(first.id).not.toBe('')
    expect(first.id).not.toBe(second.id)
  })
})
