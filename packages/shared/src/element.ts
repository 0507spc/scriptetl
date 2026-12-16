/**
 * The canvas element tree.
 *
 * The canvas is a tree of elements that maps directly onto Scriptable's
 * `ListView` children. A container becomes a `VStack`/`HStack`, a text element
 * becomes a `Text`, an image becomes an `Image`, and so on.
 *
 * Every element carries a stable `id` so the editor can reorder, nest, and
 * select without relying on array positions.
 */

import type { FieldNode } from './field.js'
import { createId } from './ids.js'

export type ElementType = 'text' | 'image' | 'spacer' | 'divider' | 'container' | 'chart' | 'table'

/** Which stack axis a container lays its children out on. */
export type Axis = 'vertical' | 'horizontal'

export type Alignment = 'start' | 'center' | 'end'

/** Text alignment — horizontal, in the sense of a text block's own lines. */
export type TextAlignment = 'left' | 'center' | 'right'

/** Where a value comes from. */
export type Content =
  | { kind: 'literal'; value: string }
  | { kind: 'field'; path: string; fallback?: string }
  | { kind: 'template'; value: string }

export type FontToken =
  | 'body'
  | 'caption'
  | 'caption2'
  | 'footnote'
  | 'headline'
  | 'subheadline'
  | 'title1'
  | 'title2'
  | 'title3'
  | 'monospace'
  | 'custom'

export type FontWeight = 'regular' | 'medium' | 'semibold' | 'bold'

export type ColorToken =
  | 'primary'
  | 'secondary'
  | 'tertiary'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger'
  | 'label'
  | 'custom'

export interface Padding {
  top: number
  right: number
  bottom: number
  left: number
}

export interface TextStyle {
  font: FontToken
  /** Point size, used when `font` is `custom`. */
  size?: number
  weight: FontWeight
  italic: boolean
  color: ColorToken
  /** Hex colour, used when `color` is `custom`. */
  colorHex?: string
  alignment: TextAlignment
  /** Truncate after N lines. */
  lineLimit?: number
}

export type ImageFit = 'fit' | 'fill' | 'stretch'

export interface ImageStyle {
  width?: number
  height?: number
  cornerRadius: number
  fit: ImageFit
  opacity: number
}

export interface ElementBase {
  id: string
  type: ElementType
  /** Outer spacing around the element, in points. */
  margin?: Padding
  /** The field this element is bound to, if any. Used for live preview. */
  binding?: { path: string }
}

export interface TextElement extends ElementBase {
  type: 'text'
  content: Content
  style: TextStyle
}

export interface ImageElement extends ElementBase {
  type: 'image'
  /** URL, or the path of a local file in the Scriptable iCloud folder. */
  url?: string
  /** Bind the image source to a field instead of a fixed URL. */
  urlFromField?: string
  /**
   * Keep a copy of the image on the device, so the widget can render it
   * without going to the network. Off means the image is fetched every time.
   */
  cache?: boolean
  style: ImageStyle
}

export interface SpacerElement extends ElementBase {
  type: 'spacer'
  /** Fixed height, or `undefined` for a flexible spacer. */
  size?: number
}

export interface DividerElement extends ElementBase {
  type: 'divider'
  color: ColorToken
}

/** The kinds of chart that can be placed on the canvas. */
export type ChartKind = 'bar' | 'line' | 'heatmap' | 'gauge'

/**
 * How the records are combined into the single number a gauge shows.
 *
 * A bar or line chart uses every record separately, so this only applies to
 * the gauge.
 */
export type ChartAggregate = 'first' | 'sum' | 'average' | 'min' | 'max' | 'count'

export interface ChartStyle {
  /** Width of the chart, in points. */
  width: number
  /** Height of the chart, in points. */
  height: number
  /** Colours from the lowest bucket to the highest. */
  palette: string[]
  /** Draw the category labels under the bars. */
  showLabels: boolean
  /** Draw the value axis. */
  showAxis: boolean
  /** Width of the line, in points. */
  lineWidth: number
  /** Corner radius of the bars, in points. */
  cornerRadius: number
  /** Thickness of the gauge's arc, in points. */
  thickness: number
  /** Draw the percentage in the middle of the gauge. */
  showValue: boolean
}

export interface ChartElement extends ElementBase {
  type: 'chart'
  kind: ChartKind
  /**
   * The source whose records the chart plots. Empty means the first source
   * that has any.
   */
  recordsSource: string
  /**
   * The field holding the list of records to plot. Empty means the source's
   * own list of records.
   */
  recordsField: string
  /** The field in each record holding the category label. */
  labelField: string
  /** The field in each record holding the value. */
  valueField: string
  /** The field in each record holding the date. Only used by the heatmap. */
  dateField: string
  /**
   * The value that counts as a full gauge. The gauge shows the value as a
   * percentage of it, so 100 means "full".
   */
  maxValue: number
  /** How the records are combined into the number the gauge shows. */
  aggregate: ChartAggregate
  style: ChartStyle
}

export interface TableStyle {
  /** Width of the table, in points. */
  width: number
  /** Height of the table, in points. */
  height: number
  /** Size of the text, in points. */
  fontSize: number
  /** Height of one row, in points. */
  rowHeight: number
  /** Draw a row of column names above the table. */
  showHeader: boolean
  /** Shade every other row. */
  alternateRows: boolean
  /** Draw a line between the rows. */
  showGrid: boolean
}

export interface TableElement extends ElementBase {
  type: 'table'
  /** The source whose records are shown. */
  recordsSource: string
  /** The columns, each a field path within a record. */
  columns: string[]
  /** How many rows to show at most. */
  rowCount: number
  style: TableStyle
}

export interface ContainerElement extends ElementBase {
  type: 'container'
  axis: Axis
  /** Gap between children, in points. */
  spacing: number
  alignment: Alignment
  children: ElementNode[]
}

export type ElementNode =
  | TextElement
  | ImageElement
  | SpacerElement
  | DividerElement
  | ContainerElement
  | ChartElement
  | TableElement

/* ------------------------------------------------------------------ */
/* Defaults                                                            */
/* ------------------------------------------------------------------ */

export const DEFAULT_TEXT_STYLE: TextStyle = {
  font: 'body',
  weight: 'regular',
  italic: false,
  color: 'primary',
  alignment: 'left',
}

export const DEFAULT_IMAGE_STYLE: ImageStyle = {
  cornerRadius: 8,
  fit: 'fit',
  opacity: 1,
}

/** The colours of a heatmap, from the lowest bucket to the highest. */
export const DEFAULT_CHART_PALETTE = ['#EBEDF0', '#9BE9A8', '#40C463', '#30A14E', '#216E39']

export const DEFAULT_TABLE_STYLE: TableStyle = {
  width: 300,
  height: 120,
  fontSize: 11,
  rowHeight: 18,
  showHeader: true,
  alternateRows: true,
  showGrid: false,
}

export const DEFAULT_CHART_STYLE: ChartStyle = {
  width: 300,
  height: 150,
  palette: DEFAULT_CHART_PALETTE,
  showLabels: true,
  showAxis: true,
  lineWidth: 2,
  cornerRadius: 3,
  thickness: 12,
  showValue: true,
}

export function createTextElement(partial: Partial<TextElement> = {}): TextElement {
  return {
    id: partial.id ?? '',
    type: 'text',
    content: partial.content ?? { kind: 'literal', value: 'Text' },
    style: { ...DEFAULT_TEXT_STYLE, ...partial.style },
    ...(partial.margin ? { margin: partial.margin } : {}),
    ...(partial.binding ? { binding: partial.binding } : {}),
  }
}

export function createImageElement(partial: Partial<ImageElement> = {}): ImageElement {
  return {
    id: partial.id ?? '',
    type: 'image',
    url: partial.url,
    urlFromField: partial.urlFromField,
    cache: partial.cache ?? true,
    style: { ...DEFAULT_IMAGE_STYLE, ...partial.style },
    ...(partial.margin ? { margin: partial.margin } : {}),
    ...(partial.binding ? { binding: partial.binding } : {}),
  }
}

export function createSpacerElement(partial: Partial<SpacerElement> = {}): SpacerElement {
  return {
    id: partial.id ?? '',
    type: 'spacer',
    size: partial.size,
    ...(partial.margin ? { margin: partial.margin } : {}),
  }
}

export function createDividerElement(partial: Partial<DividerElement> = {}): DividerElement {
  return {
    id: partial.id ?? '',
    type: 'divider',
    color: partial.color ?? 'tertiary',
    ...(partial.margin ? { margin: partial.margin } : {}),
  }
}

export function createTableElement(partial: Partial<TableElement> = {}): TableElement {
  return {
    id: partial.id ?? '',
    type: 'table',
    recordsSource: partial.recordsSource ?? '',
    columns: partial.columns ?? [],
    rowCount: partial.rowCount ?? 5,
    style: { ...DEFAULT_TABLE_STYLE, ...partial.style },
    ...(partial.margin ? { margin: partial.margin } : {}),
  }
}

export function createChartElement(partial: Partial<ChartElement> = {}): ChartElement {
  return {
    id: partial.id ?? '',
    type: 'chart',
    kind: partial.kind ?? 'bar',
    recordsSource: partial.recordsSource ?? '',
    recordsField: partial.recordsField ?? '',
    labelField: partial.labelField ?? '',
    valueField: partial.valueField ?? '',
    dateField: partial.dateField ?? '',
    maxValue: partial.maxValue ?? 100,
    aggregate: partial.aggregate ?? 'first',
    style: { ...DEFAULT_CHART_STYLE, ...partial.style },
    ...(partial.margin ? { margin: partial.margin } : {}),
  }
}

export function createContainerElement(partial: Partial<ContainerElement> = {}): ContainerElement {
  return {
    id: partial.id ?? '',
    type: 'container',
    axis: partial.axis ?? 'vertical',
    spacing: partial.spacing ?? 0,
    alignment: partial.alignment ?? 'start',
    children: partial.children ?? [],
    ...(partial.margin ? { margin: partial.margin } : {}),
  }
}

/**
 * Build the element for a field.
 *
 * A field holding an image URL becomes an image bound to that field;
 * everything else becomes text bound to it.
 */
export function createFieldElement(path: string, imageLike?: boolean): ElementNode {
  if (imageLike) {
    return createImageElement({
      id: createId('el'),
      urlFromField: path,
      binding: { path },
    })
  }

  return createTextElement({
    id: createId('el'),
    content: { kind: 'field', path },
    binding: { path },
  })
}

/* ------------------------------------------------------------------ */
/* Traversal helpers                                                   */
/* ------------------------------------------------------------------ */

export function isContainer(node: ElementNode): node is ContainerElement {
  return node.type === 'container'
}

export function isText(node: ElementNode): node is TextElement {
  return node.type === 'text'
}

export function isImage(node: ElementNode): node is ImageElement {
  return node.type === 'image'
}

export function isChart(node: ElementNode): node is ChartElement {
  return node.type === 'chart'
}

export function isTable(node: ElementNode): node is TableElement {
  return node.type === 'table'
}

/** Depth-first walk over the tree, including the root's descendants. */
export function walkElements(
  nodes: ElementNode[],
  visit: (node: ElementNode, parent: ContainerElement | null, index: number) => void,
  parent: ContainerElement | null = null,
): void {
  nodes.forEach((node, index) => {
    visit(node, parent, index)
    if (isContainer(node)) {
      walkElements(node.children, visit, node)
    }
  })
}

/** Find a node by id, along with its parent container and index. */
export function findElement(
  nodes: ElementNode[],
  id: string,
): { node: ElementNode; parent: ContainerElement | null; index: number } | null {
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index]
    if (!node) continue
    if (node.id === id) return { node, parent: null, index }
    if (isContainer(node)) {
      const found = findElement(node.children, id)
      if (found) return found
    }
  }
  return null
}

/** Immutably replace a node by id. Returns the original array when nothing matched. */
export function replaceElement(
  nodes: ElementNode[],
  id: string,
  update: (node: ElementNode) => ElementNode,
): ElementNode[] {
  let changed = false
  const next = nodes.map((node) => {
    if (node.id === id) {
      changed = true
      return update(node)
    }
    if (isContainer(node)) {
      const children = replaceElement(node.children, id, update)
      if (children !== node.children) {
        changed = true
        return { ...node, children }
      }
    }
    return node
  })
  return changed ? next : nodes
}

/** Immutably remove a node by id. */
export function removeElement(nodes: ElementNode[], id: string): ElementNode[] {
  const next: ElementNode[] = []
  let changed = false
  for (const node of nodes) {
    if (node.id === id) {
      changed = true
      continue
    }
    if (isContainer(node)) {
      const children = removeElement(node.children, id)
      if (children !== node.children) {
        next.push({ ...node, children })
        continue
      }
    }
    next.push(node)
  }
  return changed ? next : nodes
}

/** All field paths referenced by the tree, in document order. */
export function collectBindings(nodes: ElementNode[]): string[] {
  const paths: string[] = []
  walkElements(nodes, (node) => {
    if (node.type === 'text' && node.content.kind === 'field' && node.content.path) {
      paths.push(node.content.path)
    }
    if (node.type === 'image' && node.urlFromField) {
      paths.push(node.urlFromField)
    }
  })
  return paths
}

/**
 * Every field path the tree depends on, resolved against a field tree.
 * Returns paths that could not be found so the UI can flag them.
 */
export function resolveBindings(
  nodes: ElementNode[],
  fields: FieldNode[],
): { resolved: string[]; missing: string[] } {
  const available = new Set<string>()
  const collect = (list: FieldNode[]) => {
    for (const field of list) {
      available.add(field.path)
      if (field.children) collect(field.children)
    }
  }
  collect(fields)

  const resolved: string[] = []
  const missing: string[] = []
  for (const path of collectBindings(nodes)) {
    if (available.has(path)) resolved.push(path)
    else if (!missing.includes(path)) missing.push(path)
  }
  return { resolved, missing }
}

/** Human label for an element, used in the canvas and the layer list. */
export function describeElement(node: ElementNode): string {
  switch (node.type) {
    case 'text':
      if (node.content.kind === 'field') return `{{${node.content.path}}}`
      if (node.content.kind === 'template') return node.content.value
      return node.content.value || 'Text'
    case 'image':
      return node.urlFromField ? `{{${node.urlFromField}}}` : (node.url ?? 'Image')
    case 'spacer':
      return node.size ? `Spacer ${node.size}` : 'Spacer'
    case 'divider':
      return 'Divider'
    case 'chart':
      return node.kind === 'bar'
        ? 'Bar chart'
        : node.kind === 'line'
          ? 'Line chart'
          : node.kind === 'gauge'
            ? 'Gauge'
            : 'Heatmap'
    case 'table':
      return 'Table'
    case 'container':
      return node.axis === 'vertical' ? 'VStack' : 'HStack'
  }
}

/* ------------------------------------------------------------------ */
/* Tree editing                                                        */
/* ------------------------------------------------------------------ */

/**
 * Apply `update` to the children of the container with the given id.
 * `containerId` of `null` refers to the root list.
 */
export function mapContainer(
  nodes: ElementNode[],
  containerId: string | null,
  update: (children: ElementNode[]) => ElementNode[],
): ElementNode[] {
  if (containerId === null) return update(nodes)

  let changed = false
  const next = nodes.map((node) => {
    if (node.id === containerId && isContainer(node)) {
      changed = true
      const children = update(node.children)
      return { ...node, children }
    }
    if (isContainer(node)) {
      const children = mapContainer(node.children, containerId, update)
      if (children !== node.children) {
        changed = true
        return { ...node, children }
      }
    }
    return node
  })

  return changed ? next : nodes
}

/** Remove a node by id and return it alongside the updated tree. */
export function detachElement(
  nodes: ElementNode[],
  id: string,
): { nodes: ElementNode[]; node: ElementNode | null } {
  let removed: ElementNode | null = null

  const strip = (list: ElementNode[]): ElementNode[] => {
    const next: ElementNode[] = []
    for (const node of list) {
      if (node.id === id) {
        removed = node
        continue
      }
      if (isContainer(node)) {
        const children = strip(node.children)
        if (children !== node.children) {
          next.push({ ...node, children })
          continue
        }
      }
      next.push(node)
    }
    return next
  }

  return { nodes: strip(nodes), node: removed }
}

/** Insert an element into a container at the given index. */
export function insertElement(
  nodes: ElementNode[],
  containerId: string | null,
  index: number,
  element: ElementNode,
): ElementNode[] {
  return mapContainer(nodes, containerId, (children) => {
    const next = [...children]
    const position = Math.max(0, Math.min(index, next.length))
    next.splice(position, 0, element)
    return next
  })
}

/**
 * Move an element to a new position.
 *
 * When the element moves within its own container, the target index is
 * adjusted for the removal that happens first.
 */
export function moveElement(
  nodes: ElementNode[],
  elementId: string,
  targetContainerId: string | null,
  targetIndex: number,
): ElementNode[] {
  const source = findElement(nodes, elementId)
  if (!source) return nodes

  const sourceContainerId = findContainerId(nodes, elementId)
  const sameContainer = sourceContainerId === targetContainerId

  // Detaching the element first shifts every later sibling down by one, so a
  // target index after the source has to move back by one to stay put.
  let index = targetIndex
  if (sameContainer && source.index < targetIndex) {
    index -= 1
  }

  if (sameContainer && index === source.index) {
    return nodes
  }

  const { nodes: without, node } = detachElement(nodes, elementId)
  if (!node) return nodes

  return insertElement(without, targetContainerId, Math.max(0, index), node)
}

/**
 * Move an element one slot up (-1) or down (+1) within its parent.
 *
 * Returns the tree unchanged when the element is already at the end it is
 * being moved towards.
 */
export function moveElementBy(
  nodes: ElementNode[],
  elementId: string,
  delta: number,
): ElementNode[] {
  const source = findElement(nodes, elementId)
  if (!source) return nodes

  const containerId = findContainerId(nodes, elementId)
  const parent = containerId ? findElement(nodes, containerId)?.node : null
  const siblings = parent && isContainer(parent) ? parent.children : nodes
  const count = siblings.length

  // Drop-zone indices mean "insert before the element at this index", so
  // moving down by one slot is a drop index two further along.
  const dropIndex = delta > 0 ? source.index + 2 : source.index - 1
  if (dropIndex < 0 || dropIndex > count) return nodes

  return moveElement(nodes, elementId, containerId, dropIndex)
}

/** The id of the container holding a node, or `null` for the root list. */
export function findContainerId(nodes: ElementNode[], elementId: string): string | null {
  let found: string | null = null

  const visit = (list: ElementNode[], containerId: string | null) => {
    for (const node of list) {
      if (node.id === elementId) {
        found = containerId
        return
      }
      if (isContainer(node)) {
        visit(node.children, node.id)
        if (found !== null) return
      }
    }
  }

  visit(nodes, null)
  return found
}

/** The depth of a node, where the root list is depth 0. */
export function elementDepth(nodes: ElementNode[], elementId: string): number {
  let depth = -1

  const visit = (list: ElementNode[], level: number) => {
    for (const node of list) {
      if (node.id === elementId) {
        depth = level
        return
      }
      if (isContainer(node)) {
        visit(node.children, level + 1)
        if (depth >= 0) return
      }
    }
  }

  visit(nodes, 0)
  return depth
}
