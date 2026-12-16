/**
 * HTML adapter.
 *
 * CSS selectors pull values out of a page. Each rule names a field and a
 * selector; the value is the element's text unless an attribute is given.
 */

import type { SelectorRule } from '@scriptetl/shared'

import type { ParseOutcome } from './json.js'

/**
 * Extract values from a page.
 *
 * The HTML parser is imported lazily — it is only needed for HTML sources and
 * for local HTML files, and it is the heaviest dependency in the engine.
 */
export async function parseHtmlPayload(html: string, rules: SelectorRule[]): Promise<ParseOutcome> {
  const { parse: parseHtml } = await import('node-html-parser')

  const warnings: string[] = []
  if (!html.trim()) {
    throw new Error('The page was empty')
  }

  const root = parseHtml(html, {
    comment: false,
    blockTextElements: { script: false, noscript: false, style: false, pre: true },
  })

  const data: Record<string, unknown> = {}

  for (const rule of rules) {
    const selector = rule.selector.trim()
    if (selector === '') continue

    try {
      if (rule.multiple) {
        const matches = root.querySelectorAll(selector)
        if (matches.length === 0) {
          warnings.push(`No element matched "${selector}"`)
          data[rule.field] = []
          continue
        }
        data[rule.field] = matches.map((node) => readValue(node, rule.attribute))
      } else {
        const match = root.querySelector(selector)
        if (!match) {
          warnings.push(`No element matched "${selector}"`)
          continue
        }
        data[rule.field] = readValue(match, rule.attribute)
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error)
      warnings.push(`Selector "${selector}" is invalid: ${detail}`)
    }
  }

  return { data, warnings }
}

function readValue(
  node: { text: string; getAttribute(name: string): string | undefined },
  attribute?: string,
): string {
  if (attribute) {
    const value = node.getAttribute(attribute)
    return value ?? ''
  }
  return node.text.trim()
}
