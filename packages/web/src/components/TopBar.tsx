import { Link } from 'react-router-dom'

import { useTheme } from '../lib/theme-context'
import { IconChevronRight, IconMoon, IconSun } from './icons'
import { Button, Segmented } from './ui'
import './TopBar.css'

function SaveIndicator({ status }: { status: 'idle' | 'saving' | 'saved' | 'error' }) {
  if (status === 'idle') return null
  const label = status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved' : 'Save failed'
  return (
    <span className={`topbar__save topbar__save--${status}`} role="status">
      {label}
    </span>
  )
}

export interface TopBarProps {
  projectName: string
  onProjectNameChange: (name: string) => void
  widgetSize: 'small' | 'medium' | 'large'
  onWidgetSizeChange: (size: 'small' | 'medium' | 'large') => void
  onExport: () => void
  /** Rendered before the export button, e.g. the share control. */
  extra?: React.ReactNode
  saveStatus?: 'idle' | 'saving' | 'saved' | 'error'
}

export function TopBar({
  projectName,
  onProjectNameChange,
  widgetSize,
  onWidgetSizeChange,
  onExport,
  extra,
  saveStatus = 'idle',
}: TopBarProps) {
  const { theme, toggleTheme } = useTheme()

  return (
    <header className="topbar">
      <div className="topbar__left">
        <Link to="/" className="topbar__brand" aria-label="All projects">
          <span className="topbar__mark" aria-hidden>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none">
              <path
                d="M5 5.5h6.2a3 3 0 0 1 3 3V19a2.5 2.5 0 0 0-2.5-2.5H5V5.5Z"
                fill="currentColor"
                opacity=".55"
              />
              <path
                d="M19 5.5h-3.3a3 3 0 0 0-3 3V19a2.5 2.5 0 0 1 2.5-2.5H19V5.5Z"
                fill="currentColor"
              />
            </svg>
          </span>
          <span className="topbar__brand-text">Scriptable ETL</span>
        </Link>
        <span className="topbar__divider" aria-hidden>
          <IconChevronRight size={14} />
        </span>
        <input
          className="topbar__project"
          value={projectName}
          onChange={(event) => onProjectNameChange(event.target.value)}
          aria-label="Widget name"
          spellCheck={false}
        />
      </div>

      <div className="topbar__right">
        <Segmented
          size="sm"
          value={widgetSize}
          onChange={onWidgetSizeChange}
          options={[
            { value: 'small', label: 'Small' },
            { value: 'medium', label: 'Medium' },
            { value: 'large', label: 'Large' },
          ]}
        />
        <Button
          variant="plain"
          size="sm"
          onClick={toggleTheme}
          icon={theme === 'dark' ? <IconSun size={16} /> : <IconMoon size={16} />}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
        />
        {extra}
        <SaveIndicator status={saveStatus} />
        <Button variant="filled" size="sm" onClick={onExport}>
          Export
        </Button>
      </div>
    </header>
  )
}
