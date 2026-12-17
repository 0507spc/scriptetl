/**
 * JSON / REST adapter.
 *
 * The payload is parsed as JSON. Some APIs wrap their data in an envelope
 * (`{ data: { ... } }`); the envelope is unwrapped when it is unambiguous, so
 * field paths stay short.
 */

export interface ParseOutcome {
  data: unknown
  warnings: string[]
}

export function parseJsonPayload(text: string): ParseOutcome {
  const trimmed = text.trim()
  if (trimmed === '') {
    throw new Error('The response body was empty')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    const head = trimmed.replace(/\s+/g, ' ').slice(0, 160)
    throw new Error(
      `The response is not valid JSON: ${detail}${head ? ` (body starts: ${head})` : ''}`,
    )
  }

  return { data: unwrapEnvelope(parsed), warnings: [] }
}

/**
 * Unwrap a single-key envelope such as `{ "data": [...] }`.
 * Only applied when the wrapper is the only key and the inner value is an
 * object or array — otherwise the wrapper is meaningful and is kept.
 */
export function unwrapEnvelope(payload: unknown): unknown {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return payload

  const entries = Object.entries(payload as Record<string, unknown>)
  if (entries.length !== 1) return payload

  const [key, value] = entries[0] as [string, unknown]
  if (key !== 'data' && key !== 'result' && key !== 'results' && key !== 'items') return payload
  if (!value || typeof value !== 'object') return payload

  return value
}
