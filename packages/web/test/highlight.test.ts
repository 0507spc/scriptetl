import { describe, expect, it } from 'vitest'

import { tokenize, tokenizeLines } from '../src/lib/highlight.js'

describe('the syntax highlighter', () => {
  it('finds keywords', () => {
    const tokens = tokenize('const x = 1')
    expect(tokens.some((token) => token.type === 'keyword' && token.value === 'const')).toBe(true)
  })

  it('finds strings', () => {
    const tokens = tokenize('const greeting = "hello"')
    expect(tokens.some((token) => token.type === 'string' && token.value === '"hello"')).toBe(true)
  })

  it('finds comments', () => {
    const tokens = tokenize('// a note\nconst x = 1')
    expect(tokens.some((token) => token.type === 'comment' && token.value === '// a note')).toBe(
      true,
    )
  })

  it('does not treat a comment as code', () => {
    const tokens = tokenize('// const fake = 1')
    expect(tokens.some((token) => token.type === 'keyword')).toBe(false)
  })

  it('recognises Scriptable built-ins', () => {
    const tokens = tokenize('const widget = new ListWidget()')
    expect(tokens.some((token) => token.type === 'builtin' && token.value === 'ListWidget')).toBe(
      true,
    )
  })

  it('keeps every character', () => {
    const source = 'const x = `a ${1} b` // done\n'
    const tokens = tokenize(source)
    expect(tokens.map((token) => token.value).join('')).toBe(source)
  })

  it('splits into lines', () => {
    const lines = tokenizeLines('const a = 1\nconst b = 2')
    expect(lines).toHaveLength(2)
    expect(lines[0]?.map((token) => token.value).join('')).toBe('const a = 1')
  })

  it('handles an empty line', () => {
    const lines = tokenizeLines('const a = 1\n\nconst b = 2')
    expect(lines).toHaveLength(3)
    expect(lines[1]).toEqual([])
  })
})
