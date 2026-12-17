import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import type { Project, SourceConfig } from '@scriptetl/shared'
import { DEFAULT_SOURCE, toSourceKey } from '@scriptetl/shared'

import { apiRequest } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import { updateProject, type ProjectInput } from '../../lib/projects'
import type { DebugEntry } from '../debug/debug'
import {
  EditorContext,
  INITIAL_EDITOR_STATE,
  editorReducer,
  type EditorContextValue,
  type LoadedProject,
} from './editor-context'
import { runProjectSources } from './run-project-sources'

/** How many debug entries to keep in the panel. */
const MAX_DEBUG_ENTRIES = 200

/** How long to wait after the last edit before saving. */
const AUTOSAVE_DELAY = 1200

export function EditorProvider({
  children,
  projectId,
}: {
  children: ReactNode
  projectId?: string
}) {
  const [state, dispatch] = useReducer(editorReducer, INITIAL_EDITOR_STATE)
  const [debugEntries, setDebugEntries] = useState<DebugEntry[]>([])
  const { sources } = state
  const { status: authStatus } = useAuth()

  const timer = useRef<number | null>(null)
  /** The edit waiting for the debounce, so it can be flushed when leaving. */
  const pendingSave = useRef<{ id: string; payload: ProjectInput; seq: number } | null>(null)
  const saveSequence = useRef(0)

  /* ---------------------------------------------------------------- */
  /* Loading                                                          */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    if (!projectId) {
      dispatch({ type: 'set-active-source', id: INITIAL_EDITOR_STATE.activeSourceId })
      return
    }

    let cancelled = false

    async function load() {
      try {
        const response = await apiRequest<{ project: LoadedProject }>(`/api/projects/${projectId}`)
        if (cancelled) return
        dispatch({ type: 'load-project', project: response.project })
      } catch (error) {
        if (cancelled) return
        dispatch({
          type: 'run-error',
          error: error instanceof Error ? error.message : 'Could not open the project',
        })
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [projectId])

  /* ---------------------------------------------------------------- */
  /* Autosave                                                         */
  /* ---------------------------------------------------------------- */

  const persist = useCallback(
    async (id: string, payload: ProjectInput, seq: number, keepalive = false) => {
      dispatch({ type: 'set-save-status', status: 'saving' })
      try {
        await updateProject(id, payload, { keepalive })
        if (saveSequence.current === seq) pendingSave.current = null
        dispatch({ type: 'set-save-status', status: 'saved' })
      } catch {
        dispatch({ type: 'set-save-status', status: 'error' })
      }
    },
    [],
  )

  useEffect(() => {
    if (!state.loaded || !state.projectId) return
    if (authStatus !== 'authenticated') return

    dispatch({ type: 'set-save-status', status: 'idle' })

    const id = state.projectId
    const payload: ProjectInput = {
      name: state.name,
      sources: state.sources,
      elements: state.elements,
      settings: state.settings,
    }
    const seq = ++saveSequence.current
    pendingSave.current = { id, payload, seq }

    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      timer.current = null
      void persist(id, payload, seq)
    }, AUTOSAVE_DELAY)

    return () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current)
        timer.current = null
      }
    }
  }, [
    state.loaded,
    state.projectId,
    state.name,
    state.sources,
    state.elements,
    state.settings,
    authStatus,
    persist,
  ])

  // Leaving the page should not drop the edit made in the last second before
  // the debounce timer fires. Flush it with keepalive so the request survives.
  const flushPendingSave = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
    const pending = pendingSave.current
    if (!pending) return
    pendingSave.current = null
    void updateProject(pending.id, pending.payload, { keepalive: true }).catch(() => undefined)
  }, [])

  useEffect(() => {
    const onPageHide = () => flushPendingSave()
    window.addEventListener('pagehide', onPageHide)
    return () => {
      window.removeEventListener('pagehide', onPageHide)
      flushPendingSave()
    }
  }, [flushPendingSave])

  /* ---------------------------------------------------------------- */
  /* Running the sources                                              */
  /* ---------------------------------------------------------------- */

  const run = useCallback(async () => {
    dispatch({ type: 'run-start' })

    const outcome = await runProjectSources({
      sources,
      localBody: state.localFile?.body,
    })

    setDebugEntries((previous) => [...previous, ...outcome.entries].slice(-MAX_DEBUG_ENTRIES))

    if (outcome.result) {
      dispatch({ type: 'run-success', result: outcome.result })
    } else {
      dispatch({ type: 'run-error', error: outcome.error ?? 'Could not run the sources' })
    }
  }, [sources, state.localFile])

  const clearDebug = useCallback(() => setDebugEntries([]), [])

  const toProject = useCallback(
    (): Project => ({
      id: state.projectId ?? 'local',
      name: state.name,
      ownerId: 'local',
      sources: state.sources,
      elements: state.elements,
      settings: state.settings,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
    [state.projectId, state.name, state.sources, state.elements, state.settings],
  )

  /** Add a source, giving it a namespace that is not already taken. */
  const addSource = useCallback(() => {
    const taken = sources.map((source) => source.key)
    const name = `Source ${sources.length + 1}`
    const source: SourceConfig = {
      ...DEFAULT_SOURCE,
      id: `source_${Math.random().toString(36).slice(2, 10)}`,
      name,
      key: toSourceKey(name, taken),
    }
    dispatch({ type: 'add-source', source })
  }, [sources])

  const value = useMemo<EditorContextValue>(
    () => ({ state, dispatch, run, toProject, addSource, debugEntries, clearDebug }),
    [state, run, toProject, addSource, debugEntries, clearDebug],
  )

  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>
}
