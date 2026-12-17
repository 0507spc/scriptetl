/**
 * Editor state.
 *
 * Holds the project being edited — source, canvas elements, widget settings —
 * plus the result of the last source run. Keeping it in one place lets the
 * source panel, the canvas, and the code view stay in sync.
 */

import type { ElementNode, Project, SourceConfig, WidgetSettings } from '@scriptetl/shared'
import type { BundleResult } from '@scriptetl/etl'
import { DEFAULT_SOURCE, DEFAULT_WIDGET_SETTINGS } from '@scriptetl/shared'
import { createContext, useContext } from 'react'

import type { DebugEntry } from '../debug/debug'

export type RunStatus = 'idle' | 'loading' | 'ready' | 'error'

/** State of the background save to the server. */
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

/** A local file that was read in the browser. Its contents never leave the device. */
export interface LocalFile {
  fileName: string
  mimeType: string
  body: string
  size: number
}

export interface EditorState {
  name: string
  /** Every source the project reads from. */
  sources: SourceConfig[]
  /** The source being edited in the panel. */
  activeSourceId: string
  localFile: LocalFile | null
  elements: ElementNode[]
  settings: WidgetSettings
  result: BundleResult | null
  status: RunStatus
  error: string | null
  warnings: string[]
  /** The server-side project being edited, when there is one. */
  projectId: string | null
  saveStatus: SaveStatus
  /** True once a project has been loaded, so autosave does not fire early. */
  loaded: boolean
}

export type EditorAction =
  | { type: 'set-name'; name: string }
  | { type: 'set-source'; source: SourceConfig }
  | { type: 'add-source'; source: SourceConfig }
  | { type: 'remove-source'; id: string }
  | { type: 'set-active-source'; id: string }
  | { type: 'set-local-file'; file: LocalFile | null }
  | { type: 'set-elements'; elements: ElementNode[] }
  | { type: 'set-settings'; settings: Partial<WidgetSettings> }
  | { type: 'run-start' }
  | { type: 'run-success'; result: BundleResult }
  | { type: 'run-error'; error: string }
  | { type: 'load-project'; project: LoadedProject }
  | { type: 'set-project-id'; projectId: string | null }
  | { type: 'set-save-status'; status: SaveStatus }

export interface LoadedProject {
  id: string
  name: string
  sources: SourceConfig[]
  elements: ElementNode[]
  settings: WidgetSettings
}

export const INITIAL_EDITOR_STATE: EditorState = {
  name: 'Untitled widget',
  sources: [{ ...DEFAULT_SOURCE }],
  activeSourceId: DEFAULT_SOURCE.id,
  localFile: null,
  elements: [],
  settings: DEFAULT_WIDGET_SETTINGS,
  result: null,
  status: 'idle',
  error: null,
  warnings: [],
  projectId: null,
  saveStatus: 'idle',
  loaded: false,
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'set-name':
      return { ...state, name: action.name }
    case 'set-source':
      return {
        ...state,
        sources: state.sources.map((source) =>
          source.id === action.source.id ? action.source : source,
        ),
        result: null,
        status: 'idle',
        error: null,
      }
    case 'add-source':
      return {
        ...state,
        sources: [...state.sources, action.source],
        activeSourceId: action.source.id,
        result: null,
        status: 'idle',
        error: null,
      }
    case 'remove-source': {
      const sources = state.sources.filter((source) => source.id !== action.id)
      return {
        ...state,
        sources,
        activeSourceId:
          state.activeSourceId === action.id ? (sources[0]?.id ?? '') : state.activeSourceId,
        result: null,
        status: 'idle',
        error: null,
      }
    }
    case 'set-active-source':
      return { ...state, activeSourceId: action.id }
    case 'set-local-file':
      return {
        ...state,
        localFile: action.file,
        sources: state.sources.map((source) =>
          source.id === state.activeSourceId && action.file
            ? {
                ...source,
                kind: 'file',
                fileName: action.file.fileName,
                mimeType: action.file.mimeType,
              }
            : source,
        ),
        result: null,
        status: 'idle',
        error: null,
      }
    case 'set-elements':
      return { ...state, elements: action.elements }
    case 'set-settings':
      return { ...state, settings: { ...state.settings, ...action.settings } }
    case 'run-start':
      return { ...state, status: 'loading', error: null, warnings: [] }
    case 'run-success':
      return {
        ...state,
        status: 'ready',
        result: action.result,
        warnings: action.result.meta.warnings,
        error: null,
      }
    case 'run-error':
      return { ...state, status: 'error', error: action.error, result: null, warnings: [] }
    case 'load-project':
      return {
        ...state,
        projectId: action.project.id,
        name: action.project.name,
        sources:
          action.project.sources.length > 0 ? action.project.sources : [{ ...DEFAULT_SOURCE }],
        activeSourceId: action.project.sources[0]?.id ?? DEFAULT_SOURCE.id,
        elements: action.project.elements,
        settings: action.project.settings,
        result: null,
        status: 'idle',
        error: null,
        loaded: true,
      }
    case 'set-project-id':
      return { ...state, projectId: action.projectId }
    case 'set-save-status':
      return { ...state, saveStatus: action.status }
  }
}

export interface EditorContextValue {
  state: EditorState
  dispatch: React.Dispatch<EditorAction>
  /** Run the current source and refresh the field tree. */
  run: () => Promise<void>
  /** The project as it would be saved. */
  toProject: () => Project
  /** Add another source to the project. */
  addSource: () => void
  /** Request/response log for the debug panel. */
  debugEntries: DebugEntry[]
  clearDebug: () => void
}

export const EditorContext = createContext<EditorContextValue | null>(null)

export function useEditor(): EditorContextValue {
  const context = useContext(EditorContext)
  if (!context) throw new Error('useEditor must be used inside an EditorProvider')
  return context
}
