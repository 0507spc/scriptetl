/**
 * The project list.
 *
 * Every widget the account owns lives here. Projects can be imported from a
 * JSON file and exported again for backup.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import {
  IconCopy,
  IconDownload,
  IconFolder,
  IconGrid,
  IconMoon,
  IconPlus,
  IconSun,
  IconTrash,
  IconUpload,
} from '../../components/icons'
import { Badge, Button, EmptyState, Spinner } from '../../components/ui'
import { useAuth } from '../../lib/auth-context'
import {
  createProject,
  deleteProject,
  listProjects,
  relativeTime,
  type ProjectSummary,
} from '../../lib/projects'
import { useTheme } from '../../lib/theme-context'
import { AuthPage } from '../auth/AuthPage'
import './HomePage.css'

export function HomePage() {
  const { status, user, signOut } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  const [projects, setProjects] = useState<ProjectSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const refresh = useCallback(async () => {
    try {
      setProjects(await listProjects())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load your projects')
    }
  }, [])

  useEffect(() => {
    if (status === 'authenticated') void refresh()
  }, [status, refresh])

  if (status === 'loading') {
    return (
      <div className="home__loading">
        <Spinner size={26} />
      </div>
    )
  }

  if (status === 'anonymous') {
    return <AuthPage />
  }

  const createNew = async () => {
    setBusy(true)
    setError(null)
    try {
      const project = await createProject({
        name: 'Untitled widget',
        sources: [],
        elements: [],
        settings: { size: 'medium', theme: 'auto', margin: 16, previewWithSampleData: true },
      })
      navigate(`/editor/${project.id}`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create a project')
      setBusy(false)
    }
  }

  const duplicate = async (project: ProjectSummary) => {
    const copy = await createProject({
      name: `${project.name} copy`,
      sources: project.sources,
      elements: project.elements,
      settings: project.settings,
    })
    await refresh()
    navigate(`/editor/${copy.id}`)
  }

  const remove = async (project: ProjectSummary) => {
    if (!window.confirm(`Delete “${project.name}”? This cannot be undone.`)) return
    await deleteProject(project.id)
    await refresh()
  }

  const exportProject = (project: ProjectSummary) => {
    const blob = new Blob(
      [JSON.stringify({ format: 'scriptetl.project', version: 1, project }, null, 2)],
      { type: 'application/json' },
    )
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${project.name.replace(/[^a-zA-Z0-9-_ ]/g, '').trim() || 'project'}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const importProject = async (file: File) => {
    setError(null)
    try {
      const parsed = JSON.parse(await file.text()) as {
        project?: {
          name?: string
          sources?: unknown
          elements?: unknown
          settings?: unknown
        }
      }
      const incoming = parsed.project
      if (!incoming || !Array.isArray(incoming.elements)) {
        throw new Error('That file is not a Scriptable ETL project')
      }
      const created = await createProject({
        name: incoming.name ?? 'Imported widget',
        sources: (incoming.sources ?? []) as ProjectSummary['sources'],
        elements: incoming.elements as ProjectSummary['elements'],
        settings: (incoming.settings ?? {
          size: 'medium',
          theme: 'auto',
          margin: 16,
          previewWithSampleData: true,
        }) as ProjectSummary['settings'],
      })
      await refresh()
      navigate(`/editor/${created.id}`)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not import that file')
    }
  }

  return (
    <div className="home">
      <header className="home__header">
        <div className="home__brand">
          <span className="home__mark" aria-hidden>
            <IconGrid size={16} />
          </span>
          <span className="home__brand-text">Scriptable ETL</span>
        </div>

        <div className="home__account">
          <Button
            variant="plain"
            size="sm"
            onClick={toggleTheme}
            icon={theme === 'dark' ? <IconSun size={16} /> : <IconMoon size={16} />}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          />
          <span className="home__email">{user?.email}</span>
          <Button variant="gray" size="sm" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      </header>

      <main className="home__main">
        <div className="home__intro">
          <div>
            <h1 className="home__title">Your widgets</h1>
            <p className="home__subtitle">
              Each widget holds a source, a layout, and the generated Scriptable code.
            </p>
          </div>
          <div className="home__actions">
            <Button
              variant="gray"
              size="md"
              icon={<IconUpload size={15} />}
              onClick={() => fileInputRef.current?.click()}
            >
              Import
            </Button>
            <Button
              variant="filled"
              size="md"
              icon={<IconPlus size={15} />}
              loading={busy}
              onClick={() => void createNew()}
            >
              New widget
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="visually-hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void importProject(file)
                event.target.value = ''
              }}
            />
          </div>
        </div>

        {error ? (
          <p className="home__error" role="alert">
            {error}
          </p>
        ) : null}

        {projects === null ? (
          <div className="home__loading">
            <Spinner size={22} />
          </div>
        ) : projects.length === 0 ? (
          <EmptyState
            icon={<IconFolder size={30} />}
            title="No widgets yet"
            message="Create your first widget, or import a project file you saved earlier."
            action={
              <Button variant="filled" size="md" onClick={() => void createNew()}>
                New widget
              </Button>
            }
          />
        ) : (
          <ul className="home__grid">
            {projects.map((project) => (
              <li key={project.id} className="project-card">
                <Link to={`/editor/${project.id}`} className="project-card__link">
                  <span className="project-card__name">{project.name}</span>
                  <span className="project-card__meta">
                    {project.sources.length > 0
                      ? project.sources.map((source) => source.name).join(', ')
                      : 'No source'}{' '}
                    · {relativeTime(project.updatedAt)}
                  </span>
                  <span className="project-card__badges">
                    <Badge tone="neutral">{project.settings.size}</Badge>
                    {project.isPublic ? <Badge tone="success">Shared</Badge> : null}
                  </span>
                </Link>

                <div className="project-card__actions">
                  <button
                    type="button"
                    onClick={() => void duplicate(project)}
                    aria-label={`Duplicate ${project.name}`}
                    title="Duplicate"
                  >
                    <IconCopy size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => exportProject(project)}
                    aria-label={`Export ${project.name}`}
                    title="Export"
                  >
                    <IconDownload size={14} />
                  </button>
                  <button
                    type="button"
                    className="is-danger"
                    onClick={() => void remove(project)}
                    aria-label={`Delete ${project.name}`}
                    title="Delete"
                  >
                    <IconTrash size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}
