# Scriptable ETL

An iPhone-first visual development platform for [Scriptable](https://scriptable.app),
the JavaScript widget maker for iOS.

Point it at an API, a web page, a CSV, a log file, or an image — it reads the
data, shows you every field it found, and lets you drag those fields onto a
canvas. The canvas is a live preview of the widget, and the app writes the
matching Scriptable code for you.

```
REST / JSON ─┐
HTML         ├─▶ ETL engine ─▶ field tree ─▶ canvas ─▶ Scriptable .js
CSV          │   (parse +       (browseable)  (VStack/    (standalone)
Plain text   │    transform)                  HStack)
Local file ──┘
```

---

## Features

- **Several sources at once** — a widget can read from more than one API.
  Each source keeps its fields apart under its own key, so a field path reads
  as `drivers.full_name` or `standings.position`, and never collides.
- **Six source types** — REST/JSON, HTML with CSS selectors, CSV, plain text
  with regular expressions, and local files picked in the browser.
- **A browseable field tree** — every field the source exposes, nested and
  searchable, ready to be dragged onto the canvas.
- **Transforms** — trim, change case, format numbers, format dates, and
  combine fields with `{{field.path}}` templates. The field a transform
  applies to is picked from a list of the fields your source provides, not
  typed by hand.
- **A drag-and-drop canvas** — vertical stacks with drag-to-reorder, nested
  `VStack`/`HStack` containers, and a live preview at real widget dimensions.
- **Images straight from the data** — a field that holds an image URL is
  recognised as such, and dragging it onto the canvas drops an _image_
  element rather than a piece of text. The inspector then offers a picker of
  the image fields the source provides.
- **Tables** — a few records as rows and fields as columns, with an optional
  heading row, shaded alternate rows and lines between them.
- **Charts from the data** — a GitHub-style heatmap, a bar chart, a line chart
  or a radial gauge, plotted from the records your source returns. The editor
  draws the chart as SVG and the generated script draws the same shapes with
  Scriptable's `DrawContext`, so the preview and the widget are identical.
- **Columns and rows** — a stack is a container you can drop elements into.
  It says what it is on the canvas (`HStack` or `VStack`), and its toolbar has
  an add button that puts an element straight inside it, so you never have to
  drag into a small target.
- **Cached images** — the generated script keeps a copy of each image in
  Scriptable's cache, so a widget can render without going to the network.
  Cache files are named after the script and the field they came from, and
  record the URL they hold, so a second script asking for the same image
  finds the copy that is already there.
- **Real Scriptable output** — a standalone `.js` script using the current
  `ListWidget` / `WidgetStack` / `WidgetText` API, ready to paste into the app.
- **A debug panel** — a collapsible VS Code-style bottom panel with Problems,
  Network and Log tabs so a failing HTTP source shows its request, status,
  error and response preview. Toggle it from the top bar or with <kbd>Ctrl</kbd> +
  <kbd>`</kbd>; it opens automatically when a source fails.
- **Accounts and projects** — sign in to keep your widgets, share them with a
  link, and import or export them as JSON.
- **Light and dark themes**, and a layout that works on a phone as well as a
  desktop. The inspector becomes a sheet on a narrow screen and opens when you
  pick an element.

---

## Getting started

```bash
npm install          # install every workspace
npm run dev          # start the API on :4000 and the web app on :5173
```

Open <http://localhost:5173>, create an account, and start building.

For a production build:

```bash
npm run build        # builds the web app and bundles the API
npm run start --workspace @scriptetl/server
```

The server serves the built app as static files, so a single process runs the
whole product.

### Opening it on an iPad or iPhone

`npm run dev` prints the addresses the app is reachable on:

```
  ➜  Web:        http://localhost:5173
  ➜  API:        http://localhost:4000
  ➜  Network:    http://192.168.1.24:5173
```

Open the **Network** address on the device. `localhost` on an iPad means the
iPad itself, not your Mac.

Both servers listen on every interface, and the dev server accepts requests
for any host name, so the app works over the local network without further
configuration. Two things to check if it does not come up:

- The device and the computer must be on the same network, and the network
  must allow devices to talk to each other — some guest Wi-Fi networks do
  not.
- Your firewall may be blocking incoming connections to Node.

The container (below) publishes port 4000 on every interface, so the iPad can
open `http://<your-computer-ip>:4000` directly.

### Running in Docker

```bash
docker compose up -d --build
```

The app is then on <http://localhost:4000> — the API and the web app share
the port. The SQLite database lives in a named volume, so it survives
rebuilding the image.

```bash
docker compose logs -f      # follow the logs
docker compose down          # stop it
docker compose down -v       # stop it and delete the database
```

Or without Compose:

```bash
docker build -t scriptetl .
docker run -d -p 4000:4000 \
  -v scriptetl-data:/app/data \
  -e JWT_SECRET="$(openssl rand -hex 32)" \
  scriptetl
```

The image is Alpine-based, runs as a non-root user, ships a health check, and
contains no TypeScript tooling — the API is bundled and the web app is
pre-built.

### Environment

| Variable            | Default                 | Purpose                                                   |
| ------------------- | ----------------------- | --------------------------------------------------------- |
| `PORT`              | `4000`                  | Port the API listens on                                   |
| `HOST`              | `0.0.0.0`               | Address the API binds to                                  |
| `DATABASE_URL`      | `data/scriptetl.db`     | SQLite file, or `:memory:`                                |
| `JWT_SECRET`        | development fallback    | Secret used to sign sessions — **set this in production** |
| `JWT_EXPIRES_IN`    | `30d`                   | How long a session lasts                                  |
| `WEB_ORIGIN`        | `http://localhost:5173` | Origin allowed by CORS                                    |
| `STATIC_DIR`        | `packages/web/dist`     | Where the built app lives                                 |
| `WEB_ORIGIN`        | `http://localhost:5173` | Comma-separated allowed origins; `*` allows any           |
| `ALLOW_ANY_ORIGIN`  | `true` outside prod     | Reflect any request origin                                |
| `DEFAULT_CACHE_TTL` | `300`                   | Seconds a proxied response is cached                      |
| `MAX_FETCH_BYTES`   | `5242880`               | Largest response the proxy will read                      |

---

## Repository layout

```
packages/
├── shared/   Domain types: sources, fields, the element tree, projects
├── etl/      The pure ETL engine: parsers, transforms, field extraction, code generation
├── server/   Fastify API: auth, projects, sources, the caching fetch proxy
└── web/      React SPA: source panel, canvas editor, code view
scripts/     Development helpers (the dev runner, the LAN address lookup)
```

`shared` and `etl` are dependency-light and run in both Node and the browser.
That is what lets a local CSV be parsed in the page — the file never leaves the
device — while a remote API is fetched by the server, where CORS and API keys
are not a problem.

---

## How the pieces fit

### The ETL engine

`packages/etl` takes a source configuration and produces a `SourceResult`:

1. **Fetch** — a remote source goes through the server proxy; a local file is
   read in the browser and handed to the engine as a string.
2. **Parse** — one adapter per source kind. CSV parsing is RFC 4180;
   HTML parsing uses a real CSS-selector engine on the server.
3. **Transform** — per-field rules run in order against the primary record.
4. **Extract** — the payload is flattened into a tree of `FieldNode`s.

The same code path produces the field tree in the editor and the data the
generated script sees, so the preview and the widget agree.

### The canvas

The canvas holds a tree of elements that maps one-to-one onto Scriptable's
widget API:

| Element   | Scriptable                                                                  |
| --------- | --------------------------------------------------------------------------- |
| Text      | `WidgetText` from `addText()`                                               |
| Image     | `WidgetImage` from `addImage()` — the source is a fixed URL or a field      |
| Spacer    | `WidgetSpacer` from `addSpacer()`                                           |
| Divider   | a `WidgetStack` with a hairline border                                      |
| Chart     | a `WidgetImage` drawn with `DrawContext`                                    |
| Container | a `WidgetStack` — horizontal by default, vertical with `layoutVertically()` |
| Container | `WidgetStack` — horizontal by default, vertical with `layoutVertically()`   |

Drag and drop is built on pointer events rather than the HTML5 drag API, so the
same code works with a mouse, a trackpad, and a finger. Drop indicators
register themselves and are hit-tested geometrically, which keeps nesting
predictable.

Keyboard: <kbd>↑</kbd>/<kbd>↓</kbd> move the selection, <kbd>Alt</kbd> +
<kbd>↑</kbd>/<kbd>↓</kbd> reorder the selected element, <kbd>Home</kbd>/
<kbd>End</kbd> jump to the ends, <kbd>Esc</kbd> deselects. On a touch device
the same things are on buttons — every element has move up, move down,
duplicate and delete in its toolbar, and the toolbar stays visible because
there is no hover to reveal it.

Each field in the tree has a copy button, which puts its path on the
clipboard. The path is what binds an element to a field and what a
`{{template}}` uses.

Wherever a path is needed — the field a text element shows, the field an
image comes from, the field a transform applies to — it is chosen from a
list of the fields the current source provides. A path that is not in the
data is still offered, so a rule written before the source ran is not lost.
A template can have its fields inserted for you.

### Code generation

`generateScript()` in `packages/etl/src/codegen` assembles a standalone
script: a source loader, only the runtime helpers that source needs, the
transform table, and the widget. The generated file is valid JavaScript —
there is a test that parses every script the generator can produce.

Two details worth knowing:

- **Local files** are read from Scriptable's own iCloud folder
  (`FileManager.iCloud()`), so drop the file in the Files app and the widget
  picks it up.
- **HTML sources** are matched with a small regular-expression selector in the
  generated script, because Scriptable has no DOM. It handles `tag`, `.class`,
  `#id` and simple combinations. The editor's preview uses a real HTML
  parser, so very complex selectors may preview correctly but not on device.
- **Images are cached** in Scriptable's cache directory, which every script
  shares. A cache file is named `<script>__<field>.<ext>` and records the URL
  it came from in an extended attribute, which is how another script finds an
  image that is already on the device. Turn caching off per image if you
  need a live picture — a radar map, say.
- **The generated script avoids globals Scriptable may not have.** There is no
  `new URL(...)` and no `Intl`, because Scriptable runs on JavaScriptCore
  rather than in a browser. A test enforces this.
- **A chart plots a list of records.** A source that returns an array is used
  as it is; one that returns a single object becomes one record. A chart can
  also be pointed at a field that holds a list. The value, label and date
  fields are picked from the source, so a chart cannot point at data that is
  not there.
- **One broken source does not break the others.** If a source fails, the rest
  still load and the failure is reported against that source. A widget with
  three sources and one dead endpoint still shows two.
- **A table never shows blank rows.** It shows only as many rows as it has
  records and as many as fit in the space it was given.
- **Chart geometry is computed twice — once in each language.** The editor
  has a TypeScript implementation and the generated script has a JavaScript
  copy. A test runs both over the same records and compares the result, so
  the two cannot drift apart.
- **A gauge shows one value.** It fills a horseshoe arc from the lower left
  to the value, as a percentage of the "full scale" you set — 100 by default.
  The records are combined into that number first: take the first record, the
  sum of them all, the average, the smallest, the largest, or how many there
  are.
- **Only real Scriptable APIs are used.** A test checks every method the
  generated script calls against the documented `DrawContext`, `Path`, `Font`
  and `Color` methods. A method that does not exist would throw on the
  device, not in the editor.

---

## Testing

```bash
npm test          # unit and API integration tests
npm run typecheck # every workspace
npm run lint      # eslint
```

The suite covers the ETL adapters, transforms, the field tree, the element
tree operations that drive drag and drop, and the API endpoints.

The code generator gets the most attention, because a mistake there only
shows up on somebody's iPhone. Every generated script is **executed** against
a mock of the Scriptable runtime (`ListWidget`, `WidgetStack`, `Font`,
`Color`, `Request`, `Script`) inside a `vm` context. The tests then assert on
the widget that was actually built — so a missing helper, a wrong property
name, or a transform that silently does nothing fails the suite rather than
failing on a device.

---

## Scripts

| Command              | What it does                                             |
| -------------------- | -------------------------------------------------------- |
| `npm run dev`        | API and web app together, with the LAN addresses printed |
| `npm run dev:server` | API only, with reload                                    |
| `npm run dev:web`    | Web app only                                             |
| `npm run build`      | Build the web app                                        |
| `npm test`           | Run every test suite                                     |
| `npm run typecheck`  | Type-check every workspace                               |
| `npm run lint`       | Lint the repository                                      |
| `npm run format`     | Format with Prettier                                     |

---

## Notes and limitations

- Scriptable widgets refresh on the operating system's schedule, not on demand.
- The proxy caches responses per URL and header set; `noCache` on a source
  bypasses it while you iterate.
- Advanced ETL — filtering, sorting and grouping rows — is not implemented yet.
  The current transforms operate per field.
- A widget shows one record. Rendering a list of records is future work.

See `TODO.md` for the full plan and what is still open.
