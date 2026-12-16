/**
 * A small JavaScript tokenizer.
 *
 * Used to highlight the generated script. A full highlighter would be a
 * heavy dependency for one panel, so this covers the subset of JavaScript the
 * generator emits: comments, strings, numbers, keywords, calls and operators.
 */

export type TokenType =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'number'
  | 'comment'
  | 'function'
  | 'property'
  | 'operator'
  | 'punctuation'
  | 'builtin'

export interface Token {
  type: TokenType
  value: string
}

const KEYWORDS = new Set([
  'async',
  'await',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'default',
  'delete',
  'do',
  'else',
  'export',
  'extends',
  'finally',
  'for',
  'function',
  'if',
  'import',
  'in',
  'instanceof',
  'let',
  'new',
  'of',
  'return',
  'switch',
  'this',
  'throw',
  'try',
  'typeof',
  'var',
  'void',
  'while',
  'yield',
])

const LITERALS = new Set(['true', 'false', 'null', 'undefined', 'NaN'])

/** Objects provided by the Scriptable runtime. */
const BUILTINS = new Set([
  'ListWidget',
  'WidgetStack',
  'WidgetText',
  'WidgetImage',
  'WidgetSpacer',
  'WidgetDate',
  'Font',
  'Color',
  'Image',
  'Size',
  'Request',
  'FileManager',
  'Script',
  'console',
  'JSON',
  'Math',
  'Number',
  'String',
  'Object',
  'Array',
  'Date',
  'Boolean',
  'Promise',
  'Error',
])

const PUNCTUATION = new Set('{}()[];,.')
const OPERATORS = new Set('+-*/%<>=!&|^~?:')

export function tokenize(code: string): Token[] {
  const tokens: Token[] = []
  let index = 0
  let plain = ''

  const flush = () => {
    if (plain) {
      tokens.push({ type: 'plain', value: plain })
      plain = ''
    }
  }

  while (index < code.length) {
    const char = code[index] as string
    const next = code[index + 1]

    // Line comment
    if (char === '/' && next === '/') {
      flush()
      const end = code.indexOf('\n', index)
      const stop = end === -1 ? code.length : end
      tokens.push({ type: 'comment', value: code.slice(index, stop) })
      index = stop
      continue
    }

    // Block comment
    if (char === '/' && next === '*') {
      flush()
      const end = code.indexOf('*/', index + 2)
      const stop = end === -1 ? code.length : end + 2
      tokens.push({ type: 'comment', value: code.slice(index, stop) })
      index = stop
      continue
    }

    // String
    if (char === '"' || char === "'" || char === '`') {
      flush()
      let value = char
      index += 1
      while (index < code.length) {
        const current = code[index] as string
        value += current
        if (current === '\\') {
          const escaped = code[index + 1]
          if (escaped !== undefined) {
            value += escaped
            index += 2
            continue
          }
        }
        index += 1
        if (current === char) break
      }
      tokens.push({ type: 'string', value })
      continue
    }

    // Number
    if (/[0-9]/.test(char) && !/[\w$]/.test(code[index - 1] ?? ' ')) {
      flush()
      let value = ''
      while (index < code.length && /[0-9._eE+-]/.test(code[index] as string)) {
        // Stop before a sign that is not part of an exponent.
        const current = code[index] as string
        if ((current === '+' || current === '-') && !/[eE]/.test(value.slice(-1))) break
        value += current
        index += 1
      }
      tokens.push({ type: 'number', value })
      continue
    }

    // Identifier
    if (/[A-Za-z_$]/.test(char)) {
      let value = ''
      while (index < code.length && /[\w$]/.test(code[index] as string)) {
        value += code[index]
        index += 1
      }

      // Look ahead for a call or a property access.
      let lookahead = index
      while (lookahead < code.length && code[lookahead] === ' ') lookahead += 1
      const isCall = code[lookahead] === '('
      const isProperty = code[index - 1] === '.'

      if (KEYWORDS.has(value)) {
        flush()
        tokens.push({ type: 'keyword', value })
      } else if (LITERALS.has(value)) {
        flush()
        tokens.push({ type: 'number', value })
      } else if (BUILTINS.has(value)) {
        flush()
        tokens.push({ type: 'builtin', value })
      } else if (isCall) {
        flush()
        tokens.push({ type: 'function', value })
      } else if (isProperty) {
        flush()
        tokens.push({ type: 'property', value })
      } else {
        plain += value
      }
      continue
    }

    if (PUNCTUATION.has(char)) {
      flush()
      tokens.push({ type: 'punctuation', value: char })
      index += 1
      continue
    }

    if (OPERATORS.has(char)) {
      flush()
      tokens.push({ type: 'operator', value: char })
      index += 1
      continue
    }

    plain += char
    index += 1
  }

  flush()
  return tokens
}

/** Split highlighted tokens into lines. */
export function tokenizeLines(code: string): Token[][] {
  const lines: Token[][] = []
  let current: Token[] = []

  for (const token of tokenize(code)) {
    const parts = token.value.split('\n')
    parts.forEach((part, index) => {
      if (index > 0) {
        lines.push(current)
        current = []
      }
      if (part) current.push({ type: token.type, value: part })
    })
  }

  lines.push(current)
  return lines
}
