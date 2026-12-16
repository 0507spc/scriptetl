/**
 * A shared widget.
 *
 * Opens a published project read-only, so anyone with the link can see the
 * layout and the generated script without needing an account.
 */

import {
  buildValues,
  type ElementNode,
  type SourceConfig,
  type WidgetSettings,
} from '@scriptetl/shared'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { IconGrid, IconSparkle } from '../../components/icons'
import { Button, EmptyState, Spinner } from '../../components/ui'
import { WidgetFrame } from '../editor/WidgetFrame'
import { renderNode } from '../canvas/element-renderer'
import './SharedPage.css'

interface SharedProject {
  id: string
  name: string
  sources: SourceConfig[]
  elements: ElementNode[]
  settings: WidgetSettings
}

export function SharedPage() {
  const { token } = useParams<{ token: string }>()
  const [project, setProject] = useState<SharedProject | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function load() {
      try {
        const response = await fetch(`/api/projects/shared/${token}`)
        if (!response.ok) throw new Error('This share link is no longer valid')
        const body = (await response.json()) as { project: SharedProject }
        if (cancelled) return
        setProject(body.project)
      } catch (caught) {
        if (cancelled) return
        setError(caught instanceof Error ? caught.message : 'Could not open this widget')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [token])

  const [code, setCode] = useState('')

  useEffect(() => {
    if (!project) return
    let cancelled = false

    void import('@scriptetl/etl/codegen').then(({ generateScript }) => {
      if (cancelled) return
      setCode(
        generateScript({
          projectName: project.name,
          sources: project.sources,
          elements: project.elements,
          settings: project.settings,
        }),
      )
    })

    return () => {
      cancelled = true
    }
  }, [project])

  if (loading) {
    return (
      <div className="shared__loading">
        <Spinner size={26} />
      </div>
    )
  }

  if (error || !project) {
    return (
      <div className="shared__loading">
        <EmptyState
          icon={<IconSparkle size={28} />}
          title="Nothing to see here"
          message={error ?? 'This widget could not be found.'}
          action={
            <Link to="/">
              <Button variant="filled" size="md">
                Go to Scriptable ETL
              </Button>
            </Link>
          }
        />
      </div>
    )
  }

  const values = buildValues(undefined)

  return (
    <div className="shared">
      <header className="shared__header">
        <div className="shared__brand">
          <span className="shared__mark" aria-hidden>
            <IconGrid size={16} />
          </span>
          <span>Scriptable ETL</span>
        </div>
        <Link to="/">
          <Button variant="gray" size="sm">
            Open the editor
          </Button>
        </Link>
      </header>

      <main className="shared__main">
        <h1 className="shared__title">{project.name}</h1>

        <div className="shared__grid">
          <section className="shared__preview">
            <WidgetFrame size={project.settings.size} theme="light">
              <div className="shared__canvas">
                {project.elements.map((element) => (
                  <div key={element.id}>{renderNode(element, values, [])}</div>
                ))}
              </div>
            </WidgetFrame>
          </section>

          <section className="shared__code">
            <h2 className="shared__section-title">Generated script</h2>
            <pre className="shared__pre">
              <code>{code}</code>
            </pre>
          </section>
        </div>
      </main>
    </div>
  )
}
