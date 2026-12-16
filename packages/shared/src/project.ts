/**
 * A project ties a source, a canvas, and the widget settings together.
 * It is the unit of persistence and sharing.
 */

import type { ElementNode } from './element.js'
import type { SourceConfig } from './source.js'

export type WidgetSize = 'small' | 'medium' | 'large'
export type WidgetTheme = 'light' | 'dark' | 'auto'

export interface WidgetSettings {
  size: WidgetSize
  theme: WidgetTheme
  /** Padding around the whole widget, in points. */
  margin: number
  /** Show a redacted placeholder instead of real values in the preview. */
  previewWithSampleData: boolean
}

export const DEFAULT_WIDGET_SETTINGS: WidgetSettings = {
  size: 'medium',
  theme: 'auto',
  margin: 16,
  previewWithSampleData: true,
}

export interface Project {
  id: string
  name: string
  ownerId: string
  sources: SourceConfig[]
  elements: ElementNode[]
  settings: WidgetSettings
  createdAt: string
  updatedAt: string
}

/** The shape written to disk by the JSON import/export feature. */
export interface ProjectFile {
  format: 'scriptetl.project'
  version: 1
  exportedAt: string
  project: {
    name: string
    sources: SourceConfig[]
    elements: ElementNode[]
    settings: WidgetSettings
  }
}

export function toProjectFile(project: Project): ProjectFile {
  return {
    format: 'scriptetl.project',
    version: 1,
    exportedAt: new Date().toISOString(),
    project: {
      name: project.name,
      sources: project.sources,
      elements: project.elements,
      settings: project.settings,
    },
  }
}

/** Column widths for the three Scriptable widget families. */
export const WIDGET_SIZES: Record<WidgetSize, { width: number; height: number; columns: number }> =
  {
    small: { width: 158, height: 158, columns: 4 },
    medium: { width: 338, height: 158, columns: 8 },
    large: { width: 338, height: 338, columns: 8 },
  }
