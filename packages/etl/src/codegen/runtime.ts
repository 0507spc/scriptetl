/**
 * The runtime library embedded in every generated script.
 *
 * These are plain strings rather than imported functions: the generated script
 * has to be standalone so it can be pasted straight into the Scriptable app.
 */

/** Path access, mirroring the editor's dotted-path semantics. */
export const HELPER_PICK = `function pick(source, path) {
  if (source === null || source === undefined) return undefined
  const segments = String(path).split(".").filter((segment) => segment.length > 0)
  let current = source
  for (const segment of segments) {
    if (current === null || current === undefined) return undefined
    if (Array.isArray(current)) {
      const index = Number.parseInt(segment, 10)
      if (!Number.isInteger(index)) return undefined
      current = current[index]
    } else if (typeof current === "object") {
      current = current[segment]
    } else {
      return undefined
    }
  }
  return current
}

function pickScoped(source, path, sourceKey, recordsField) {
  if (!path) return undefined
  const direct = pick(source, path)
  if (direct !== undefined) return direct
  let relative = String(path)
  if (sourceKey && relative.indexOf(sourceKey + ".") === 0) {
    relative = relative.slice(sourceKey.length + 1)
    const inside = pick(source, relative)
    if (inside !== undefined) return inside
  }
  if (recordsField) {
    let list = String(recordsField)
    if (sourceKey && list.indexOf(sourceKey + ".") === 0) {
      list = list.slice(sourceKey.length + 1)
    }
    if (list && relative.indexOf(list + ".") === 0) {
      const insideList = pick(source, relative.slice(list.length + 1))
      if (insideList !== undefined) return insideList
    }
  }
  const dot = relative.indexOf(".")
  if (dot > 0) return pick(source, relative.slice(dot + 1))
  return undefined
}

function toRecordList(value) {
  if (Array.isArray(value)) return value
  if (value && typeof value === "object") return [value]
  if (value === undefined || value === null) return []
  return [{ value: value }]
}

function pickRecordList(value, sourceKey, path) {
  if (!path) return toRecordList(value)
  const found = pickScoped(value, path, sourceKey)
  return Array.isArray(found) ? found : []
}`

export const HELPER_SET_PATH = `function setPath(source, path, value) {
  const segments = String(path).split(".").filter((segment) => segment.length > 0)
  if (segments.length === 0) return value
  const [head, ...rest] = segments
  const copy = Array.isArray(source) ? source.slice() : { ...(source || {}) }
  copy[head] = rest.length === 0 ? value : setPath(copy[head], rest.join("."), value)
  return copy
}`

export const HELPER_DISPLAY = `function display(value, fallback) {
  if (value === undefined || value === null || value === "") return fallback
  if (typeof value === "object") return JSON.stringify(value)
  return String(value)
}`

export const HELPER_TEMPLATE = `function templateText(template, source) {
  return String(template).replace(/\\{\\{\\s*([^}]+?)\\s*\\}\\}/g, (match, path) => {
    const value = pick(source, String(path).trim())
    return value === undefined || value === null ? match : String(value)
  })
}`

export const HELPER_FORMAT_DATE = `function formatDate(date, format) {
  const pad = (value, length = 2) => String(value).padStart(length, "0")
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
  const replacements = [
    [/YYYY/g, () => pad(date.getFullYear(), 4)],
    [/MMMM/g, () => months[date.getMonth()]],
    [/MMM/g, () => months[date.getMonth()].slice(0, 3)],
    [/MM/g, () => pad(date.getMonth() + 1)],
    [/dddd/g, () => days[date.getDay()]],
    [/ddd/g, () => days[date.getDay()].slice(0, 3)],
    [/YY/g, () => pad(date.getFullYear() % 100)],
    [/DD/g, () => pad(date.getDate())],
    [/HH/g, () => pad(date.getHours())],
    [/hh/g, () => pad(date.getHours() % 12 || 12)],
    [/mm/g, () => pad(date.getMinutes())],
    [/ss/g, () => pad(date.getSeconds())],
    [/A/g, () => (date.getHours() < 12 ? "AM" : "PM")],
    [/M/g, () => String(date.getMonth() + 1)],
    [/D/g, () => String(date.getDate())],
    [/H/g, () => String(date.getHours())],
    [/h/g, () => String(date.getHours() % 12 || 12)],
    [/m/g, () => String(date.getMinutes())],
    [/s/g, () => String(date.getSeconds())],
  ]
  let output = format
  for (const [pattern, replace] of replacements) output = output.replace(pattern, replace)
  return output
}`

export const HELPER_LOAD_IMAGE = `async function loadImage(url, target, cache) {
  if (!url) return null

  if (cache) {
    const cached = readCachedImage(url, target)
    if (cached) return cached
  }

  try {
    const request = new Request(String(url))
    const image = await request.loadImage()
    if (image && cache) writeCachedImage(url, target, image)
    return image
  } catch (error) {
    console.log("Could not load image: " + url)
    return null
  }
}`

/**
 * The image cache.
 *
 * Images are kept in the Scriptable app's cache directory, which every
 * script shares. A cache file is named after the script and the element it
 * belongs to, and records the URL it came from, so a second script looking
 * for the same image finds the copy that is already there.
 */
export const HELPER_IMAGE_CACHE = `function sanitizeFileName(value) {
  const cleaned = String(value || "")
    .replace(/[^a-zA-Z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
  return cleaned || "widget"
}

function cacheFileName(target, url) {
  const script = sanitizeFileName(IMAGE_CACHE.script)
  const name = sanitizeFileName(target)
  return script + "__" + name + extensionFor(url)
}

function extensionFor(url) {
  const withoutQuery = String(url).split("?")[0].split("#")[0]
  const match = withoutQuery.match(/\\.([a-zA-Z0-9]{2,5})$/)
  return match ? "." + match[1].toLowerCase() : ".img"
}

function readCachedImage(url, target) {
  const directory = FileManager.cacheDirectory()
  const path = FileManager.joinPath(directory, cacheFileName(target, url))

  try {
    if (FileManager.fileExists(path)) {
      const source = FileManager.readExtendedAttribute(path, "scriptetl.source")
      if (source === String(url)) {
        const image = FileManager.readImage(path)
        if (image) return image
      }
    }
  } catch (error) {
    // The file is not readable, or has no source recorded.
  }

  // Another script may already have cached this image.
  const shared = findCachedImage(directory, url)
  if (shared) {
    try {
      const image = FileManager.readImage(shared)
      if (image) return image
    } catch (error) {
      // Fall through and fetch it.
    }
  }

  return null
}

function findCachedImage(directory, url) {
  let contents = []
  try {
    contents = FileManager.listContents(directory)
  } catch (error) {
    return null
  }

  for (const name of contents) {
    // Every file this script writes has a double underscore in its name, so
    // anything else in the cache directory can be skipped without opening it.
    if (name.indexOf("__") === -1) continue

    const path = FileManager.joinPath(directory, name)
    try {
      if (FileManager.readExtendedAttribute(path, "scriptetl.source") === String(url)) {
        return path
      }
    } catch (error) {
      // Not a cached image, or it has no source recorded.
    }
  }

  return null
}

function writeCachedImage(url, target, image) {
  const directory = FileManager.cacheDirectory()
  const path = FileManager.joinPath(directory, cacheFileName(target, url))

  try {
    FileManager.writeImage(path, image)
    FileManager.writeExtendedAttribute(path, String(url), "scriptetl.source")
  } catch (error) {
    console.log("Could not cache the image")
  }
}`

/** A compact CSV reader for the device. */
export const HELPER_CSV = `function parseCsv(text, delimiter) {
  const rows = []
  let row = []
  let cell = ""
  let inQuotes = false
  const source = String(text).replace(/^\\uFEFF/, "")
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    if (inQuotes) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          cell += '"'
          index += 1
        } else {
          inQuotes = false
        }
      } else {
        cell += char
      }
      continue
    }
    if (char === '"') {
      inQuotes = true
      continue
    }
    if (char === delimiter) {
      row.push(cell)
      cell = ""
      continue
    }
    if (char === "\\r") continue
    if (char === "\\n") {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ""
      continue
    }
    cell += char
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

function csvToRecords(text, delimiter, hasHeader, skipRows) {
  let rows = parseCsv(text, delimiter)
  if (skipRows > 0) rows = rows.slice(skipRows)
  if (rows.length === 0) return []
  let headers
  let body
  if (hasHeader) {
    headers = rows[0].map((name, index) => name.trim() || "column_" + (index + 1))
    body = rows.slice(1)
  } else {
    const width = rows.reduce((max, row) => Math.max(max, row.length), 0)
    headers = Array.from({ length: width }, (_, index) => "column_" + (index + 1))
    body = rows
  }
  return body
    .filter((row) => row.some((cell) => cell.trim() !== ""))
    .map((row) => {
      const record = {}
      headers.forEach((header, index) => {
        record[header] = row[index] === undefined ? "" : row[index]
      })
      return record
    })
}`

/**
 * A minimal HTML selector.
 *
 * Scriptable has no DOM, so the device script matches simple selectors
 * (tag, `.class`, `#id` and combinations of them) with regular expressions.
 */
export const HELPER_HTML = `function findMatches(html, selector) {
  const trimmed = String(selector || "").trim()
  const parsed = trimmed.match(/^([a-zA-Z][\\w-]*)?(?:#([\\w-]+))?(?:\\.([\\w-]+))?$/)
  if (!parsed) return []
  const tag = parsed[1]
  const id = parsed[2]
  const className = parsed[3]

  const conditions = []
  if (tag) conditions.push("<" + tag + "\\\\b")
  if (id) conditions.push("(?=[^>]*\\\\bid=[\\"']" + id + "[\\"'])")
  if (className) conditions.push("(?=[^>]*\\\\bclass=[\\"'][^\\"']*\\\\b" + className + "\\\\b[^\\"']*[\\"'])")

  const openTag = new RegExp(conditions.join("") + "[^>]*>", "gi")
  const matches = []
  let found
  while ((found = openTag.exec(html)) !== null) {
    const start = found.index
    const end = html.indexOf(">", start)
    if (end < 0) break
    const opened = found[0]
    const name = (opened.match(/^<\\s*([a-zA-Z][\\w-]*)/) || [])[1] || "div"
    const closeTag = new RegExp("</\\\\s*" + name + "\\\\s*>", "i")
    const rest = html.slice(end + 1)
    const closeMatch = closeTag.exec(rest)
    matches.push({
      attributes: opened,
      content: closeMatch ? rest.slice(0, closeMatch.index) : "",
    })
    openTag.lastIndex = end + 1
  }
  return matches
}

function stripTags(html) {
  return String(html)
    .replace(/<script[\\s\\S]*?<\\/script>/gi, "")
    .replace(/<style[\\s\\S]*?<\\/style>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\\s+/g, " ")
    .trim()
}

function extractHtml(html, rules) {
  const data = {}
  for (const rule of rules) {
    const matches = findMatches(html, rule.selector)
    if (matches.length === 0) continue
    if (rule.multiple) {
      data[rule.field] = matches.map((match) =>
        rule.attribute ? readAttribute(match.attributes, rule.attribute) : stripTags(match.content),
      )
    } else {
      const match = matches[0]
      data[rule.field] = rule.attribute
        ? readAttribute(match.attributes, rule.attribute)
        : stripTags(match.content)
    }
  }
  return data
}

function readAttribute(openedTag, name) {
  const match = openedTag.match(new RegExp(name + "=[\\"']([^\\"']*)[\\"']", "i"))
  return match ? match[1] : ""
}`

/** Text pattern extraction for the device. */
export const HELPER_TEXT = `function extractText(text, patterns) {
  const data = {}
  for (const pattern of patterns) {
    let regex
    try {
      regex = new RegExp(pattern.pattern, "gm")
    } catch (error) {
      continue
    }
    const matches = []
    let found
    while ((found = regex.exec(text)) !== null) {
      const captured = found[pattern.group]
      if (captured !== undefined) matches.push(captured.trim())
      if (found.index === regex.lastIndex) regex.lastIndex += 1
    }
    if (matches.length > 0) {
      data[pattern.field] = matches.length === 1 ? matches[0] : matches
    }
  }
  return data
}`

/** The transform applier, driven by a table generated from the source config. */
export const HELPER_TRANSFORMS = `function formatNumber(value, decimals, useGrouping) {
  const fixed = Math.abs(value).toFixed(decimals)
  const parts = fixed.split(".")
  const whole = useGrouping ? parts[0].replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",") : parts[0]
  const fraction = parts.length > 1 ? "." + parts[1] : ""
  return (value < 0 ? "-" : "") + whole + fraction
}

function transformValue(value, rule, root) {
  switch (rule.kind) {
    case "trim":
      if (typeof value !== "string") return value
      if (rule.mode === "start") return value.replace(/^\\s+/, "")
      if (rule.mode === "end") return value.replace(/\\s+$/, "")
      return value.trim()
    case "case": {
      if (typeof value !== "string") return value
      if (rule.mode === "upper") return value.toUpperCase()
      if (rule.mode === "lower") return value.toLowerCase()
      return value.replace(/\\w\\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    }
    case "number": {
      let numeric = value
      if (typeof numeric === "string") numeric = Number(numeric.replace(/,/g, ""))
      if (typeof numeric !== "number" || !Number.isFinite(numeric)) return value
      const formatted = formatNumber(numeric, rule.decimals, rule.thousands)
      return (rule.prefix || "") + formatted + (rule.suffix || "")
    }
    case "date": {
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return value
      return formatDate(date, rule.format)
    }
    case "template":
      return templateText(rule.template, root)
    default:
      return value
  }
}

function applyTransforms(source, rules) {
  if (!rules || !rules.length) return source
  let data = source
  for (const rule of rules) {
    const value = pick(data, rule.path)
    if (value === undefined) continue
    data = setPath(data, rule.path, transformValue(value, rule, data))
  }
  return data
}`

/**
 * Drawing charts.
 *
 * The geometry is computed here in exactly the same way as in the editor, so
 * the preview and the widget show the same chart. A test runs both over the
 * same records and compares the result.
 */
export const HELPER_CHARTS = `const GAUGE_START_ANGLE = 150
const GAUGE_SWEEP = 240
const GAUGE_STEPS = 48

function chartRecords(records, config) {
  const read = []
  for (let index = 0; index < records.length; index += 1) {
    const record = records[index]
    const primitive = record !== null && typeof record !== "object"
    const pickedValue = config.valueField
      ? pickScoped(record, config.valueField, config.recordPrefix, config.recordsField)
      : undefined
    const rawValue = pickedValue !== undefined ? pickedValue : primitive ? record : undefined
    const numeric = typeof rawValue === "number" ? rawValue : Number(rawValue)
    if (!Number.isFinite(numeric)) continue
    const pickedLabel = config.labelField
      ? pickScoped(record, config.labelField, config.recordPrefix, config.recordsField)
      : undefined
    const rawLabel =
      pickedLabel !== undefined ? pickedLabel : primitive && config.labelField ? record : undefined
    const label =
      rawLabel === undefined || rawLabel === null || rawLabel === ""
        ? String(index + 1)
        : String(rawLabel)
    read.push({
      label: label,
      value: numeric,
      date: readChartDate(record, config.dateField, config.recordPrefix, config.recordsField),
    })
  }
  return read
}

function readChartDate(record, field, recordPrefix, recordsField) {
  if (!field) return null
  const raw = pickScoped(record, field, recordPrefix, recordsField)
  if (raw === undefined || raw === null || raw === "") return null

  let date
  if (raw instanceof Date) date = raw
  else if (typeof raw === "number") date = new Date(raw < 1e12 ? raw * 1000 : raw)
  else date = new Date(String(raw))
  if (Number.isNaN(date.getTime())) return null

  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

function buildChartGeometry(records, config) {
  const points = chartRecords(records, config)
  let max = 0
  for (const point of points) if (point.value > max) max = point.value

  const left = config.showAxis ? 30 : 8
  const right = 8
  const top = 8
  const bottom = config.showLabels ? 20 : 8

  if (config.kind === "gauge") {
    const thickness = Math.max(2, config.thickness)
    const radius = Math.max(4, Math.min(config.width / 2, (config.height * 2) / 3) - thickness / 2)
    const centreX = config.width / 2
    const centreY = (config.height - 1.5 * radius) / 2 + radius

    const value = aggregateValue(points, config.aggregate)
    const max = config.maxValue && config.maxValue > 0 ? config.maxValue : 100
    const ratio = Math.max(0, Math.min(1, value / max))
    const endAngle = GAUGE_START_ANGLE + GAUGE_SWEEP * ratio

    return {
      kind: "gauge",
      max: max,
      plot: { left: 0, top: 0, width: config.width, height: config.height },
      gauge: {
        centreX: centreX,
        centreY: centreY,
        radius: radius,
        startAngle: GAUGE_START_ANGLE,
        sweep: GAUGE_SWEEP,
        endAngle: endAngle,
        track: gaugeArcPoints(centreX, centreY, radius, GAUGE_START_ANGLE, GAUGE_SWEEP),
        fill: gaugeArcPoints(centreX, centreY, radius, GAUGE_START_ANGLE, GAUGE_SWEEP * ratio),
        percentage: ratio * 100,
      },
    }
  }

  if (config.kind === "heatmap") {
    const dated = []
    for (const point of points) if (point.date !== null) dated.push(point)
    if (dated.length === 0) {
      return { kind: "heatmap", max: max, plot: { left: 0, top: 0, width: 0, height: 0 }, cells: [] }
    }

    let first = dated[0].date
    let last = dated[0].date
    for (const point of dated) {
      if (point.date < first) first = point.date
      if (point.date > last) last = point.date
    }

    const firstDate = new Date(first)
    const start = new Date(
      firstDate.getFullYear(),
      firstDate.getMonth(),
      firstDate.getDate() - firstDate.getDay(),
    ).getTime()

    const day = 86400000
    const weeks = Math.max(1, Math.round((last - start) / day / 7) + 1)
    const cellSize = Math.max(2, Math.min((config.width - 8) / weeks, (config.height - 8) / 7))
    const levels = Math.max(1, config.palette.length - 1)

    const cells = []
    for (const point of dated) {
      const date = new Date(point.date)
      const week = Math.round((point.date - start) / day / 7)
      const weekday = date.getDay()

      let level = 0
      if (point.value > 0) {
        level = 1 + Math.floor((point.value / (max || 1)) * levels)
        if (level > levels) level = levels
      }

      cells.push({
        x: 4 + week * cellSize,
        y: 4 + weekday * cellSize,
        size: Math.max(1, cellSize - 1),
        level: level,
        value: point.value,
        date: point.date,
      })
    }

    return {
      kind: "heatmap",
      max: max,
      plot: { left: 0, top: 0, width: config.width, height: config.height },
      cells: cells,
    }
  }

  const plot = {
    left: left,
    top: top,
    width: Math.max(1, config.width - left - right),
    height: Math.max(1, config.height - top - bottom),
  }

  if (config.kind === "line") {
    const line = []
    for (let index = 0; index < points.length; index += 1) {
      const point = points[index]
      const x =
        points.length === 1
          ? plot.left + plot.width / 2
          : plot.left + (index * plot.width) / (points.length - 1)
      const y = plot.top + plot.height - (max > 0 ? (point.value / max) * plot.height : 0)
      line.push({ x: x, y: y, label: point.label, value: point.value })
    }
    return { kind: "line", max: max, plot: plot, points: line }
  }

  const bars = []
  if (points.length > 0) {
    const band = plot.width / points.length
    const barWidth = Math.max(1, band * 0.7)
    for (let index = 0; index < points.length; index += 1) {
      const point = points[index]
      const height = max > 0 ? Math.max(1, (point.value / max) * plot.height) : 1
      bars.push({
        x: plot.left + index * band + (band - barWidth) / 2,
        y: plot.top + plot.height - height,
        width: barWidth,
        height: height,
        label: point.label,
        value: point.value,
      })
    }
  }
  return { kind: "bar", max: max, plot: plot, bars: bars }
}

function aggregateValue(points, aggregate) {
  if (points.length === 0) return 0

  if (aggregate === "sum") {
    let total = 0
    for (const point of points) total += point.value
    return total
  }
  if (aggregate === "average") {
    let total = 0
    for (const point of points) total += point.value
    return total / points.length
  }
  if (aggregate === "min") {
    let lowest = points[0].value
    for (const point of points) if (point.value < lowest) lowest = point.value
    return lowest
  }
  if (aggregate === "max") {
    let highest = points[0].value
    for (const point of points) if (point.value > highest) highest = point.value
    return highest
  }
  if (aggregate === "count") return points.length
  return points[0].value
}

function gaugeArcPoints(centreX, centreY, radius, startAngle, sweep) {
  if (sweep === 0) return []
  const steps = Math.max(2, Math.ceil(GAUGE_STEPS * (Math.abs(sweep) / GAUGE_SWEEP)))
  const points = []
  for (let step = 0; step <= steps; step += 1) {
    const angle = ((startAngle + (sweep * step) / steps) * Math.PI) / 180
    points.push({
      x: centreX + radius * Math.cos(angle),
      y: centreY + radius * Math.sin(angle),
    })
  }
  return points
}

function drawChart(records, config) {
  const geometry = buildChartGeometry(records, config)
  if (geometry.kind === "heatmap") return drawHeatmap(geometry, config)
  if (geometry.kind === "gauge") return drawGauge(geometry, config)
  if (geometry.kind === "line") return drawLineChart(geometry, config)
  return drawBarChart(geometry, config)
}

function chartContext(config) {
  const context = new DrawContext()
  context.size = new Size(config.width, config.height)
  context.opaque = false
  return context
}

function drawBarChart(geometry, config) {
  const context = chartContext(config)

  if (config.showAxis) {
    context.setStrokeColor(Color.lightGray())
    context.setLineWidth(1)
    context.strokeRect(
      new Rect(geometry.plot.left, geometry.plot.top, geometry.plot.width, geometry.plot.height),
    )
  }

  context.setFillColor(Color.blue())
  for (const bar of geometry.bars) {
    context.fillRect(new Rect(bar.x, bar.y, bar.width, bar.height))
  }

  if (config.showLabels) {
    context.setTextColor(Color.gray())
    context.setFontSize(9)
    context.setTextAlignedCenter()
    for (const bar of geometry.bars) {
      context.drawTextInRect(
        bar.label,
        new Rect(
          bar.x - 4,
          geometry.plot.top + geometry.plot.height + 2,
          bar.width + 8,
          14,
        ),
      )
    }
  }

  return context.getImage()
}

function drawLineChart(geometry, config) {
  const context = chartContext(config)

  if (config.showAxis) {
    context.setStrokeColor(Color.lightGray())
    context.setLineWidth(1)
    context.strokeRect(
      new Rect(geometry.plot.left, geometry.plot.top, geometry.plot.width, geometry.plot.height),
    )
  }

  const points = geometry.points
  if (points.length > 0) {
    const path = new Path()
    path.move(new Point(points[0].x, points[0].y))
    for (let index = 1; index < points.length; index += 1) {
      path.addLine(new Point(points[index].x, points[index].y))
    }
    context.setStrokeColor(Color.blue())
    context.setLineWidth(config.lineWidth)
    context.addPath(path)
    context.strokePath()

    context.setFillColor(Color.blue())
    for (const point of points) {
      context.fillEllipse(new Rect(point.x - 2, point.y - 2, 4, 4))
    }
  }

  if (config.showLabels) {
    context.setTextColor(Color.gray())
    context.setFontSize(9)
    context.setTextAlignedCenter()
    for (const point of points) {
      context.drawTextInRect(
        point.label,
        new Rect(point.x - 20, geometry.plot.top + geometry.plot.height + 2, 40, 14),
      )
    }
  }

  return context.getImage()
}

function drawGauge(geometry, config) {
  const context = chartContext(config)
  const gauge = geometry.gauge

  context.setLineWidth(config.thickness)

  context.setStrokeColor(Color.lightGray())
  context.addPath(pathFromPoints(gauge.track))
  context.strokePath()

  context.setStrokeColor(Color.blue())
  if (gauge.fill.length > 1) {
    context.addPath(pathFromPoints(gauge.fill))
    context.strokePath()
  }

  if (config.showValue) {
    context.setTextColor(Color.black())
    context.setFontSize(16)
    context.setTextAlignedCenter()
    context.drawTextInRect(
      Math.round(gauge.percentage) + "%",
      new Rect(
        gauge.centreX - 40,
        gauge.centreY - gauge.radius * 0.55,
        80,
        24,
      ),
    )
  }

  return context.getImage()
}

function pathFromPoints(points) {
  const path = new Path()
  if (points.length === 0) return path
  path.move(new Point(points[0].x, points[0].y))
  for (let index = 1; index < points.length; index += 1) {
    path.addLine(new Point(points[index].x, points[index].y))
  }
  return path
}

function drawHeatmap(geometry, config) {
  const context = chartContext(config)

  for (const cell of geometry.cells) {
    context.setFillColor(new Color(config.palette[cell.level] || config.palette[0]))
    context.fillRect(new Rect(cell.x, cell.y, cell.size, cell.size))
  }

  return context.getImage()
}`

/**
 * Drawing tables.
 *
 * The geometry is computed here in exactly the same way as in the editor, so
 * the preview and the widget show the same table.
 */
export const HELPER_TABLE = `function tableLabel(field) {
  const segments = String(field).split(".")
  const last = segments[segments.length - 1] || String(field)
  const words = last
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .trim()
  if (!words) return String(field)
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function tableCellText(record, field, recordPrefix) {
  const value = pickScoped(record, field, recordPrefix)
  if (value === undefined || value === null) return ""
  if (typeof value === "object") return JSON.stringify(value)
  return String(value)
}

function buildTableGeometry(records, element) {
  const columns = element.columns || []
  const style = element.style
  const width = Math.max(1, style.width)
  const rowHeight = Math.max(8, style.rowHeight)
  const headerHeight = style.showHeader ? rowHeight : 0
  const columnWidth = columns.length > 0 ? width / columns.length : width

  const tableColumns = []
  for (let index = 0; index < columns.length; index += 1) {
    tableColumns.push({
      field: columns[index],
      label: tableLabel(columns[index]),
      x: index * columnWidth,
      width: columnWidth,
    })
  }

  const available = Math.max(0, style.height - headerHeight)
  const rowsThatFit = Math.max(0, Math.floor(available / rowHeight))
  const rowsToDraw = Math.min(Math.max(0, element.rowCount), rowsThatFit, records.length)

  const rows = []
  for (let index = 0; index < rowsToDraw; index += 1) {
    const record = records[index]
    const cells = []
    for (const column of tableColumns) {
      cells.push({
        text: tableCellText(record, column.field, element.recordsSource),
        x: column.x,
        width: column.width,
      })
    }
    rows.push({
      index: index,
      y: headerHeight + index * rowHeight,
      height: rowHeight,
      cells: cells,
    })
  }

  let header = null
  if (style.showHeader) {
    const cells = []
    for (const column of tableColumns) {
      cells.push({ text: column.label, x: column.x, width: column.width })
    }
    header = { height: headerHeight, cells: cells }
  }

  return {
    kind: "table",
    columns: tableColumns,
    rows: rows,
    header: header,
    width: width,
    height: style.height,
    rowHeight: rowHeight,
    alternate: style.alternateRows,
  }
}

function drawTable(records, element) {
  const geometry = buildTableGeometry(records, element)
  const style = element.style

  const context = new DrawContext()
  context.size = new Size(geometry.width, geometry.height)
  context.opaque = false

  context.setFontSize(style.fontSize)

  if (geometry.header) {
    context.setTextColor(Color.darkGray())
    context.setFontSize(Math.max(8, style.fontSize - 1))
    for (const cell of geometry.header.cells) {
      context.drawTextInRect(
        cell.text,
        new Rect(cell.x + 2, geometry.header.height - style.fontSize - 2, cell.width - 4, style.fontSize + 2),
      )
    }
    context.setFontSize(style.fontSize)
  }

  for (const row of geometry.rows) {
    if (geometry.alternate && row.index % 2 === 1) {
      context.setFillColor(new Color("#F2F2F7"))
      context.fillRect(new Rect(0, row.y, geometry.width, row.height))
    }

    context.setTextColor(Color.black())
    for (const cell of row.cells) {
      context.drawTextInRect(
        cell.text,
        new Rect(cell.x + 2, row.y + row.height - style.fontSize - 3, cell.width - 4, style.fontSize + 2),
      )
    }

    if (style.showGrid) {
      context.setStrokeColor(new Color("#C6C6C8"))
      context.setLineWidth(1)
      context.strokeRect(new Rect(0, row.y, geometry.width, row.height))
    }
  }

  return context.getImage()
}`
