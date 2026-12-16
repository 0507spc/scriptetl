/**
 * Plain text adapter.
 *
 * Named regular expressions pull values out of unstructured text. Each pattern
 * captures one field; when the pattern matches more than once the field holds
 * an array of matches.
 */

import type { TextPattern } from '@scriptetl/shared'

import type { ParseOutcome } from './json.js'

export function parseTextPayload(text: string, patterns: TextPattern[]): ParseOutcome {
  const warnings: string[] = []
  const data: Record<string, unknown> = {}

  for (const pattern of patterns) {
    const expression = pattern.pattern.trim()
    if (expression === '') continue

    let regex: RegExp
    try {
      regex = new RegExp(expression, 'gm')
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      warnings.push(`Pattern for "${pattern.field}" is invalid: ${detail}`)
      continue
    }

    const matches: string[] = []
    let match: RegExpExecArray | null
    while ((match = regex.exec(text)) !== null) {
      const captured = match[pattern.group]
      if (captured !== undefined) matches.push(captured.trim())
      // Guard against zero-length matches looping forever.
      if (match.index === regex.lastIndex) regex.lastIndex += 1
    }

    if (matches.length === 0) {
      warnings.push(`Pattern for "${pattern.field}" did not match anything`)
      continue
    }

    data[pattern.field] = matches.length === 1 ? matches[0] : matches
  }

  return { data, warnings }
}
