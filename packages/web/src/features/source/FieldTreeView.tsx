/**
 * The field tree.
 *
 * Shows every field the source exposes. Leaf fields can be dragged onto the
 * canvas, or inserted with the add button — the button matters on touch
 * devices where dragging is awkward.
 */

import type { FieldNode } from '@scriptetl/shared'
import { useMemo, useState } from 'react'

import { filterFields } from './field-tree-utils'

import {
  IconCheck,
  IconChevronRight,
  IconCopy,
  IconGrip,
  IconImage,
  IconPlus,
  IconSearch,
} from '../../components/icons'
import { EmptyState, TextInput } from '../../components/ui'
import { useDnd } from '../canvas/dnd/dnd-context'
import { useCopyPath } from './useCopyPath'
import './FieldTreeView.css'

export const FIELD_DRAG_TYPE = 'application/x-scriptetl-field'

export interface FieldTreeViewProps {
  fields: FieldNode[]
  onInsert?: (field: FieldNode) => void
  /** Paths that are already used on the canvas. */
  usedPaths?: Set<string>
  emptyMessage?: string
}

export function FieldTreeView({
  fields,
  onInsert,
  usedPaths,
  emptyMessage = 'Run the source to see the fields it provides.',
}: FieldTreeViewProps) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => filterFields(fields, query), [fields, query])

  if (fields.length === 0) {
    return (
      <EmptyState icon={<IconSearch size={26} />} title="No fields yet" message={emptyMessage} />
    )
  }

  return (
    <div className="field-tree">
      <div className="field-tree__search">
        <TextInput
          placeholder="Search fields"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          spellCheck={false}
          autoCapitalize="none"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="field-tree__none">No field matches “{query}”.</p>
      ) : (
        <ul className="field-tree__list">
          {filtered.map((field) => (
            <FieldRow
              key={field.path}
              field={field}
              depth={0}
              onInsert={onInsert}
              usedPaths={usedPaths}
              query={query}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

function FieldRow({
  field,
  depth,
  onInsert,
  usedPaths,
  query,
}: {
  field: FieldNode
  depth: number
  onInsert?: (field: FieldNode) => void
  usedPaths?: Set<string>
  query: string
}) {
  const { startDrag } = useDnd()
  const { copied, copyPath } = useCopyPath()
  const hasChildren = Boolean(field.children && field.children.length > 0)
  const [expanded, setExpanded] = useState(depth < 1 || query.length > 0)
  const isLeaf = field.kind !== 'object' && field.kind !== 'array'
  const used = usedPaths?.has(field.path) ?? false

  return (
    <li className="field-tree__item">
      <div
        className={`field-tree__row ${isLeaf ? 'is-leaf' : 'is-branch'}`}
        style={{ paddingLeft: 8 + depth * 14 }}
      >
        {hasChildren ? (
          <button
            type="button"
            className="field-tree__toggle"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            aria-label={expanded ? `Collapse ${field.label}` : `Expand ${field.label}`}
          >
            <IconChevronRight
              size={12}
              className={expanded ? 'field-tree__chevron is-open' : 'field-tree__chevron'}
            />
          </button>
        ) : (
          <span className="field-tree__toggle field-tree__toggle--empty" aria-hidden />
        )}

        <span className="field-tree__label" title={field.path}>
          {field.label}
        </span>

        {field.imageLike ? (
          <span className="field-tree__image" title="Holds an image URL">
            <IconImage size={12} />
          </span>
        ) : null}

        <span className={`field-tree__kind field-tree__kind--${field.kind}`}>{field.kind}</span>

        {used ? <span className="field-tree__used" aria-label="Used on the canvas" /> : null}

        {isLeaf ? (
          <>
            <button
              type="button"
              className="field-tree__copy"
              aria-label={`Copy the path of ${field.label}`}
              title={`Copy ${field.path}`}
              onClick={(event) => {
                event.stopPropagation()
                void copyPath(field.path)
              }}
            >
              {copied === field.path ? <IconCheck size={12} /> : <IconCopy size={12} />}
            </button>

            <button
              type="button"
              className="field-tree__grip"
              aria-label={`Drag ${field.label} onto the canvas`}
              title="Drag onto the canvas"
              onPointerDown={(event) => {
                event.stopPropagation()
                startDrag(
                  {
                    kind: 'field',
                    path: field.path,
                    label: field.label,
                    imageLike: field.imageLike,
                  },
                  event,
                )
              }}
            >
              <IconGrip size={13} />
            </button>
          </>
        ) : null}

        {isLeaf && onInsert ? (
          <button
            type="button"
            className="field-tree__add"
            onClick={() => onInsert(field)}
            aria-label={`Add ${field.label} to the canvas`}
            title={`Add ${field.label}`}
          >
            <IconPlus size={13} />
          </button>
        ) : null}
      </div>

      {hasChildren && expanded ? (
        <ul className="field-tree__list">
          {(field.children ?? []).map((child) => (
            <FieldRow
              key={child.path}
              field={child}
              depth={depth + 1}
              onInsert={onInsert}
              usedPaths={usedPaths}
              query={query}
            />
          ))}
        </ul>
      ) : null}
    </li>
  )
}
