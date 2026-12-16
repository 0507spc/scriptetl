import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import type { ReactNode } from 'react'

import { runSources } from '@scriptetl/etl'
import type { Project, SourceConfig } from '@scriptetl/shared'
import { DEFAULT_SOURCE, toSourceKey } from '@scriptetl/shared'

import { apiRequest } from '../../lib/api'
import { useAuth } from '../../lib/auth-context'
import { updateProject } from '../../lib/projects'
import {
  EditorContext,
  INITIAL_EDITOR_STATE,
  editorReducer,
  type EditorContextValue,
  type LoadedProject,
} from './editor-context'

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
  const { sources } = state
  const { status: authStatus } = useAuth()

  const timer = useRef<number | null>(null)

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

  const save = useCallback(async () => {
    if (!state.projectId) return
    dispatch({ type: 'set-save-status', status: 'saving' })
    try {
      await updateProject(state.projectId, {
        name: state.name,
        sources: state.sources,
        elements: state.elements,
        settings: state.settings,
      })
      dispatch({ type: 'set-save-status', status: 'saved' })
    } catch {
      dispatch({ type: 'set-save-status', status: 'error' })
    }
  }, [state.projectId, state.name, state.sources, state.elements, state.settings])

  useEffect(() => {
    if (!state.loaded || !state.projectId) return
    if (authStatus !== 'authenticated') return

    dispatch({ type: 'set-save-status', status: 'idle' })

    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      void save()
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
    save,
  ])

  /* ---------------------------------------------------------------- */
  /* Running the sources                                              */
  /* ---------------------------------------------------------------- */

  const run = useCallback(async () => {
    dispatch({ type: 'run-start' })

    try {
      // A local file is parsed in the browser; its contents are never uploaded.
      const local = state.localFile
      const runnable = sources.map((source) =>
        source.kind === 'file' && local && !source.http?.url
          ? { ...source, kind: 'file' as const }
          : source,
      )

      const result = await runSources(runnable, {
        body: local?.body,
      })
      dispatch({ type: 'run-success', result })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not run the sources'
      dispatch({ type: 'run-error', error: message })
    }
  }, [sources, state.localFile])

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
    () => ({ state, dispatch, run, toProject, addSource }),
    [state, run, toProject, addSource],
  )

  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>
}
