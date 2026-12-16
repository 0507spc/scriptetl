/**
 * The generated script only uses APIs that Scriptable actually has.
 *
 * The drawing API is small and easy to get wrong — a method that looks
 * plausible but does not exist throws on the device, not in the editor.
 */

import { describe, expect, it } from 'vitest'

import type { ElementNode, SourceConfig, WidgetSettings } from '@scriptetl/shared'

import { generateScript } from '../src/codegen/index.js'

const SETTINGS: WidgetSettings = {
  size: 'medium',
  theme: 'auto',
  margin: 16,
  previewWithSampleData: true,
}

const SOURCE: SourceConfig = {
  id: 'src',
  kind: 'rest',
  name: 'Test',
  key: 'test',
  http: { url: 'https://example.com/data.json', method: 'GET', headers: [] },
  transforms: [],
  cacheTtlSeconds: 300,
  noCache: false,
}

/** Every method Scriptable's drawing classes have. */
const DRAW_CONTEXT_METHODS = new Set([
  'addPath',
  'drawImageAtPoint',
  'drawImageInRect',
  'drawText',
  'drawTextInRect',
  'fill',
  'fillEllipse',
  'fillPath',
  'fillRect',
  'getImage',
  'setFillColor',
  'setFont',
  'setFontSize',
  'setLineWidth',
  'setStrokeColor',
  'setTextAlignedCenter',
  'setTextAlignedLeft',
  'setTextAlignedRight',
  'setTextColor',
  'stroke',
  'strokeEllipse',
  'strokePath',
  'strokeRect',
])

const PATH_METHODS = new Set([
  'addCurve',
  'addEllipse',
  'addLine',
  'addLines',
  'addQuadCurve',
  'addRect',
  'addRects',
  'addRoundedRect',
  'closeSubpath',
  'move',
])

const FONT_METHODS = new Set([
  'blackMonospacedSystemFont',
  'blackRoundedSystemFont',
  'blackSystemFont',
  'body',
  'boldMonospacedSystemFont',
  'boldRoundedSystemFont',
  'boldSystemFont',
  'callout',
  'caption1',
  'caption2',
  'footnote',
  'headline',
  'heavyMonospacedSystemFont',
  'heavyRoundedSystemFont',
  'heavySystemFont',
  'italicSystemFont',
  'largeTitle',
  'lightMonospacedSystemFont',
  'lightRoundedSystemFont',
  'lightSystemFont',
  'mediumMonospacedSystemFont',
  'mediumRoundedSystemFont',
  'mediumSystemFont',
  'regularMonospacedSystemFont',
  'regularRoundedSystemFont',
  'regularSystemFont',
  'semiboldMonospacedSystemFont',
  'semiboldRoundedSystemFont',
  'semiboldSystemFont',
  'subheadline',
  'systemFont',
  'thinMonospacedSystemFont',
  'thinRoundedSystemFont',
  'thinSystemFont',
  'title1',
  'title2',
  'title3',
  'ultraLightMonospacedSystemFont',
  'ultraLightRoundedSystemFont',
  'ultraLightSystemFont',
])

const COLOR_METHODS = new Set([
  'black',
  'blue',
  'brown',
  'clear',
  'cyan',
  'darkGray',
  'dynamic',
  'gray',
  'green',
  'lightGray',
  'magenta',
  'orange',
  'purple',
  'red',
  'white',
  'yellow',
])

function chartElement(kind: 'bar' | 'line' | 'heatmap' | 'gauge'): ElementNode {
  return {
    id: 'chart',
    type: 'chart',
    kind,
    recordsSource: 'test',
    recordsField: '',
    labelField: 'name',
    valueField: 'score',
    dateField: 'day',
    maxValue: 100,
    aggregate: 'first',
    style: {
      width: 300,
      height: 150,
      palette: ['#EBEDF0', '#9BE9A8', '#40C463', '#30A14E', '#216E39'],
      showLabels: true,
      showAxis: true,
      lineWidth: 2,
      cornerRadius: 3,
      thickness: 12,
      showValue: true,
    },
  }
}

/** Every method call matching a pattern in the generated code. */
function calls(code: string, pattern: RegExp): string[] {
  return [...code.matchAll(pattern)].map((match) => match[1] ?? '')
}

describe('the Scriptable API', () => {
  const kinds = ['bar', 'line', 'heatmap', 'gauge'] as const

  for (const kind of kinds) {
    it(`uses only real drawing methods in a ${kind} chart`, () => {
      const code = generateScript({
        projectName: 'Charts',
        sources: [SOURCE],
        elements: [chartElement(kind)],
        settings: SETTINGS,
      })

      const contextCalls = calls(code, /context\.([A-Za-z0-9_]+)\(/g)
      for (const call of contextCalls) {
        expect(DRAW_CONTEXT_METHODS.has(call), `context.${call} is not a DrawContext method`).toBe(
          true,
        )
      }

      const pathCalls = calls(code, /path\.([A-Za-z0-9_]+)\(/g)
      for (const call of pathCalls) {
        expect(PATH_METHODS.has(call), `path.${call} is not a Path method`).toBe(true)
      }

      const fontCalls = calls(code, /Font\.([A-Za-z0-9_]+)\(/g)
      for (const call of fontCalls) {
        expect(FONT_METHODS.has(call), `Font.${call} is not a Font method`).toBe(true)
      }

      const colorCalls = calls(code, /Color\.([A-Za-z0-9_]+)\(/g)
      for (const call of colorCalls) {
        expect(COLOR_METHODS.has(call), `Color.${call} is not a Color method`).toBe(true)
      }
    })
  }

  it('does not reach for globals Scriptable may not have', () => {
    const code = generateScript({
      projectName: 'Charts',
      sources: [SOURCE],
      elements: [chartElement('gauge')],
      settings: SETTINGS,
    })

    expect(code).not.toContain('new URL(')
    expect(code).not.toContain('toLocaleString(')
    expect(code).not.toContain('setLineCap')
  })
})
