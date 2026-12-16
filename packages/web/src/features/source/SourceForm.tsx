/**
 * The source configuration form.
 *
 * Each source kind gets the fields it needs. The form writes straight into
 * the editor state, so nothing is lost if the user switches tabs.
 */

import type {
  CsvDelimiter,
  FieldNode,
  HttpMethod,
  SelectorRule,
  SourceConfig,
  SourceKind,
  TextPattern,
} from '@scriptetl/shared'
import { createId } from '@scriptetl/shared'
import { useRef, useState } from 'react'

import { IconPlus, IconTrash } from '../../components/icons'
import { Button, Field, FieldGroup, Select, TextInput, Toggle } from '../../components/ui'
import { TransformEditor } from './TransformEditor'
import './SourceForm.css'

const KIND_OPTIONS: Array<{ value: SourceKind; label: string }> = [
  { value: 'rest', label: 'REST' },
  { value: 'html', label: 'HTML' },
  { value: 'csv', label: 'CSV' },
  { value: 'text', label: 'Text' },
  { value: 'file', label: 'File' },
]

const METHOD_OPTIONS: Array<{ value: HttpMethod; label: string }> = [
  { value: 'GET', label: 'GET' },
  { value: 'POST', label: 'POST' },
  { value: 'PUT', label: 'PUT' },
  { value: 'PATCH', label: 'PATCH' },
  { value: 'DELETE', label: 'DELETE' },
]

const DELIMITER_OPTIONS: Array<{ value: CsvDelimiter; label: string }> = [
  { value: ',', label: 'Comma ( , )' },
  { value: ';', label: 'Semicolon ( ; )' },
  { value: '\t', label: 'Tab' },
  { value: '|', label: 'Pipe ( | )' },
]

export interface SourceFormProps {
  source: SourceConfig
  onChange: (source: SourceConfig) => void
  onFile: (file: File) => void
  fileName?: string
  /** Fields currently available, used to suggest transform targets. */
  fields?: FieldNode[]
}

export function SourceForm({ source, onChange, onFile, fileName, fields = [] }: SourceFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const http = source.http ?? { url: '', method: 'GET' as HttpMethod, headers: [] }

  const patchHttp = (patch: Partial<typeof http>) => {
    onChange({ ...source, http: { ...http, ...patch } })
  }

  return (
    <div className="source-form">
      <Field
        label="Key"
        hint="The namespace this source's fields live under, so a path reads like drivers.full_name."
      >
        <TextInput
          value={source.key}
          onChange={(event) =>
            onChange({ ...source, key: event.target.value.replace(/[^a-zA-Z0-9_]/g, '_') })
          }
          placeholder="drivers"
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
        />
      </Field>

      <Field label="Source type">
        <div className="source-form__kinds">
          {KIND_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`source-form__kind ${source.kind === option.value ? 'is-active' : ''}`}
              onClick={() => onChange({ ...source, kind: option.value })}
            >
              {option.label}
            </button>
          ))}
        </div>
      </Field>

      {source.kind === 'file' ? (
        <FilePicker
          fileName={fileName}
          onPick={() => fileInputRef.current?.click()}
          onFile={onFile}
          inputRef={fileInputRef}
        />
      ) : null}

      {source.kind === 'rest' ||
      source.kind === 'html' ||
      source.kind === 'csv' ||
      source.kind === 'text' ? (
        <Field label="URL">
          <TextInput
            value={http.url}
            placeholder="https://example.com/data.json"
            onChange={(event) => patchHttp({ url: event.target.value })}
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
          />
        </Field>
      ) : null}

      {source.kind === 'rest' || source.kind === 'html' ? (
        <>
          <Field label="Method">
            <Select
              value={http.method}
              options={METHOD_OPTIONS}
              onChange={(event) => patchHttp({ method: event.target.value as HttpMethod })}
            />
          </Field>

          <FieldGroup title="Headers">
            <HeaderEditor source={source} onChange={onChange} />
          </FieldGroup>
        </>
      ) : null}

      {source.kind === 'rest' && http.method !== 'GET' ? (
        <Field label="Request body" hint="Sent verbatim with the request.">
          <textarea
            className="input input--area"
            value={http.body ?? ''}
            placeholder='{"key": "value"}'
            onChange={(event) => patchHttp({ body: event.target.value })}
            spellCheck={false}
          />
        </Field>
      ) : null}

      {source.kind === 'html' ? (
        <FieldGroup title="Selectors">
          <SelectorEditor source={source} onChange={onChange} />
        </FieldGroup>
      ) : null}

      {source.kind === 'csv' ? (
        <FieldGroup title="CSV options">
          <Field label="Delimiter">
            <Select
              value={source.csv?.delimiter ?? ','}
              options={DELIMITER_OPTIONS}
              onChange={(event) =>
                onChange({
                  ...source,
                  csv: {
                    delimiter: event.target.value as CsvDelimiter,
                    hasHeader: source.csv?.hasHeader ?? true,
                    skipRows: source.csv?.skipRows ?? 0,
                  },
                })
              }
            />
          </Field>
          <Field inline label="First row is a header">
            <Toggle
              label="First row is a header"
              checked={source.csv?.hasHeader ?? true}
              onChange={(next) =>
                onChange({
                  ...source,
                  csv: {
                    delimiter: source.csv?.delimiter ?? ',',
                    hasHeader: next,
                    skipRows: source.csv?.skipRows ?? 0,
                  },
                })
              }
            />
          </Field>
          <Field label="Skip leading rows">
            <TextInput
              type="number"
              min={0}
              max={100}
              value={source.csv?.skipRows ?? 0}
              onChange={(event) =>
                onChange({
                  ...source,
                  csv: {
                    delimiter: source.csv?.delimiter ?? ',',
                    hasHeader: source.csv?.hasHeader ?? true,
                    skipRows: Math.max(0, Number.parseInt(event.target.value, 10) || 0),
                  },
                })
              }
            />
          </Field>
        </FieldGroup>
      ) : null}

      {source.kind === 'text' ? (
        <FieldGroup title="Patterns">
          <PatternEditor source={source} onChange={onChange} />
        </FieldGroup>
      ) : null}

      {source.kind === 'file' ? (
        <Field label="Read from a URL instead" hint="Optional — leave empty to use the file above.">
          <TextInput
            value={http.url}
            placeholder="https://example.com/data.json"
            onChange={(event) => patchHttp({ url: event.target.value })}
            spellCheck={false}
            autoCapitalize="none"
          />
        </Field>
      ) : null}

      <FieldGroup title="Transforms">
        <TransformEditor
          rules={source.transforms}
          fields={fields}
          onChange={(transforms) => onChange({ ...source, transforms })}
        />
      </FieldGroup>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Headers                                                             */
/* ------------------------------------------------------------------ */

function HeaderEditor({
  source,
  onChange,
}: {
  source: SourceConfig
  onChange: (source: SourceConfig) => void
}) {
  const headers = source.http?.headers ?? []

  const setHeaders = (next: typeof headers) => {
    onChange({
      ...source,
      http: { url: source.http?.url ?? '', method: source.http?.method ?? 'GET', headers: next },
    })
  }

  return (
    <div className="source-form__rows">
      {headers.map((header, index) => (
        <div className="source-form__row" key={header.id}>
          <Toggle
            label={`Enable header ${header.name || index + 1}`}
            checked={header.enabled}
            onChange={(next) =>
              setHeaders(
                headers.map((item) => (item.id === header.id ? { ...item, enabled: next } : item)),
              )
            }
          />
          <TextInput
            placeholder="Header"
            value={header.name}
            onChange={(event) =>
              setHeaders(
                headers.map((item) =>
                  item.id === header.id ? { ...item, name: event.target.value } : item,
                ),
              )
            }
          />
          <TextInput
            placeholder="Value"
            value={header.value}
            onChange={(event) =>
              setHeaders(
                headers.map((item) =>
                  item.id === header.id ? { ...item, value: event.target.value } : item,
                ),
              )
            }
          />
          <button
            type="button"
            className="source-form__remove"
            aria-label={`Remove header ${header.name || index + 1}`}
            onClick={() => setHeaders(headers.filter((item) => item.id !== header.id))}
          >
            <IconTrash size={15} />
          </button>
        </div>
      ))}
      <Button
        variant="tinted"
        size="sm"
        icon={<IconPlus size={14} />}
        onClick={() =>
          setHeaders([...headers, { id: createId('hdr'), name: '', value: '', enabled: true }])
        }
      >
        Add header
      </Button>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Selectors                                                           */
/* ------------------------------------------------------------------ */

function SelectorEditor({
  source,
  onChange,
}: {
  source: SourceConfig
  onChange: (source: SourceConfig) => void
}) {
  const selectors = source.selectors ?? []

  const setSelectors = (next: SelectorRule[]) => onChange({ ...source, selectors: next })

  return (
    <div className="source-form__rows">
      {selectors.map((rule, index) => (
        <div className="source-form__row source-form__row--stack" key={rule.id}>
          <div className="source-form__row-line">
            <TextInput
              placeholder="Field name"
              value={rule.field}
              onChange={(event) =>
                setSelectors(
                  selectors.map((item) =>
                    item.id === rule.id ? { ...item, field: event.target.value } : item,
                  ),
                )
              }
            />
            <button
              type="button"
              className="source-form__remove"
              aria-label={`Remove selector ${rule.field || index + 1}`}
              onClick={() => setSelectors(selectors.filter((item) => item.id !== rule.id))}
            >
              <IconTrash size={15} />
            </button>
          </div>
          <TextInput
            placeholder="CSS selector, e.g. .price"
            value={rule.selector}
            onChange={(event) =>
              setSelectors(
                selectors.map((item) =>
                  item.id === rule.id ? { ...item, selector: event.target.value } : item,
                ),
              )
            }
            spellCheck={false}
          />
          <div className="source-form__row-line">
            <TextInput
              placeholder="Attribute (optional)"
              value={rule.attribute ?? ''}
              onChange={(event) =>
                setSelectors(
                  selectors.map((item) =>
                    item.id === rule.id ? { ...item, attribute: event.target.value } : item,
                  ),
                )
              }
              spellCheck={false}
            />
            <label className="source-form__inline-check">
              <input
                type="checkbox"
                checked={rule.multiple}
                onChange={(event) =>
                  setSelectors(
                    selectors.map((item) =>
                      item.id === rule.id ? { ...item, multiple: event.target.checked } : item,
                    ),
                  )
                }
              />
              All matches
            </label>
          </div>
        </div>
      ))}
      <Button
        variant="tinted"
        size="sm"
        icon={<IconPlus size={14} />}
        onClick={() =>
          setSelectors([
            ...selectors,
            {
              id: createId('sel'),
              field: `field_${selectors.length + 1}`,
              selector: '',
              multiple: false,
            },
          ])
        }
      >
        Add selector
      </Button>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Text patterns                                                       */
/* ------------------------------------------------------------------ */

function PatternEditor({
  source,
  onChange,
}: {
  source: SourceConfig
  onChange: (source: SourceConfig) => void
}) {
  const patterns = source.patterns ?? []

  const setPatterns = (next: TextPattern[]) => onChange({ ...source, patterns: next })

  return (
    <div className="source-form__rows">
      {patterns.map((pattern, index) => (
        <div className="source-form__row source-form__row--stack" key={pattern.id}>
          <div className="source-form__row-line">
            <TextInput
              placeholder="Field name"
              value={pattern.field}
              onChange={(event) =>
                setPatterns(
                  patterns.map((item) =>
                    item.id === pattern.id ? { ...item, field: event.target.value } : item,
                  ),
                )
              }
            />
            <TextInput
              type="number"
              min={0}
              className="source-form__group"
              placeholder="Group"
              value={pattern.group}
              onChange={(event) =>
                setPatterns(
                  patterns.map((item) =>
                    item.id === pattern.id
                      ? {
                          ...item,
                          group: Math.max(0, Number.parseInt(event.target.value, 10) || 0),
                        }
                      : item,
                  ),
                )
              }
            />
            <button
              type="button"
              className="source-form__remove"
              aria-label={`Remove pattern ${pattern.field || index + 1}`}
              onClick={() => setPatterns(patterns.filter((item) => item.id !== pattern.id))}
            >
              <IconTrash size={15} />
            </button>
          </div>
          <TextInput
            placeholder="Regular expression, e.g. Temp:\s*(\d+)"
            value={pattern.pattern}
            onChange={(event) =>
              setPatterns(
                patterns.map((item) =>
                  item.id === pattern.id ? { ...item, pattern: event.target.value } : item,
                ),
              )
            }
            spellCheck={false}
          />
        </div>
      ))}
      <Button
        variant="tinted"
        size="sm"
        icon={<IconPlus size={14} />}
        onClick={() =>
          setPatterns([
            ...patterns,
            { id: createId('pat'), field: `field_${patterns.length + 1}`, pattern: '', group: 1 },
          ])
        }
      >
        Add pattern
      </Button>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* File picker                                                         */
/* ------------------------------------------------------------------ */

function FilePicker({
  fileName,
  onPick,
  onFile,
  inputRef,
}: {
  fileName?: string
  onPick: () => void
  onFile: (file: File) => void
  inputRef: React.RefObject<HTMLInputElement | null>
}) {
  const [dragging, setDragging] = useState(false)

  return (
    <div
      className={`source-form__dropzone ${dragging ? 'is-dragging' : ''}`}
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        const file = event.dataTransfer.files[0]
        if (file) onFile(file)
      }}
      onClick={onPick}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onPick()
      }}
    >
      <input
        ref={inputRef}
        type="file"
        className="visually-hidden"
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFile(file)
        }}
      />
      <p className="source-form__dropzone-title">
        {fileName ? fileName : 'Drop a file or tap to choose'}
      </p>
      <p className="source-form__dropzone-hint">
        {fileName ? 'Tap to choose a different file' : 'JSON, CSV, HTML or plain text'}
      </p>
    </div>
  )
}
