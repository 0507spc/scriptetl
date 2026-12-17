/**
 * Validation for source configs and element trees.
 *
 * The same rules run in the editor (to show inline hints) and on the server
 * (to reject malformed payloads), so a project that passes in the browser is
 * always accepted by the API.
 */

import { z } from 'zod'

export interface ValidationIssue {
  /** Dotted path of the offending value, e.g. `http.url`. */
  path: string
  message: string
}

export interface ValidationResult {
  valid: boolean
  issues: ValidationIssue[]
}

const httpMethodSchema = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])

const headerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, 'Header name is required'),
  value: z.string(),
  enabled: z.boolean(),
})

const httpSchema = z.object({
  // The URL is checked in the superRefine below, where the source kind is
  // known: `rest` and `html` need one, while other kinds may leave it empty.
  url: z.string(),
  method: httpMethodSchema,
  headers: z.array(headerSchema),
  body: z.string().optional(),
})

const selectorSchema = z.object({
  id: z.string().min(1),
  field: z.string().min(1, 'Field name is required'),
  selector: z.string().min(1, 'Selector is required'),
  attribute: z.string().optional(),
  multiple: z.boolean(),
})

const patternSchema = z.object({
  id: z.string().min(1),
  field: z.string().min(1, 'Field name is required'),
  pattern: z.string().min(1, 'Pattern is required').refine(isValidRegExp, {
    message: 'Invalid regular expression',
  }),
  group: z.number().int().min(0),
})

const csvSchema = z.object({
  delimiter: z.enum([',', ';', '\t', '|']),
  hasHeader: z.boolean(),
  skipRows: z.number().int().min(0).max(100),
})

const transformSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('trim'),
    mode: z.enum(['both', 'start', 'end']),
  }),
  z.object({
    kind: z.literal('case'),
    mode: z.enum(['upper', 'lower', 'title']),
  }),
  z.object({
    kind: z.literal('number'),
    decimals: z.number().int().min(0).max(10),
    thousands: z.boolean(),
    prefix: z.string().optional(),
    suffix: z.string().optional(),
  }),
  z.object({
    kind: z.literal('date'),
    format: z.string().min(1),
  }),
  z.object({
    kind: z.literal('template'),
    template: z.string(),
  }),
])

const transformRuleSchema = z.object({
  id: z.string().min(1),
  path: z.string().min(1, 'Transform target is required'),
  transform: transformSchema,
})

export const sourceSchema = z
  .object({
    id: z.string().min(1),
    kind: z.enum(['rest', 'html', 'csv', 'text', 'file']),
    name: z.string().min(1, 'Source name is required'),
    http: httpSchema.optional(),
    selectors: z.array(selectorSchema).optional(),
    patterns: z.array(patternSchema).optional(),
    csv: csvSchema.optional(),
    fileName: z.string().optional(),
    mimeType: z.string().optional(),
    transforms: z.array(transformRuleSchema),
    cacheTtlSeconds: z.number().int().min(0).max(86400),
    noCache: z.boolean(),
  })
  .superRefine((source, ctx) => {
    const url = source.http?.url?.trim() ?? ''
    const hasUrl = url.length > 0

    if (hasUrl && !isHttpUrl(url)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['http', 'url'],
        message: 'Enter a valid http(s) URL',
      })
    }

    if (source.kind === 'rest' || source.kind === 'html') {
      if (!hasUrl) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['http', 'url'],
          message: 'URL is required',
        })
      }
    }
    if (source.kind === 'html' && (!source.selectors || source.selectors.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['selectors'],
        message: 'Add at least one selector to extract data from the page',
      })
    }
    if (source.kind === 'text' && (!source.patterns || source.patterns.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['patterns'],
        message: 'Add at least one pattern to extract data from the text',
      })
    }
    if (source.kind === 'file' && !source.fileName && !hasUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fileName'],
        message: 'Choose a file to read',
      })
    }
  })

export type SourceInput = z.input<typeof sourceSchema>

/** Validate a source config, returning issues rather than throwing. */
export function validateSource(input: unknown): ValidationResult {
  const parsed = sourceSchema.safeParse(input)
  if (parsed.success) return { valid: true, issues: [] }
  return { valid: false, issues: toIssues(parsed.error) }
}

/** True when the source is complete enough to be run. */
export function isSourceRunnable(source: {
  kind: string
  http?: { url?: string }
  fileName?: string
}): boolean {
  switch (source.kind) {
    case 'rest':
    case 'html':
      return Boolean(source.http?.url && source.http.url.trim().length > 0)
    case 'file':
      return Boolean(source.fileName)
    case 'csv':
    case 'text':
      return true
    default:
      return false
  }
}

function toIssues(error: z.ZodError): ValidationIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }))
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function isValidRegExp(value: string): boolean {
  try {
    RegExp(value)
    return true
  } catch {
    return false
  }
}
