/**
 * A mock of the Scriptable runtime.
 *
 * The generated script is executed against this so that mistakes surface as
 * failures — a missing helper, a wrong property name, a ReferenceError —
 * rather than only on somebody's iPhone.
 */

import vm from 'node:vm'

export interface MockText {
  kind: 'text'
  text: string
  font?: string
  textColor?: string
  lineLimit?: number
  align?: string
}

export interface MockImage {
  kind: 'image'
  source: unknown
  imageSize?: { width: number; height: number }
  cornerRadius?: number
  imageOpacity?: number
  mode?: string
}

export interface MockSpacer {
  kind: 'spacer'
  length?: number
}

export interface MockStack {
  kind: 'stack' | 'widget'
  axis: 'horizontal' | 'vertical'
  spacing: number
  alignment?: string
  children: MockNode[]
}

export type MockNode = MockText | MockImage | MockSpacer | MockStack

export type MockWidget = MockStack & {
  kind: 'widget'
  padding?: number[]
  url?: string
}

export interface ScriptableEnvironmentOptions {
  /** What `loadJSON()` resolves to. */
  json?: unknown
  /** What `loadString()` resolves to. */
  text?: string
  /** What `loadImage()` resolves to. */
  image?: unknown
  /**
   * An existing file system to reuse. Pass the same one to two runs to see
   * what the first script left behind — which is how the image cache is
   * shared between scripts.
   */
  files?: Map<string, unknown>
  attributes?: Map<string, Map<string, string>>
}

export interface ScriptableRunResult {
  widget: MockWidget | null
  completed: boolean
  requests: Array<{ url: string; method: string; headers?: Record<string, string>; body?: string }>
  logs: string[]
  /** The files the script wrote, keyed by path. */
  files: Map<string, unknown>
  /** The extended attributes the script wrote, keyed by path. */
  attributes: Map<string, Map<string, string>>
  /** The canvases the script drew on. */
  contexts: DrawContext[]
}

/** A file that was written by the script. */
export interface CachedImage {
  url: string
  /** Where the image came from — the network, or the cache. */
  origin: 'network' | 'cache'
}

class Text {
  kind = 'text' as const
  font?: string
  textColor?: string
  lineLimit?: number
  align?: string

  constructor(public text: string) {}

  centerAlignText(): void {
    this.align = 'center'
  }

  leftAlignText(): void {
    this.align = 'left'
  }

  rightAlignText(): void {
    this.align = 'right'
  }
}

class Image {
  kind = 'image' as const
  imageSize?: { width: number; height: number }
  cornerRadius?: number
  imageOpacity?: number
  mode?: string

  constructor(public source: unknown) {}

  applyFittingContentMode(): void {
    this.mode = 'fit'
  }

  applyFillingContentMode(): void {
    this.mode = 'fill'
  }
}

class Spacer {
  kind = 'spacer' as const
  constructor(public length?: number) {}
}

class Stack {
  kind: 'stack' | 'widget' = 'stack'
  axis: 'horizontal' | 'vertical' = 'horizontal'
  spacing = 0
  alignment?: string
  cornerRadius?: number
  borderWidth?: number
  borderColor?: string
  size?: { width: number; height: number }
  children: MockNode[] = []

  addText(text: string): Text {
    const element = new Text(text)
    this.children.push(element)
    return element
  }

  addImage(image: unknown): Image {
    const element = new Image(image)
    this.children.push(element)
    return element
  }

  addSpacer(length?: number): Spacer {
    const element = new Spacer(length)
    this.children.push(element)
    return element
  }

  addStack(): Stack {
    const element = new Stack()
    this.children.push(element)
    return element
  }

  layoutVertically(): void {
    this.axis = 'vertical'
  }

  layoutHorizontally(): void {
    this.axis = 'horizontal'
  }

  topAlignContent(): void {
    this.alignment = 'top'
  }

  centerAlignContent(): void {
    this.alignment = 'center'
  }

  bottomAlignContent(): void {
    this.alignment = 'bottom'
  }

  setPadding(): void {}
}

class ListWidget extends Stack {
  override kind = 'widget' as const
  padding?: number[]
  url?: string

  override setPadding(...values: number[]): void {
    this.padding = values
  }
}

class Size {
  constructor(
    public width: number,
    public height: number,
  ) {}
}

class Point {
  constructor(
    public x: number,
    public y: number,
  ) {}
}

class Rect {
  constructor(
    public x: number,
    public y: number,
    public width: number,
    public height: number,
  ) {}
}

/** A path, recorded so a test can see the points that were drawn. */
class Path {
  readonly points: Point[] = []

  move(point: Point): void {
    this.points.push(point)
  }

  addLine(point: Point): void {
    this.points.push(point)
  }

  addLines(points: Point[]): void {
    this.points.push(...points)
  }
}

/** A drawing operation, recorded so a test can check the geometry. */
export interface DrawnShape {
  kind: 'fillRect' | 'strokeRect' | 'fillEllipse' | 'strokePath' | 'drawTextInRect'
  rect?: { x: number; y: number; width: number; height: number }
  points?: Array<{ x: number; y: number }>
  text?: string
}

/** The canvases drawn on during the current run. */
let currentContexts: DrawContext[] = []

/** A canvas that records what was drawn on it. */
class DrawContext {
  constructor() {
    currentContexts.push(this)
  }

  size?: Size
  opaque = true
  fillColor?: unknown
  strokeColor?: unknown
  lineWidth = 1
  readonly shapes: DrawnShape[] = []

  setFillColor(color: unknown): void {
    this.fillColor = color
  }

  setStrokeColor(color: unknown): void {
    this.strokeColor = color
  }

  setLineWidth(width: number): void {
    this.lineWidth = width
  }

  setTextColor(): void {}

  setFont(): void {}

  setFontSize(): void {}

  setTextAlignedLeft(): void {}

  setTextAlignedCenter(): void {}

  setTextAlignedRight(): void {}

  fillRect(rect: Rect): void {
    this.shapes.push({
      kind: 'fillRect',
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    })
  }

  strokeRect(rect: Rect): void {
    this.shapes.push({
      kind: 'strokeRect',
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    })
  }

  fillEllipse(rect: Rect): void {
    this.shapes.push({
      kind: 'fillEllipse',
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    })
  }

  drawTextInRect(text: string, rect: Rect): void {
    this.shapes.push({
      kind: 'drawTextInRect',
      text,
      rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    })
  }

  addPath(path: Path): void {
    this.paths.push(path)
  }

  readonly paths: Path[] = []

  strokePath(): void {
    const path = this.paths[this.paths.length - 1]
    if (!path) return
    this.shapes.push({
      kind: 'strokePath',
      points: path.points.map((point) => ({ x: point.x, y: point.y })),
    })
  }

  fillPath(): void {}

  getImage(): { shapes: DrawnShape[] } {
    return { shapes: this.shapes }
  }
}

/** Run a generated script against the mock runtime. */
export async function runScript(
  code: string,
  options: ScriptableEnvironmentOptions = {},
): Promise<ScriptableRunResult> {
  const requests: ScriptableRunResult['requests'] = []
  const logs: string[] = []

  let widget: MockWidget | null = null
  let completed = false

  class Request {
    headers?: Record<string, string>
    method = 'GET'
    body?: string
    timeoutInterval = 60

    constructor(public url: string) {}

    async loadJSON(): Promise<unknown> {
      requests.push({ url: this.url, method: this.method, headers: this.headers, body: this.body })
      return options.json
    }

    async loadString(): Promise<string> {
      requests.push({ url: this.url, method: this.method, headers: this.headers, body: this.body })
      return options.text ?? ''
    }

    async loadImage(): Promise<unknown> {
      requests.push({ url: this.url, method: this.method, headers: this.headers, body: this.body })
      return options.image ?? { url: this.url, origin: 'network' }
    }
  }

  const font = new Proxy(
    {},
    {
      get: (_target, property: string) => {
        if (property === 'systemFont') return (size: number) => `system(${size})`
        if (property.endsWith('SystemFont')) {
          return (size: number) => `${property.replace('SystemFont', '')}(${size})`
        }
        return () => property
      },
    },
  )

  // A proxy over a function, so it can be both called and constructed.
  const color = new Proxy(function () {} as unknown as object, {
    get: (_target, property: string) => {
      if (property === 'dynamic') return (light: unknown, dark: unknown) => ({ light, dark })
      return () => property
    },
    construct: (_target, args: unknown[]) => ({ hex: args[0] }),
  })

  // A small in-memory file system, so the image cache can be exercised.
  const files = options.files ?? new Map<string, unknown>()
  const attributes = options.attributes ?? new Map<string, Map<string, string>>()
  const directories = new Set<string>(['/cache'])

  const joinPath = (left: string, right: string) =>
    left.endsWith('/') ? `${left}${right}` : `${left}/${right}`

  const listContents = (directory: string): string[] => {
    const names = new Set<string>()
    for (const path of [...files.keys(), ...attributes.keys()]) {
      if (!path.startsWith(`${directory}/`)) continue
      names.add(path.slice(directory.length + 1).split('/')[0] as string)
    }
    return [...names]
  }

  const fileManager = {
    iCloud: () => ({ joinPath: (name: string) => `/icloud/${name}` }),
    cacheDirectory: () => '/cache',
    local: () => ({ joinPath: (name: string) => `/local/${name}` }),
    joinPath,
    listContents,
    fileExists: (path: string) => files.has(path) || directories.has(path),
    fileSize: () => 1,
    readImage: (path: string) => files.get(path) ?? null,
    writeImage: (path: string, image: unknown) => {
      files.set(path, image)
    },
    readString: (path: string) => String(files.get(path) ?? ''),
    writeString: (path: string, content: string) => {
      files.set(path, content)
    },
    readExtendedAttribute: (path: string, name: string) => {
      const value = attributes.get(path)?.get(name)
      if (value === undefined) throw new Error(`No attribute ${name} on ${path}`)
      return value
    },
    writeExtendedAttribute: (path: string, value: string, name: string) => {
      const existing = attributes.get(path) ?? new Map<string, string>()
      existing.set(name, value)
      attributes.set(path, existing)
    },
    allExtendedAttributes: (path: string) =>
      Object.fromEntries(attributes.get(path) ?? new Map<string, string>()),
    downloadFileFromiCloud: async () => undefined,
    isFileStoredIniCloud: () => false,
  }

  // The canvases the script drew on, so a test can inspect them.
  currentContexts = []

  const environment = {
    Request,
    DrawContext,
    Path,
    Point,
    Rect,
    ListWidget,
    Font: font,
    Color: color,
    Size,
    FileManager: fileManager,
    Script: {
      setWidget: (value: MockWidget) => {
        widget = value
      },
      complete: () => {
        completed = true
      },
    },
    console: {
      log: (...args: unknown[]) => logs.push(args.map(String).join(' ')),
      warn: (...args: unknown[]) => logs.push(args.map(String).join(' ')),
      error: (...args: unknown[]) => logs.push(args.map(String).join(' ')),
    },
    JSON,
    Math,
    Number,
    String,
    Object,
    Array,
    Date,
    Boolean,
    Promise,
    Error,
  }

  const context = vm.createContext(environment)
  const wrapped = `(async () => {\n${code}\n})()`

  await vm.runInContext(wrapped, context)

  return { widget, completed, requests, logs, files, attributes, contexts: currentContexts }
}

/** The text of every text element in a widget, depth first. */
export function textOf(node: MockNode | null): string[] {
  if (!node) return []
  if (node.kind === 'text') return [node.text]
  if (node.kind === 'stack' || node.kind === 'widget') {
    return node.children.flatMap((child) => textOf(child))
  }
  return []
}
