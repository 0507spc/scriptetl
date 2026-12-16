/**
 * Bottom tab bar.
 *
 * On narrow screens the three panels cannot sit side by side, so the editor
 * switches between them with a tab bar like a native iOS app.
 */

import { IconCode, IconDatabase, IconLayers } from '../../components/icons'
import './MobileTabs.css'

export type MobileTab = 'source' | 'canvas' | 'design'

const TABS: Array<{ id: MobileTab; label: string; icon: React.ReactNode }> = [
  { id: 'source', label: 'Source', icon: <IconDatabase size={19} /> },
  { id: 'canvas', label: 'Canvas', icon: <IconLayers size={19} /> },
  { id: 'design', label: 'Design', icon: <IconCode size={19} /> },
]

export function MobileTabs({
  active,
  onChange,
}: {
  active: MobileTab
  onChange: (tab: MobileTab) => void
}) {
  return (
    <nav className="mobile-tabs" aria-label="Editor sections">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          className={`mobile-tabs__item ${active === tab.id ? 'is-active' : ''}`}
          onClick={() => onChange(tab.id)}
          aria-current={active === tab.id ? 'page' : undefined}
        >
          {tab.icon}
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  )
}
