/**
 * The Scriptable emitter.
 *
 * Turns the canvas element tree into the Scriptable widget API calls that
 * build the same layout. The widget is a vertical `ListWidget`; a container
 * becomes a `WidgetStack`, which lays out horizontally by default and
 * vertically when `layoutVertically()` is called.
 */

import type {
  ColorToken,
  ElementNode,
  FontToken,
  SourceConfig,
  TextElement,
  TextStyle,
} from '@scriptetl/shared'

/** Font tokens that map onto a preferred iOS font. */
const PREFERRED_FONTS: Partial<Record<FontToken, string>> = {
  body: 'body',
  caption: 'caption1',
  caption2: 'caption2',
  footnote: 'footnote',
  headline: 'headline',
  subheadline: 'subheadline',
  title1: 'title1',
  title2: 'title2',
  title3: 'title3',
}

/** Point size for each font token, used when a weight has to be applied. */
const FONT_SIZES: Record<FontToken, number> = {
  body: 17,
  caption: 12,
  caption2: 11,
  footnote: 13,
  headline: 17,
  subheadline: 15,
  title1: 28,
  title2: 22,
  title3: 20,
  monospace: 15,
  custom: 16,
}

class NameCounter {
  private value = 0
  next(): number {
    this.value += 1
    return this.value
  }
}

/**
 * Emit the statements that add `nodes` to `target`.
 * `target` is an expression such as `widget` or `stack`.
 */
export function emitElements(
  nodes: ElementNode[],
  target: string,
  sources: SourceConfig[] = [],
): string[] {
  const counter = new NameCounter()
  return emitList(nodes, target, counter, 1, sources)
}

function emitList(
  nodes: ElementNode[],
  target: string,
  counter: NameCounter,
  depth: number,
  sources: SourceConfig[],
): string[] {
  const lines: string[] = []
  for (const node of nodes) {
    lines.push(...emitNode(node, target, counter, depth, sources))
  }
  return lines
}

function indent(lines: string[], depth: number): string[] {
  const pad = '  '.repeat(depth)
  return lines.map((line) => `${pad}${line}`)
}

function emitNode(
  node: ElementNode,
  target: string,
  counter: NameCounter,
  depth: number,
  sources: SourceConfig[],
): string[] {
  switch (node.type) {
    case 'text':
      return emitText(node, target, counter)
    case 'image':
      return emitImage(node, target, counter)
    case 'spacer':
      return node.size === undefined
        ? [`${target}.addSpacer()`]
        : [`${target}.addSpacer(${node.size})`]
    case 'divider':
      return emitDivider(node, target, counter)
    case 'chart':
      return emitChart(node, target, counter, sources)

    case 'table':
      return emitTable(node, target, counter, sources)

    case 'container': {
      const name = `el_${counter.next()}`
      const lines: string[] = [`const ${name} = ${target}.addStack()`]

      if (node.axis === 'vertical') lines.push(`${name}.layoutVertically()`)
      if (node.spacing > 0) lines.push(`${name}.spacing = ${node.spacing}`)

      if (node.alignment === 'center') lines.push(`${name}.centerAlignContent()`)
      else if (node.alignment === 'end') lines.push(`${name}.bottomAlignContent()`)

      lines.push(...emitList(node.children, name, counter, depth, sources))
      return lines
    }
  }
}

/* ------------------------------------------------------------------ */
/* Text                                                                */
/* ------------------------------------------------------------------ */

function emitText(node: TextElement, target: string, counter: NameCounter): string[] {
  const name = `el_${counter.next()}`
  const lines = [`const ${name} = ${target}.addText(${textExpression(node)})`]

  lines.push(`${name}.font = ${fontExpression(node.style)}`)

  const color = colorExpression(node.style.color, node.style.colorHex)
  if (color) lines.push(`${name}.textColor = ${color}`)

  if (node.style.lineLimit && node.style.lineLimit > 0) {
    lines.push(`${name}.lineLimit = ${node.style.lineLimit}`)
  }

  if (node.style.alignment === 'center') lines.push(`${name}.centerAlignText()`)
  else if (node.style.alignment === 'right') lines.push(`${name}.rightAlignText()`)

  return lines
}

/** The expression that produces the text to display. */
export function textExpression(node: TextElement): string {
  switch (node.content.kind) {
    case 'literal':
      return JSON.stringify(node.content.value)
    case 'field':
      return `display(pick(record, ${JSON.stringify(node.content.path)}), ${JSON.stringify(
        node.content.fallback ?? '—',
      )})`
    case 'template':
      return `templateText(${JSON.stringify(node.content.value)}, record)`
  }
}

/** The Scriptable `Font` expression for a text style. */
export function fontExpression(style: TextStyle): string {
  const size = style.font === 'custom' ? (style.size ?? 16) : FONT_SIZES[style.font]
  const monospaced = style.font === 'monospace'

  // The preferred fonts carry the exact iOS metrics, so they are used as-is
  // whenever the default weight and style are wanted.
  const preferred = PREFERRED_FONTS[style.font]
  if (preferred && style.weight === 'regular' && !style.italic) {
    return `Font.${preferred}()`
  }

  const family = monospaced ? 'Monospaced' : ''
  switch (style.weight) {
    case 'bold':
      return `Font.bold${family}SystemFont(${size})`
    case 'semibold':
      return `Font.semibold${family}SystemFont(${size})`
    case 'medium':
      return `Font.medium${family}SystemFont(${size})`
    default:
      return style.italic ? `Font.italicSystemFont(${size})` : `Font.systemFont(${size})`
  }
}

/** The Scriptable `Color` expression, or `null` to keep the default colour. */
export function colorExpression(token: ColorToken, hex?: string): string | null {
  switch (token) {
    case 'primary':
      // The default label colour already adapts to light and dark appearance.
      return null
    case 'secondary':
      return 'Color.dynamic(new Color("#3C3C4399"), new Color("#EBEBF599"))'
    case 'tertiary':
      return 'Color.dynamic(new Color("#3C3C434D"), new Color("#EBEBF530"))'
    case 'accent':
      return 'Color.blue()'
    case 'success':
      return 'Color.green()'
    case 'warning':
      return 'Color.orange()'
    case 'danger':
      return 'Color.red()'
    case 'label':
      return 'Color.dynamic(Color.black(), Color.white())'
    case 'custom':
      return hex ? `new Color(${JSON.stringify(hex)})` : null
  }
}

/* ------------------------------------------------------------------ */
/* Image                                                               */
/* ------------------------------------------------------------------ */

function emitImage(
  node: Extract<ElementNode, { type: 'image' }>,
  target: string,
  counter: NameCounter,
): string[] {
  const imageVar = `img_${counter.next()}`
  const name = `el_${counter.next()}`

  const urlExpression = node.urlFromField
    ? `display(pick(record, ${JSON.stringify(node.urlFromField)}), "")`
    : JSON.stringify(node.url ?? '')

  // The cache target names the cache file, so it has to be stable across runs.
  const cacheTarget = node.urlFromField ?? 'image'
  const cache = node.cache === false ? 'false' : 'true'

  const lines: string[] = [
    `const ${imageVar} = await loadImage(${urlExpression}, ${JSON.stringify(cacheTarget)}, ${cache})`,
    `if (${imageVar}) {`,
    ...indent([`const ${name} = ${target}.addImage(${imageVar})`], 1),
  ]

  const body: string[] = []
  const { width, height } = node.style
  if (width !== undefined || height !== undefined) {
    body.push(`${name}.imageSize = new Size(${width ?? 0}, ${height ?? 0})`)
  }
  if (node.style.cornerRadius > 0) body.push(`${name}.cornerRadius = ${node.style.cornerRadius}`)
  if (node.style.fit === 'fill') body.push(`${name}.applyFillingContentMode()`)
  else body.push(`${name}.applyFittingContentMode()`)
  if (node.style.opacity < 1) body.push(`${name}.imageOpacity = ${node.style.opacity}`)

  lines.push(...indent(body, 1))
  lines.push('}')
  return lines
}

/* ------------------------------------------------------------------ */
/* Chart                                                               */
/* ------------------------------------------------------------------ */

function emitChart(
  node: Extract<ElementNode, { type: 'chart' }>,
  target: string,
  counter: NameCounter,
  sources: SourceConfig[],
): string[] {
  const name = `el_${counter.next()}`

  const config = JSON.stringify({
    kind: node.kind,
    labelField: node.labelField,
    valueField: node.valueField,
    dateField: node.dateField,
    maxValue: node.maxValue,
    aggregate: node.aggregate,
    width: node.style.width,
    height: node.style.height,
    palette: node.style.palette,
    showLabels: node.style.showLabels,
    showAxis: node.style.showAxis,
    lineWidth: node.style.lineWidth,
    cornerRadius: node.style.cornerRadius,
    thickness: node.style.thickness,
    showValue: node.style.showValue,
    recordPrefix: node.recordsSource,
    recordsField: node.recordsField,
  })

  // The chart plots one source's list of records, unless a field holds the
  // list instead. An empty source key means the first source.
  const source = node.recordsSource
    ? sources.find((item) => item.key === node.recordsSource)
    : sources[0]
  const records = node.recordsField
    ? source
      ? `pickRecordList(record[${JSON.stringify(source.key)}], ${JSON.stringify(source.key)}, ${JSON.stringify(node.recordsField)})`
      : '[]'
    : source
      ? `records_${source.key.replace(/[^a-zA-Z0-9_]/g, '_')}`
      : '[]'

  return [
    `const ${name} = drawChart(${records}, ${config})`,
    `if (${name}) {`,
    ...indent([`const ${name}_image = ${target}.addImage(${name})`], 1),
    ...indent([`${name}_image.imageSize = new Size(${node.style.width}, ${node.style.height})`], 1),
    '}',
  ]
}

/* ------------------------------------------------------------------ */
/* Table                                                               */
/* ------------------------------------------------------------------ */

function emitTable(
  node: Extract<ElementNode, { type: 'table' }>,
  target: string,
  counter: NameCounter,
  sources: SourceConfig[],
): string[] {
  const name = `el_${counter.next()}`

  const element = JSON.stringify({
    columns: node.columns,
    rowCount: node.rowCount,
    style: node.style,
    recordsSource: node.recordsSource,
  })

  // The table shows one source's records.
  const source = sources.find((item) => item.key === node.recordsSource)
  const records = source ? `records_${source.key.replace(/[^a-zA-Z0-9_]/g, '_')}` : '[]'

  return [
    `const ${name} = drawTable(${records}, ${element})`,
    `if (${name}) {`,
    ...indent([`const ${name}_image = ${target}.addImage(${name})`], 1),
    ...indent([`${name}_image.imageSize = new Size(${node.style.width}, ${node.style.height})`], 1),
    '}',
  ]
}

/* ------------------------------------------------------------------ */
/* Divider                                                             */
/* ------------------------------------------------------------------ */

function emitDivider(
  node: Extract<ElementNode, { type: 'divider' }>,
  target: string,
  counter: NameCounter,
): string[] {
  const name = `el_${counter.next()}`
  const color = colorExpression(node.color) ?? 'Color.lightGray()'

  return [
    `const ${name} = ${target}.addStack()`,
    `${name}.borderWidth = 1`,
    `${name}.borderColor = ${color}`,
    `${name}.size = new Size(0, 1)`,
  ]
}
