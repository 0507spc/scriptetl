import { describe, expect, it } from 'vitest'

import type { ElementNode, SourceConfig, WidgetSettings } from '@scriptetl/shared'

import {
  colorExpression,
  emitElements,
  fontExpression,
  generateScript,
} from '../src/codegen/index.js'

const SETTINGS: WidgetSettings = {
  size: 'medium',
  theme: 'auto',
  margin: 16,
  previewWithSampleData: true,
}

function text(id: string, path?: string): ElementNode {
  return {
    id,
    type: 'text',
    content: path ? { kind: 'field', path } : { kind: 'literal', value: 'Hello' },
    style: { font: 'body', weight: 'regular', italic: false, color: 'primary', alignment: 'left' },
  }
}

function source(overrides: Partial<SourceConfig> = {}): SourceConfig {
  return {
    id: 'src',
    kind: 'rest',
    name: 'Test',
    key: 'test',
    http: { url: 'https://example.com/data.json', method: 'GET', headers: [] },
    transforms: [],
    cacheTtlSeconds: 300,
    noCache: false,
    ...overrides,
  }
}

/** The generated script must be syntactically valid JavaScript. */
function expectValidJs(code: string): void {
  expect(() => new Function(`return (async () => {\n${code}\n})()`)).not.toThrow()
}

describe('element emission', () => {
  it('emits a text element', () => {
    const lines = emitElements([text('a')], 'widget')
    expect(lines[0]).toBe('const el_1 = widget.addText("Hello")')
    expect(lines).toContain('el_1.font = Font.body()')
  })

  it('emits a data-bound text element', () => {
    const lines = emitElements([text('a', 'user.name')], 'widget')
    expect(lines[0]).toBe('const el_1 = widget.addText(display(pick(record, "user.name"), "—"))')
  })

  it('emits a template', () => {
    const node: ElementNode = {
      id: 'a',
      type: 'text',
      content: { kind: 'template', value: 'Hi {{user.name}}' },
      style: {
        font: 'body',
        weight: 'regular',
        italic: false,
        color: 'primary',
        alignment: 'left',
      },
    }
    expect(emitElements([node], 'widget')[0]).toBe(
      'const el_1 = widget.addText(templateText("Hi {{user.name}}", record))',
    )
  })

  it('emits a vertical stack', () => {
    const container: ElementNode = {
      id: 'row',
      type: 'container',
      axis: 'vertical',
      spacing: 8,
      alignment: 'start',
      children: [text('a')],
    }
    const lines = emitElements([container], 'widget')
    expect(lines).toContain('const el_1 = widget.addStack()')
    expect(lines).toContain('el_1.layoutVertically()')
    expect(lines).toContain('el_1.spacing = 8')
    expect(lines.some((line) => line.includes('el_1.addText'))).toBe(true)
  })

  it('emits a horizontal stack without layoutVertically', () => {
    const container: ElementNode = {
      id: 'row',
      type: 'container',
      axis: 'horizontal',
      spacing: 0,
      alignment: 'start',
      children: [],
    }
    const lines = emitElements([container], 'widget')
    expect(lines).toContain('const el_1 = widget.addStack()')
    expect(lines.some((line) => line.includes('layoutVertically'))).toBe(false)
  })

  it('emits an image with its modifiers', () => {
    const image: ElementNode = {
      id: 'img',
      type: 'image',
      url: 'https://example.com/a.png',
      style: { width: 64, height: 64, cornerRadius: 8, fit: 'fill', opacity: 0.9 },
    }
    const lines = emitElements([image], 'widget')
    const trimmed = lines.map((line) => line.trim())
    expect(trimmed).toContain(
      'const img_1 = await loadImage("https://example.com/a.png", "image", true)',
    )
    expect(trimmed).toContain('el_2.imageSize = new Size(64, 64)')
    expect(trimmed).toContain('el_2.cornerRadius = 8')
    expect(trimmed).toContain('el_2.applyFillingContentMode()')
    expect(trimmed).toContain('el_2.imageOpacity = 0.9')
  })

  it('emits a spacer and a divider', () => {
    const spacer: ElementNode = { id: 's', type: 'spacer', size: 12 }
    const divider: ElementNode = { id: 'd', type: 'divider', color: 'tertiary' }
    const lines = emitElements([spacer, divider], 'widget')
    expect(lines).toContain('widget.addSpacer(12)')
    expect(lines).toContain('el_1.borderWidth = 1')
    expect(lines).toContain('el_1.size = new Size(0, 1)')
  })
})

describe('fonts and colours', () => {
  it('uses the preferred iOS font when possible', () => {
    expect(
      fontExpression({
        font: 'headline',
        weight: 'regular',
        italic: false,
        color: 'primary',
        alignment: 'left',
      }),
    ).toBe('Font.headline()')
  })

  it('uses a weighted system font when a weight is set', () => {
    expect(
      fontExpression({
        font: 'body',
        weight: 'bold',
        italic: false,
        color: 'primary',
        alignment: 'left',
      }),
    ).toBe('Font.boldSystemFont(17)')
  })

  it('uses a monospaced font for monospace text', () => {
    expect(
      fontExpression({
        font: 'monospace',
        weight: 'semibold',
        italic: false,
        color: 'primary',
        alignment: 'left',
      }),
    ).toBe('Font.semiboldMonospacedSystemFont(15)')
  })

  it('leaves the primary colour to the widget default', () => {
    expect(colorExpression('primary')).toBeNull()
  })

  it('uses adaptive colours for secondary and tertiary', () => {
    expect(colorExpression('secondary')).toContain('Color.dynamic')
    expect(colorExpression('tertiary')).toContain('Color.dynamic')
  })

  it('uses a custom hex colour', () => {
    expect(colorExpression('custom', '#0A84FF')).toBe('new Color("#0A84FF")')
  })
})

describe('script assembly', () => {
  it('produces valid JavaScript for a REST source', () => {
    const code = generateScript({
      projectName: 'Weather',
      sources: [source()],
      elements: [text('a', 'user.name')],
      settings: SETTINGS,
    })
    expectValidJs(code)
    expect(code).toContain('new Request("https://example.com/data.json")')
    expect(code).toContain('await request.loadJSON()')
    expect(code).toContain('Script.setWidget(widget)')
    expect(code).toContain('await main()')
  })

  it('emits request headers', () => {
    const code = generateScript({
      projectName: 'Auth',
      sources: [
        source({
          http: {
            url: 'https://example.com/data',
            method: 'GET',
            headers: [{ id: 'h1', name: 'Authorization', value: 'Bearer abc', enabled: true }],
          },
        }),
      ],
      elements: [],
      settings: SETTINGS,
    })
    expectValidJs(code)
    expect(code).toContain('"Authorization": "Bearer abc"')
  })

  it('emits a CSV source', () => {
    const code = generateScript({
      projectName: 'Rows',
      sources: [
        source({
          kind: 'csv',
          http: { url: 'https://example.com/data.csv', method: 'GET', headers: [] },
          csv: { delimiter: ';', hasHeader: true, skipRows: 1 },
        }),
      ],
      elements: [],
      settings: SETTINGS,
    })
    expectValidJs(code)
    expect(code).toContain('csvToRecords(text, ";", true, 1)')
  })

  it('emits an HTML source with its selectors', () => {
    const code = generateScript({
      projectName: 'Scrape',
      sources: [
        source({
          kind: 'html',
          http: { url: 'https://example.com', method: 'GET', headers: [] },
          selectors: [{ id: 's1', field: 'title', selector: '.title', multiple: false }],
        }),
      ],
      elements: [],
      settings: SETTINGS,
    })
    expectValidJs(code)
    expect(code).toContain('extractHtml(html, [{"id":"s1","field":"title"')
    expect(code).toContain('"field":"title"')
  })

  it('emits a text source with its patterns', () => {
    const code = generateScript({
      projectName: 'Log',
      sources: [
        source({
          kind: 'text',
          http: { url: 'https://example.com/log.txt', method: 'GET', headers: [] },
          patterns: [{ id: 'p1', field: 'temp', pattern: 'Temp:\\s*(\\d+)', group: 1 }],
        }),
      ],
      elements: [],
      settings: SETTINGS,
    })
    expectValidJs(code)
    expect(code).toContain('extractText(text, [{"id":"p1","field":"temp"')
  })

  it('emits a local file source that reads from the iCloud folder', () => {
    const code = generateScript({
      projectName: 'Local',
      sources: [
        source({
          kind: 'file',
          fileName: 'data.csv',
          mimeType: 'text/csv',
          http: undefined,
        }),
      ],
      elements: [],
      settings: SETTINGS,
    })
    expectValidJs(code)
    expect(code).toContain('FileManager.iCloud().joinPath(fileName)')
    expect(code).toContain('"data.csv"')
  })

  it('emits the transform table', () => {
    const code = generateScript({
      projectName: 'Transformed',
      sources: [
        source({
          transforms: [
            { id: 't1', path: 'user.name', transform: { kind: 'case', mode: 'upper' } },
            {
              id: 't2',
              path: 'price',
              transform: { kind: 'number', decimals: 2, thousands: true, prefix: '$' },
            },
          ],
        }),
      ],
      elements: [],
      settings: SETTINGS,
    })
    expectValidJs(code)
    expect(code).toContain('const TRANSFORMS = {')
    // The path has to travel with the rule, otherwise the runtime cannot
    // find the field to transform.
    expect(code).toContain('{"kind":"case","mode":"upper","path":"user.name"}')
    expect(code).toContain(
      'record["test"] = applyTransforms(primaryRecord(sources["test"]), TRANSFORMS["test"])',
    )
  })

  it('emits the widget padding', () => {
    const code = generateScript({
      projectName: 'Padded',
      sources: [source()],
      elements: [],
      settings: { ...SETTINGS, margin: 8 },
    })
    expect(code).toContain('widget.setPadding(8, 8, 8, 8)')
  })

  it('stays valid when there is no source at all', () => {
    const code = generateScript({
      projectName: 'Empty',
      sources: [],
      elements: [text('a')],
      settings: SETTINGS,
    })
    expectValidJs(code)
    expect(code).toContain('Script.setWidget(widget)')
  })
})
