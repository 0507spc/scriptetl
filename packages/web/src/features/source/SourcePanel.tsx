/**
 * The source panel.
 *
 * A project can read from several sources at once, so the panel shows them
 * as a list. Each one keeps its fields apart, under its own namespace.
 */

import { useCallback, useState } from 'react'

import { IconClose, IconPlus, IconRefresh, IconWarning } from '../../components/icons'
import { Badge, Button, Segmented } from '../../components/ui'
import { useEditor } from '../editor/editor-context'
import { FieldTreeView } from './FieldTreeView'
import { SourceForm } from './SourceForm'
import './SourcePanel.css'

type Tab = 'source' | 'fields'

export interface SourcePanelProps {
  /** Called when a field is added to the canvas with the + button. */
  onInsertField?: (path: string, imageLike?: boolean) => void
}

export function SourcePanel({ onInsertField }: SourcePanelProps) {
  const { state, dispatch, run, addSource } = useEditor()
  const [tab, setTab] = useState<Tab>('source')

  const active =
    state.sources.find((source) => source.id === state.activeSourceId) ?? state.sources[0]

  const handleFile = useCallback(
    async (file: File) => {
      const body = await file.text()
      dispatch({
        type: 'set-local-file',
        file: {
          fileName: file.name,
          mimeType: file.type,
          body,
          size: file.size,
        },
      })
    },
    [dispatch],
  )

  const running = state.status === 'loading'
  const fieldCount = state.result?.fields.length ?? 0
  const failed = (state.result?.sources ?? []).filter((source) => !source.ok)

  if (!active) {
    return (
      <div className="source-panel">
        <div className="source-panel__body">
          <p className="source-panel__empty">This project has no sources yet.</p>
          <Button variant="filled" size="md" icon={<IconPlus size={15} />} onClick={addSource}>
            Add a source
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="source-panel">
      <div className="source-panel__tabs">
        <Segmented
          size="sm"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'source', label: 'Sources' },
            { value: 'fields', label: fieldCount > 0 ? `Fields · ${fieldCount}` : 'Fields' },
          ]}
        />
        {state.result ? <Badge tone="success">{state.result.recordCount} records</Badge> : null}
      </div>

      {tab === 'source' ? (
        <>
          <div className="source-panel__list">
            {state.sources.map((source) => {
              const run = state.result?.sources.find((item) => item.key === source.key)
              const isActive = source.id === active.id

              return (
                <button
                  key={source.id}
                  type="button"
                  className={`source-tab ${isActive ? 'is-active' : ''}`}
                  onClick={() => dispatch({ type: 'set-active-source', id: source.id })}
                >
                  <span className="source-tab__key">{source.key}</span>
                  <span className="source-tab__name">{source.name}</span>
                  {run && !run.ok ? (
                    <span className="source-tab__error" title={run.error}>
                      <IconWarning size={13} />
                    </span>
                  ) : null}
                  {state.sources.length > 1 ? (
                    <span
                      className="source-tab__remove"
                      role="button"
                      tabIndex={0}
                      aria-label={`Remove ${source.name}`}
                      onClick={(event) => {
                        event.stopPropagation()
                        dispatch({ type: 'remove-source', id: source.id })
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.stopPropagation()
                          dispatch({ type: 'remove-source', id: source.id })
                        }
                      }}
                    >
                      <IconClose size={12} />
                    </span>
                  ) : null}
                </button>
              )
            })}

            <button
              type="button"
              className="source-tab source-tab--add"
              onClick={addSource}
              aria-label="Add another source"
            >
              <IconPlus size={14} />
            </button>
          </div>

          <div className="source-panel__body">
            <SourceForm
              source={active}
              fields={state.result?.fields ?? []}
              fileName={
                state.localFile && active.kind === 'file' ? state.localFile.fileName : undefined
              }
              onChange={(source) => dispatch({ type: 'set-source', source })}
              onFile={(file) => void handleFile(file)}
            />

            <Button
              variant="filled"
              size="lg"
              fullWidth
              loading={running}
              icon={<IconRefresh size={16} />}
              onClick={() => void run()}
            >
              {running
                ? 'Running…'
                : state.sources.length > 1
                  ? `Run ${state.sources.length} sources`
                  : 'Run source'}
            </Button>

            {state.error ? (
              <div className="source-panel__error" role="alert">
                <IconWarning size={15} />
                <span>{state.error}</span>
              </div>
            ) : null}

            {failed.length > 0 ? (
              <div className="source-panel__warnings">
                {failed.map((source) => (
                  <p key={source.key} className="source-panel__warning">
                    <IconWarning size={13} />
                    <span>
                      <strong>{source.name}</strong> — {source.error}
                    </span>
                  </p>
                ))}
              </div>
            ) : null}

            {state.warnings.length > 0 ? (
              <div className="source-panel__warnings">
                {state.warnings.map((warning) => (
                  <p key={warning} className="source-panel__warning">
                    <IconWarning size={13} />
                    <span>{warning}</span>
                  </p>
                ))}
              </div>
            ) : null}
          </div>
        </>
      ) : (
        <div className="source-panel__body">
          <FieldTreeView
            fields={state.result?.fields ?? []}
            onInsert={
              onInsertField ? (field) => onInsertField(field.path, field.imageLike) : undefined
            }
            emptyMessage="Run the sources to see the fields they provide."
          />
        </div>
      )}
    </div>
  )
}
