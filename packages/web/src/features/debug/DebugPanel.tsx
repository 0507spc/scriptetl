/**
 * The debug panel.
 *
 * A collapsible bottom panel, like the one in VS Code: Problems lists what
 * went wrong in the last run, Network shows every request and response, and
 * Log shows the timeline. Toggle it from the top bar or with Ctrl+`.
 */

import { useEffect, useMemo, useState } from 'react'

import { IconClose, IconTrash, IconWarning } from '../../components/icons'
import { Button } from '../../components/ui'
import { useEditor } from '../editor/editor-context'
import { countProblems, latestRunId, maskHeaderValue, type DebugEntry } from './debug'
import './DebugPanel.css'

type Tab = 'problems' | 'network' | 'log'

export interface DebugPanelProps {
  onClose: () => void
}

export function DebugPanel({ onClose }: DebugPanelProps) {
  const { state, debugEntries, clearDebug } = useEditor()
  const [tab, setTab] = useState<Tab>('problems')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const latestId = debugEntries[debugEntries.length - 1]?.id
  useEffect(() => {
    if (latestId) setSelectedId(latestId)
  }, [latestId])

  const runId = latestRunId(debugEntries)
  const problems = useMemo(
    () =>
      debugEntries.filter(
        (entry) => entry.runId === runId && (!entry.ok || entry.warnings.length > 0),
      ),
    [debugEntries, runId],
  )
  const problemCount = countProblems(debugEntries)
  const selected =
    debugEntries.find((entry) => entry.id === selectedId) ??
    debugEntries[debugEntries.length - 1] ??
    null

  return (
    <section className="debug-panel" role="region" aria-label="Debug panel">
      <header className="debug-panel__header">
        <div className="debug-panel__tabs" role="tablist" aria-label="Debug views">
          <TabButton
            active={tab === 'problems'}
            onClick={() => setTab('problems')}
            label="Problems"
            count={problemCount}
            tone={problemCount > 0 ? 'danger' : undefined}
          />
          <TabButton
            active={tab === 'network'}
            onClick={() => setTab('network')}
            label="Network"
            count={debugEntries.length}
          />
          <TabButton active={tab === 'log'} onClick={() => setTab('log')} label="Log" />
        </div>

        <div className="debug-panel__actions">
          <Button
            variant="plain"
            size="sm"
            icon={<IconTrash size={14} />}
            onClick={clearDebug}
            disabled={debugEntries.length === 0}
            aria-label="Clear debug log"
          >
            Clear
          </Button>
          <button
            type="button"
            className="debug-panel__close"
            onClick={onClose}
            aria-label="Close debug panel"
          >
            <IconClose size={15} />
          </button>
        </div>
      </header>

      <div className="debug-panel__body">
        {tab === 'problems' ? (
          <ProblemsView
            problems={problems}
            stateError={state.error}
            stateWarnings={state.warnings}
            onInspect={(entry) => {
              setSelectedId(entry.id)
              setTab('network')
            }}
          />
        ) : null}
        {tab === 'network' ? (
          <NetworkView entries={debugEntries} selected={selected} onSelect={setSelectedId} />
        ) : null}
        {tab === 'log' ? <LogView entries={debugEntries} /> : null}
      </div>
    </section>
  )
}

function TabButton({
  active,
  onClick,
  label,
  count,
  tone,
}: {
  active: boolean
  onClick: () => void
  label: string
  count?: number
  tone?: 'danger'
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      className={`debug-panel__tab ${active ? 'is-active' : ''}`}
      onClick={onClick}
    >
      {label}
      {count !== undefined && count > 0 ? (
        <span className={`debug-panel__count ${tone ? `debug-panel__count--${tone}` : ''}`}>
          {count}
        </span>
      ) : null}
    </button>
  )
}

function ProblemsView({
  problems,
  stateError,
  stateWarnings,
  onInspect,
}: {
  problems: DebugEntry[]
  stateError: string | null
  stateWarnings: string[]
  onInspect: (entry: DebugEntry) => void
}) {
  // The state-level error and warnings can mention things the entries do not
  // carry (for example a validation error before a request was made).
  const hasAny = problems.length > 0 || Boolean(stateError) || stateWarnings.length > 0

  if (!hasAny) {
    return (
      <p className="debug-panel__empty">
        No problems found. Run a source to check it — errors and warnings appear here.
      </p>
    )
  }

  return (
    <div className="debug-problems">
      {problems.map((entry) => (
        <div className="debug-problem" key={entry.id}>
          <div className="debug-problem__head">
            <span className={`debug-problem__level ${entry.ok ? 'is-warning' : 'is-error'}`}>
              {entry.ok ? 'WARNING' : 'ERROR'}
            </span>
            <strong>{entry.sourceName}</strong>
            <time>{formatTime(entry.timestamp)}</time>
            <button
              type="button"
              className="debug-problem__inspect"
              onClick={() => onInspect(entry)}
            >
              View request
            </button>
          </div>
          {entry.error ? (
            <pre className="debug-problem__message is-error">{entry.error}</pre>
          ) : null}
          {entry.warnings.map((warning, index) => (
            <pre className="debug-problem__message is-warning" key={index}>
              {warning}
            </pre>
          ))}
        </div>
      ))}

      {stateError && problems.length === 0 ? (
        <div className="debug-problem">
          <div className="debug-problem__head">
            <span className="debug-problem__level is-error">ERROR</span>
            <strong>Run sources</strong>
          </div>
          <pre className="debug-problem__message is-error">{stateError}</pre>
        </div>
      ) : null}

      {stateWarnings.map((warning, index) => {
        if (problems.some((entry) => entry.error === warning || entry.warnings.includes(warning))) {
          return null
        }
        return (
          <div className="debug-problem" key={`warning-${index}`}>
            <div className="debug-problem__head">
              <span className="debug-problem__level is-warning">WARNING</span>
              <strong>Source</strong>
            </div>
            <pre className="debug-problem__message is-warning">{warning}</pre>
          </div>
        )
      })}
    </div>
  )
}

function NetworkView({
  entries,
  selected,
  onSelect,
}: {
  entries: DebugEntry[]
  selected: DebugEntry | null
  onSelect: (id: string) => void
}) {
  if (entries.length === 0) {
    return (
      <p className="debug-panel__empty">
        No requests yet. Run a source to see its request, status and response here.
      </p>
    )
  }

  return (
    <div className="debug-network">
      <div className="debug-network__list" aria-label="Requests">
        {entries.map((entry) => (
          <button
            type="button"
            key={entry.id}
            className={`debug-request ${selected?.id === entry.id ? 'is-selected' : ''}`}
            onClick={() => onSelect(entry.id)}
          >
            <span className={`debug-request__method debug-request__method--${entry.kind}`}>
              {entry.method ?? (entry.kind === 'file' ? 'FILE' : 'ERR')}
            </span>
            <span className="debug-request__url" title={entry.url ?? entry.sourceName}>
              {entry.url ?? entry.sourceName}
            </span>
            <span className={`debug-request__status ${entry.ok ? 'is-ok' : 'is-error'}`}>
              {statusLabel(entry)}
            </span>
            {entry.durationMs !== undefined ? (
              <span className="debug-request__duration">{entry.durationMs} ms</span>
            ) : null}
          </button>
        ))}
      </div>

      <div className="debug-network__detail">
        {selected ? <RequestDetail entry={selected} /> : null}
      </div>
    </div>
  )
}

function RequestDetail({ entry }: { entry: DebugEntry }) {
  const meta: Array<[string, string]> = []
  if (entry.status !== undefined) meta.push(['Status', String(entry.status)])
  if (entry.contentType) meta.push(['Content type', entry.contentType])
  if (entry.durationMs !== undefined) meta.push(['Duration', `${entry.durationMs} ms`])
  if (entry.records !== undefined) meta.push(['Records', String(entry.records)])
  if (entry.fieldCount !== undefined) meta.push(['Fields', String(entry.fieldCount)])
  if (entry.fromCache !== undefined) meta.push(['Cache', entry.fromCache ? 'hit' : 'miss'])

  return (
    <div className="debug-detail">
      <div className="debug-detail__head">
        <h3>{entry.sourceName}</h3>
        <span className={`debug-detail__status ${entry.ok ? 'is-ok' : 'is-error'}`}>
          {entry.ok ? 'OK' : 'Failed'}
        </span>
      </div>

      {entry.url ? (
        <p className="debug-detail__request">
          <span className="debug-detail__method">{entry.method}</span>
          <code>{entry.url}</code>
        </p>
      ) : (
        <p className="debug-detail__request">
          <span className="debug-detail__method">LOCAL</span>
          <code>{entry.sourceName} (read in the browser)</code>
        </p>
      )}

      {meta.length > 0 ? (
        <dl className="debug-detail__meta">
          {meta.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {entry.error ? (
        <DetailSection title="Error">
          <pre className="debug-detail__pre is-error">{entry.error}</pre>
        </DetailSection>
      ) : null}

      {entry.warnings.length > 0 ? (
        <DetailSection title={`Warnings (${entry.warnings.length})`}>
          {entry.warnings.map((warning, index) => (
            <pre className="debug-detail__pre is-warning" key={index}>
              {warning}
            </pre>
          ))}
        </DetailSection>
      ) : null}

      {entry.headers.length > 0 ? (
        <DetailSection title="Request headers">
          <dl className="debug-detail__headers">
            {entry.headers.map((header) => (
              <div key={header.name}>
                <dt>{header.name}</dt>
                <dd>{maskHeaderValue(header.name, header.value)}</dd>
              </div>
            ))}
          </dl>
        </DetailSection>
      ) : null}

      {entry.requestBody ? (
        <DetailSection title="Request body">
          <pre className="debug-detail__pre">{entry.requestBody}</pre>
        </DetailSection>
      ) : null}

      {entry.responsePreview ? (
        <DetailSection title="Response preview">
          <pre className="debug-detail__pre">{entry.responsePreview}</pre>
        </DetailSection>
      ) : null}
    </div>
  )
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="debug-detail__section">
      <h4>{title}</h4>
      {children}
    </section>
  )
}

function LogView({ entries }: { entries: DebugEntry[] }) {
  if (entries.length === 0) {
    return <p className="debug-panel__empty">Nothing has run yet.</p>
  }

  return (
    <ol className="debug-log">
      {entries.map((entry) => (
        <li key={entry.id} className={entry.ok ? '' : 'is-error'}>
          <time>{formatTime(entry.timestamp)}</time>
          <IconWarning size={12} />
          <span className="debug-log__source">{entry.sourceName}</span>
          <span className="debug-log__message">{describeEntry(entry)}</span>
        </li>
      ))}
    </ol>
  )
}

function statusLabel(entry: DebugEntry): string {
  if (entry.status !== undefined) return String(entry.status)
  if (entry.kind === 'error') return 'ERR'
  return entry.ok ? 'OK' : 'ERR'
}

function describeEntry(entry: DebugEntry): string {
  if (entry.kind === 'error') return entry.error ?? 'The run failed'

  const request = entry.url
    ? `${entry.method ?? 'GET'} ${entry.url}`
    : `${entry.sourceName} (local file)`
  const parts = [`${request} → ${statusLabel(entry)}`]
  if (entry.durationMs !== undefined) parts.push(`${entry.durationMs} ms`)
  if (entry.records !== undefined) parts.push(`${entry.records} record(s)`)
  if (entry.fromCache) parts.push('from cache')
  if (!entry.ok && entry.error) parts.push(entry.error)
  return parts.join(' · ')
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${String(
    date.getMilliseconds(),
  ).padStart(3, '0')}`
}
