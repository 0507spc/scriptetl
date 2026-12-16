# Scriptable ETL

An ambitious project to give an iPhone-centric view / development platform for
[Scriptable](https://scriptable.app) (the JavaScript widget maker for iOS).

There are two parts to the ETL:

- **ETL** — read from a website / source, process it, and write to a target.
- **Canvas editor** — a drag-and-drop editor that turns the processed data into a
  widget layout, generating the relevant JS code for the Scriptable iOS app.

---

## Product Vision

The target output is small, medium, and large widgets. Selecting any of these opens
a canvas editor that:

1. Provides the element data processed so far — if we read an API, it shows the
   available data (user, age, location, etc.).
2. Lets the user add that data to the widget. The important part is generating the
   `VStack` / `HStack` accordingly — like a canvas, but for JS Scriptable.

---

## Locked-In Decisions

Settled with the user during planning. These are requirements, not options.

| Area               | Decision                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| Platform           | Web app (SPA) — works on iPhone and desktop browsers                                                   |
| Source types       | REST/JSON, HTML (CSS selectors), CSV, plain text (regex), local file picker, image URL/path            |
| Local files        | Local file picker / drag-and-drop; generated code references filenames since Scriptable runs on-device |
| Generated output   | Standalone `.js` Scriptable script                                                                     |
| Theme              | Light + dark toggle, iOS-native feel                                                                   |
| Canvas interaction | Vertical stack with drag-to-reorder primary; nested VStack/HStack containers for complex layouts       |
| Images             | Image element with URL/path + modifiers (size, corners, scaling)                                       |
| Transforms         | Per-field: trim, upper/lower case, number format, date format, template with `{{field}}` placeholders  |
| Auth               | Email + password, hashed (argon2), JWT sessions                                                        |
| Backend            | Node + Fastify + SQLite (`better-sqlite3`)                                                             |
| Data fetching      | Server-side proxy with caching (avoids CORS, keeps auth headers server-side)                           |
| Account scope      | Accounts own projects; sources can be marked public and shared via link                                |
| Project storage    | Server-side persistence via accounts (plus JSON import/export for backup)                              |

---

## Architecture

```
scriptetl/
├── packages/
│   ├── shared/     # Shared types: source model, element tree, project, field tree
│   ├── server/     # Fastify API: auth, projects, sources, fetch proxy, transforms
│   ├── web/        # React SPA: source panel, field tree, canvas editor, code view
│   └── etl/        # Pure ETL engine: adapters, parsers, transforms, field extraction
└── TODO.md
```

**Data flow**

```
Source config ──▶ ETL engine ──▶ Field tree ──▶ Canvas element tree ──▶ Scriptable .js
   (REST/HTML/CSV/      (parse + transform)      (browseable)   (VStack/HStack)   (standalone)
    Text/File)
```

The ETL engine runs on the **server** via the fetch proxy so auth headers stay
server-side, and in the **browser** for local-file sources (parsed in-page, never
uploaded).

---

## Phase 0 — Foundation

- [x] **0.1** Monorepo scaffold (npm workspaces, TypeScript project references)
- [x] **0.2** `packages/shared` — core domain types (Source, Element tree, Project, Field)
- [x] **0.3** `packages/server` — Fastify app, SQLite schema, migrations runner
- [x] **0.4** `packages/web` — Vite + React SPA scaffold
- [x] **0.5** Design tokens & theme system (light/dark toggle, iOS-native palette)
- [x] **0.6** Lint, format, typecheck scripts wired across workspaces

---

## Phase 1 — ETL Source Layer

- [x] **1.1** Source config model + validation (shared)
- [x] **1.2** Adapters: JSON / REST
- [x] **1.3** Adapter: HTML (CSS selectors) — server-side extraction
- [x] **1.4** Adapter: CSV (header inference, type coercion)
- [x] **1.5** Adapter: Plain text (named regex groups)
- [x] **1.6** Adapter: Local file (browser-side parse, never uploaded)
- [x] **1.7** Server-side fetch proxy with TTL cache + request/response logging
- [x] **1.8** Field tree extraction — flatten JSON paths, CSV columns, regex groups, selector results
- [x] **1.9** Transform pipeline — trim, case, number format, date format, template
- [x] **1.10** Source inspector UI — browse field tree, preview raw + transformed data

---

## Phase 2 — Canvas Editor

- [x] **2.1** Element tree model (shared) — text, image, spacer, divider, container, data binding
- [x] **2.2** Data-field palette — drag from field tree onto canvas
- [x] **2.3** Drag-to-reorder within a stack (pointer-based, touch-friendly)
- [x] **2.4** Nested VStack / HStack containers
- [x] **2.5** Element inspector — text, font, weight, color, size, alignment, padding
- [x] **2.6** Live widget preview — renders the canvas as the iPhone widget would
- [x] **2.7** iOS-native polish — spring animations, translucent panels, SF-like typography
- [x] **2.8** Mobile layout — panels collapse into sheets/tabs on narrow screens

---

## Phase 3 — Code Generation

- [x] **3.1** Scriptable emitter — element tree → `VStack` / `HStack` code
- [x] **3.2** Standalone script assembly — fetch + transform + render, self-contained
- [x] **3.3** Source runtime mapping (REST/JSON/CSV/text in Scriptable)
- [x] **3.4** Code view with syntax highlighting + line numbers
- [x] **3.5** Export — copy to clipboard, download `.js`, filename from project name
- [x] **3.6** Generated script self-check (parses as valid JS)

---

## Phase 4 — Projects, Accounts & Sharing

- [x] **4.1** Auth — register, login, JWT, password hashing (argon2)
- [x] **4.2** Project CRUD + autosave (debounced) against the API
- [x] **4.3** Project list UI, rename, duplicate, delete
- [x] **4.4** JSON import / export for backup and hand-off
- [x] **4.5** Public source sharing via link
- [x] **4.6** Auth UI — sign in / register, session persistence, route guard

---

## Phase 5 — Hardening & Polish

- [x] **5.1** Error states — fetch failure, parse failure, auth failure, offline
- [x] **5.2** Empty states — no source, no fields, no elements, no projects
- [x] **5.3** Tests — unit (ETL transforms, emitters) + API integration
- [x] **5.4** Accessibility — keyboard nav, focus rings, ARIA on the canvas
- [x] **5.5** Performance — memoized tree derivation, debounced saves, virtualized lists
- [x] **5.6** Docs — README, architecture notes, how to run

---

## Status Legend

- `[x]` — done
- `[~]` — in progress
- `[ ]` — not started

---

## Notes / Open Questions

- iCloud/Dropbox-backed Scriptable file sources were considered and deferred;
  the local file picker covers the same need for now.
- Advanced ETL (filter/sort/group over rows) deferred to a later phase — the
  current transform set operates per field.
- The iPhone "duo" (iPhone + iPad/Mac continuity) is covered naturally by a
  responsive web app; the Scriptable output itself is device-agnostic.

---

## Phase 6 — Network Access & Containerisation

- [x] **6.1** Dev server binds every interface and accepts any host header
- [x] **6.2** LAN addresses printed on startup, with virtual interfaces filtered out
- [x] **6.3** Single `npm run dev` runner for the API and the web app
- [x] **6.4** CORS allows multiple origins; permissive outside production
- [x] **6.5** API bundled with esbuild — the runtime needs no TypeScript tooling
- [x] **6.6** Multi-stage Dockerfile on Alpine, running as a non-root user
- [x] **6.7** Docker Compose stack with a named volume for the database
- [x] **6.8** Health check, verified end to end against a live API

---

## Phase 7 — Generated Script Correctness

Bugs found by running the generated script instead of only reading it.

- [x] **7.1** A mock Scriptable runtime so generated scripts are executed in tests
- [x] **7.2** Fix: `applyTransforms` was called but never emitted when a source had no transforms
- [x] **7.3** Fix: transforms were applied to the raw payload, not to the primary record
- [x] **7.4** Fix: a transform rule's path was emitted as a comment instead of as data
- [x] **7.5** The editor preview and the generated script now read the same paths
- [x] **7.6** Test files are type-checked along with the source

---

## Phase 8 — Images From Data

- [x] **8.1** Recognise image fields in the ETL — by extension, or by path
- [x] **8.2** Dragging an image field drops an image element, not text
- [x] **8.3** The image inspector offers a picker of the source's image fields
- [x] **8.4** The inspector shows the URL the field currently holds
- [x] **8.5** A preview that will not load is reported instead of left blank
- [x] **8.6** The field tree marks image fields

---

## Phase 9 — Image Caching

- [x] **9.1** Cache images in Scriptable's shared cache directory
- [x] **9.2** Name the cache file after the script and the field it came from
- [x] **9.3** Record the source URL so another script can find the same image
- [x] **9.4** Fall back to the network when the cached image is a different one
- [x] **9.5** A toggle per image, for pictures that must stay live
- [x] **9.6** Remove `new URL` and `Intl` — JavaScriptCore has neither

---

## Phase 10 — Touch Devices & The Inspector

- [x] **10.1** The inspector is reachable on every screen width
- [x] **10.2** It becomes a sheet under 1080px and opens when you pick an element
- [x] **10.3** A button in the top bar opens it on a tablet
- [x] **10.4** Hover-only controls stay visible on a touch device
- [x] **10.5** Move up and move down buttons on every element
- [x] **10.6** Copy the field path from the field tree
- [x] **10.7** Layout tests that render the editor at each width

---

## Phase 11 — Field Pickers

- [x] **11.1** A picker for the field a transform applies to
- [x] **11.2** The same picker for the field a text element shows
- [x] **11.3** The image field picker uses the same component
- [x] **11.4** A path that is not in the data is kept, not lost
- [x] **11.5** Templates can have their fields inserted
- [x] **11.6** Nested fields are offered too — the options walk the tree

---

## Phase 12 — Charts

- [x] **12.1** A chart element — bar, line or heatmap
- [x] **12.2** The source's records are exposed for a chart to plot
- [x] **12.3** Value, label and date fields picked from the source
- [x] **12.4** A GitHub-style heatmap — a column per week, a row per day
- [x] **12.5** Bar and line charts with an optional axis and labels
- [x] **12.6** The preview draws the chart as SVG
- [x] **12.7** The generated script draws it with `DrawContext`
- [x] **12.8** A test runs both and compares the geometry

---

## Phase 13 — Gauge & Columns

- [x] **13.1** A radial gauge — a horseshoe arc filled to the percentage
- [x] **13.2** The value is a percentage of a "full scale" you set
- [x] **13.3** The gauge draws its arc and the percentage in the middle
- [x] **13.4** The gauge is drawn in the preview and in the generated script
- [x] **13.5** A test checks the generated script against the real Scriptable API
- [x] **13.6** Stacks say what they are on the canvas
- [x] **13.7** A stack's toolbar can add an element straight inside it

---

## Phase 14 — Aggregates

- [x] **14.1** The gauge combines its records into one number
- [x] **14.2** First, sum, average, smallest, largest or how many
- [x] **14.3** The preview and the generated script combine them the same way
- [x] **14.4** A total over the full scale is clamped to a full gauge

---

## Phase 15 — Several Sources & Tables

- [x] **15.1** A project reads from more than one source
- [x] **15.2** Each source's fields live under its own key
- [x] **15.3** A path reads as `drivers.full_name`
- [x] **15.4** One broken source does not stop the others
- [x] **15.5** The source panel shows the sources as a list
- [x] **15.6** A table shows records as rows and fields as columns
- [x] **15.7** The table has a heading row, shading and lines
- [x] **15.8** A table never shows blank rows

---

## Outcome

All fifteen phases are complete: **108 / 108 steps**.

What exists today:

- **A working editor** — connect a source, browse the fields it exposes, drag
  them onto a canvas, and see the widget previewed at real iOS dimensions.
- **A drag-and-drop canvas** built on pointer events, so it behaves the same
  with a mouse and with a finger. Elements reorder within a stack and nest
  into `VStack` / `HStack` containers.
- **A real code generator** — the output is a standalone Scriptable script
  using the current `ListWidget` / `WidgetStack` / `WidgetText` API. A test
  parses every script the generator can produce, so the output is always valid
  JavaScript.
- **An ETL engine** shared by the server and the browser: REST/JSON, HTML with
  CSS selectors, CSV, plain text with regular expressions, and local files
  (parsed in the page — the file never leaves the device).
- **Accounts, projects, and sharing** — email and password with argon2
  hashing, JWT sessions, debounced autosave, a project list, JSON import and
  export, and read-only share links.
- **216 tests**, a clean lint run, and a clean type-check across all four
  workspaces. The editor is rendered in jsdom at each screen width to check
  that the inspector is never unreachable. The generated script is executed against a mock Scriptable
  runtime, so mistakes in it fail the suite instead of failing on a device.
- **Runs anywhere** — a Docker image that serves the app and the API from one
  port, as a non-root user, with the database on a volume.
- **Reachable from an iPad or iPhone** — the dev server prints the network
  addresses to open, and the container publishes its port on every
  interface.

### Deliberate limitations

- **HTML on device** — Scriptable has no DOM, so the generated script matches
  simple selectors (`tag`, `.class`, `#id`) with regular expressions. The
  editor preview uses a real HTML parser, so an exotic selector may preview
  correctly but not on the phone.
- **Local files on device** are read from Scriptable's iCloud folder, which is
  where a file has to live for the script to reach it.
- **One record per widget** — rendering a list of records is future work.
- **Row-level ETL** (filter, sort, group) is not implemented; transforms
  operate per field.
- **The dev server allows any host header** so a device on the local network
  can reach it. That is fine on a trusted network but should not be exposed
  to the internet.
