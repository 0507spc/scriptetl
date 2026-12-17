/**
 * Project API client.
 */

import type { ElementNode, SourceConfig, WidgetSettings } from '@scriptetl/shared'

import { apiRequest } from './api'

export interface ProjectSummary {
  id: string
  name: string
  sources: SourceConfig[]
  elements: ElementNode[]
  settings: WidgetSettings
  isPublic: boolean
  shareToken: string | null
  createdAt: string
  updatedAt: string
}

export interface ProjectInput {
  name: string
  sources: SourceConfig[]
  elements: ElementNode[]
  settings: WidgetSettings
}

export async function listProjects(): Promise<ProjectSummary[]> {
  const response = await apiRequest<{ projects: ProjectSummary[] }>('/api/projects')
  return response.projects
}

export async function createProject(input: ProjectInput): Promise<ProjectSummary> {
  const response = await apiRequest<{ project: ProjectSummary }>('/api/projects', {
    method: 'POST',
    body: input,
  })
  return response.project
}

export async function updateProject(
  id: string,
  input: Partial<ProjectInput>,
  options: { keepalive?: boolean } = {},
): Promise<ProjectSummary> {
  const response = await apiRequest<{ project: ProjectSummary }>(`/api/projects/${id}`, {
    method: 'PUT',
    body: input,
    ...(options.keepalive ? { keepalive: true } : {}),
  })
  return response.project
}

export async function deleteProject(id: string): Promise<void> {
  await apiRequest<void>(`/api/projects/${id}`, { method: 'DELETE' })
}

export async function setProjectShared(id: string, isPublic: boolean): Promise<ProjectSummary> {
  const response = await apiRequest<{ project: ProjectSummary }>(`/api/projects/${id}/share`, {
    method: 'POST',
    body: { public: isPublic },
  })
  return response.project
}

/** A human-friendly relative time, e.g. "3 minutes ago". */
export function relativeTime(iso: string): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ''

  const seconds = Math.round((Date.now() - then) / 1000)
  if (seconds < 60) return 'just now'

  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`

  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`

  const days = Math.round(hours / 24)
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`

  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}
