/**
 * The editor layout on a narrow screen.
 *
 * The inspector used to be hidden by a media query, which left it
 * unreachable on a phone and a tablet. These tests render the editor at a
 * few widths and check that it is always reachable.
 */

// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MemoryRouter } from 'react-router-dom'

import { EditorPage } from '../src/features/editor/EditorPage'
import { AuthProvider } from '../src/lib/AuthProvider'
import { ThemeProvider } from '../src/lib/theme'

function setWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', { value: width, writable: true })
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('max-width')
        ? width <= Number(query.match(/max-width:\s*(\d+)/)?.[1] ?? 0)
        : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  )
}

function renderEditor() {
  return render(
    <ThemeProvider>
      <AuthProvider>
        <MemoryRouter>
          <EditorPage />
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>,
  )
}

describe('the editor layout', () => {
  beforeEach(() => {
    // The editor asks the API for the session and for projects.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ user: null }), { status: 200 })),
    )
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('shows the inspector as a sheet on a phone', () => {
    setWidth(390)
    renderEditor()

    const inspector = document.querySelector('.editor__side--right')
    expect(inspector).not.toBeNull()
    // It is a sheet, and it is closed to begin with.
    expect(inspector?.className).toContain('is-sheet')
    expect(inspector?.className).not.toContain('is-open')
  })

  it('shows the inspector as a column on a desktop', () => {
    setWidth(1440)
    renderEditor()

    const inspector = document.querySelector('.editor__side--right')
    expect(inspector?.className).not.toContain('is-sheet')
  })

  it('never hides the inspector outright', () => {
    for (const width of [320, 390, 768, 820, 1024, 1280, 1440]) {
      setWidth(width)
      const { unmount } = renderEditor()

      const inspector = document.querySelector('.editor__side--right')
      expect(inspector, `no inspector at ${width}px`).not.toBeNull()

      const style = window.getComputedStyle(inspector as Element)
      expect(style.display, `inspector hidden at ${width}px`).not.toBe('none')

      unmount()
      cleanup()
    }
  })

  it('offers a way to open the inspector on a narrow screen', () => {
    setWidth(390)
    renderEditor()

    expect(screen.getByLabelText('Show the inspector')).toBeTruthy()
  })
})
