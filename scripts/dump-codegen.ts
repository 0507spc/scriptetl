import { generateScript } from '../packages/etl/src/codegen/index.js'
import type { SourceConfig } from '../packages/shared/src/index.js'

const source: SourceConfig = {
  id: 'src',
  kind: 'rest',
  name: 'Test',
  http: { url: 'https://example.com/data.json', method: 'GET', headers: [] },
  transforms: [],
  cacheTtlSeconds: 300,
  noCache: false,
}

const code = generateScript({
  projectName: 'Weather',
  source,
  elements: [
    {
      id: 'a',
      type: 'text',
      content: { kind: 'field', path: 'user.name' },
      style: {
        font: 'body',
        weight: 'regular',
        italic: false,
        color: 'primary',
        alignment: 'left',
      },
    },
  ],
  settings: { size: 'medium', theme: 'auto', margin: 16, previewWithSampleData: true },
})
console.log(code)
