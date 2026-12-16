import type { Transform } from '@scriptetl/shared'

export function defaultTransform(kind: Transform['kind']): Transform {
  switch (kind) {
    case 'trim':
      return { kind: 'trim', mode: 'both' }
    case 'case':
      return { kind: 'case', mode: 'upper' }
    case 'number':
      return { kind: 'number', decimals: 0, thousands: false }
    case 'date':
      return { kind: 'date', format: 'DD MMM YYYY' }
    case 'template':
      return { kind: 'template', template: '' }
  }
}
