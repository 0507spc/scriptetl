import { buildValues, findElement, type ElementNode } from '@scriptetl/shared'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'

import { IconClose, IconSettings } from '../../components/icons'
import { OfflineBanner } from '../../components/OfflineBanner'
import { TopBar } from '../../components/TopBar'
import { Button, Segmented } from '../../components/ui'
import { IconCode, IconSparkle } from '../../components/icons'
import { Canvas } from '../canvas/Canvas'
import { ElementPalette } from '../canvas/ElementPalette'
import { DndProvider } from '../canvas/dnd/DndProvider'
import { DragOverlay } from '../canvas/dnd/DragOverlay'
import { ElementInspector } from '../inspector/ElementInspector'
import { WidgetSettingsPanel } from '../inspector/WidgetSettingsPanel'
import { CodeSheet } from '../code/CodeSheet'
import { toFileName } from '../code/useExport'
import { ShareButton } from '../share/ShareButton'
import { SourcePanel } from '../source/SourcePanel'
import { EditorProvider } from './EditorProvider'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { useEditor } from './editor-context'
import { MobileTabs, type MobileTab } from './MobileTabs'
import { useCanvasActions } from './useCanvasActions'
import { WidgetFrame } from './WidgetFrame'
import './EditorPage.css'

type SideTab = 'design' | 'code'

export function EditorPage() {
  const { projectId } = useParams<{ projectId: string }>()
  return (
    <EditorProvider projectId={projectId}>
      <EditorLayout />
    </EditorProvider>
  )
}

function EditorLayout() {
  const { state, dispatch } = useEditor()
  const [tab, setTab] = useState<SideTab>('design')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [mobileTab, setMobileTab] = useState<MobileTab>('canvas')
  const [codeOpen, setCodeOpen] = useState(false)

  // Under this width there is not room for three columns, so the inspector
  // becomes a sheet that slides in over the editor.
  const compact = useMediaQuery('(max-width: 1080px)')
  const [inspectorOpen, setInspectorOpen] = useState(false)

  const setElements = (next: ElementNode[]) => dispatch({ type: 'set-elements', elements: next })
  const actions = useCanvasActions(state.elements, setElements)

  const values = useMemo(() => buildValues(state.result?.transformed), [state.result])

  // The records a chart or table plots come from the source it is pointed at.
  const records = useMemo(() => {
    const runs = state.result?.sources ?? []

    const wanted = state.elements.find(
      (node): node is Extract<ElementNode, { type: 'chart' | 'table' }> =>
        node.type === 'chart' || node.type === 'table',
    )
    const key = wanted?.recordsSource
    const run = key ? runs.find((item) => item.key === key) : runs[0]
    return run?.result?.records ?? []
  }, [state.result, state.elements])

  const selected = useMemo(
    () => (selectedId ? (findElement(state.elements, selectedId)?.node ?? null) : null),
    [state.elements, selectedId],
  )

  // The generator is loaded on demand — the code view is closed by default,
  // so its weight should not be paid until it is opened.
  const [code, setCode] = useState('')

  useEffect(() => {
    let cancelled = false

    void import('@scriptetl/etl/codegen').then(({ generateScript }) => {
      if (cancelled) return
      setCode(
        generateScript({
          projectName: state.name,
          sources: state.sources,
          elements: state.elements,
          settings: state.settings,
        }),
      )
    })

    return () => {
      cancelled = true
    }
  }, [state.name, state.sources, state.elements, state.settings])

  const fileName = useMemo(() => toFileName(state.name), [state.name])

  const selectElement = useCallback(
    (id: string | null) => {
      setSelectedId(id)
      // On a narrow screen the inspector is a sheet, so opening it is the
      // only way to see what was selected.
      if (compact && id) setInspectorOpen(true)
    },
    [compact],
  )

  const closeInspector = useCallback(() => {
    setInspectorOpen(false)
    setMobileTab((tab) => (tab === 'design' ? 'canvas' : tab))
  }, [])

  const deleteElement = useCallback(
    (id: string) => {
      actions.onDelete(id)
      setSelectedId(null)
      closeInspector()
    },
    [actions, closeInspector],
  )

  return (
    <DndProvider onDrop={actions.onDrop}>
      <div className="app-shell">
        <OfflineBanner />
        <TopBar
          projectName={state.name}
          onProjectNameChange={(name) => dispatch({ type: 'set-name', name })}
          widgetSize={state.settings.size}
          onWidgetSizeChange={(size) => dispatch({ type: 'set-settings', settings: { size } })}
          onExport={() => setCodeOpen(true)}
          saveStatus={state.saveStatus}
          extra={
            <>
              {compact ? (
                <Button
                  variant="plain"
                  size="sm"
                  icon={<IconSettings size={16} />}
                  onClick={() => setInspectorOpen(true)}
                  aria-label="Show the inspector"
                />
              ) : null}
              <ShareButton projectId={state.projectId} />
            </>
          }
        />

        <div className={`editor editor--mobile-${mobileTab}`}>
          <aside className="editor__side editor__side--left">
            <SourcePanel onInsertField={actions.onInsertField} />
          </aside>

          <main className="editor__canvas">
            <div className="editor__canvas-scroll">
              <WidgetFrame size={state.settings.size} theme={previewTheme(state.settings.theme)}>
                <Canvas
                  elements={state.elements}
                  selectedId={selectedId}
                  values={values}
                  fields={state.result?.fields ?? []}
                  onSelect={selectElement}
                  onDelete={deleteElement}
                  onDuplicate={actions.onDuplicate}
                  onMoveBy={actions.onMoveBy}
                  records={records}
                  onAddChild={actions.onAddChild}
                  onBackgroundClick={() => {
                    setSelectedId(null)
                    closeInspector()
                  }}
                />

                {state.elements.length === 0 ? (
                  <div className="editor__preview-empty">
                    <IconSparkle size={22} />
                    <span>Drag a field here to build your widget</span>
                  </div>
                ) : null}
              </WidgetFrame>
            </div>

            <div className="editor__canvas-footer">
              <ElementPalette onAdd={actions.onAdd} />
              <p className="editor__hint">
                <kbd>↑</kbd> <kbd>↓</kbd> select · <kbd>Alt</kbd> + <kbd>↑</kbd> reorder
              </p>
            </div>
          </main>

          {compact && inspectorOpen ? (
            <div className="editor__sheet-backdrop" onClick={closeInspector} aria-hidden />
          ) : null}

          <aside
            className={`editor__side editor__side--right ${compact ? 'is-sheet' : ''} ${
              compact && inspectorOpen ? 'is-open' : ''
            }`}
            aria-hidden={compact && !inspectorOpen}
          >
            <div className="editor__side-header">
              <Segmented
                size="sm"
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'design', label: 'Design' },
                  { value: 'code', label: 'Code' },
                ]}
              />
              {compact ? (
                <button
                  type="button"
                  className="editor__sheet-close"
                  onClick={closeInspector}
                  aria-label="Close the inspector"
                >
                  <IconClose size={16} />
                </button>
              ) : null}
            </div>

            <div className="editor__side-body">
              {tab === 'design' ? (
                selected ? (
                  <ElementInspector
                    node={selected}
                    fields={state.result?.fields ?? []}
                    values={values}
                    sources={state.sources.map((source) => ({
                      key: source.key,
                      name: source.name,
                    }))}
                    onChange={actions.onUpdate}
                    onDelete={deleteElement}
                  />
                ) : (
                  <WidgetSettingsPanel
                    size={state.settings.size}
                    theme={state.settings.theme}
                    margin={state.settings.margin}
                    onChange={(settings) => dispatch({ type: 'set-settings', settings })}
                  />
                )
              ) : (
                <div className="editor__code-panel">
                  <Button
                    variant="filled"
                    size="md"
                    icon={<IconCode size={15} />}
                    onClick={() => setCodeOpen(true)}
                  >
                    Open generated script
                  </Button>
                  <p className="editor__code-hint">
                    The script is standalone — paste it straight into the Scriptable app.
                  </p>
                </div>
              )}
            </div>
          </aside>
        </div>

        <DragOverlay />

        {codeOpen ? (
          <CodeSheet code={code} fileName={fileName} onClose={() => setCodeOpen(false)} />
        ) : null}

        <MobileTabs
          active={compact && inspectorOpen ? 'design' : mobileTab}
          onChange={(next) => {
            setMobileTab(next)
            if (next === 'design') setInspectorOpen(true)
          }}
        />
      </div>
    </DndProvider>
  )
}

function previewTheme(theme: 'light' | 'dark' | 'auto'): 'light' | 'dark' {
  if (theme !== 'auto') return theme
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches
  return prefersDark ? 'dark' : 'light'
}
