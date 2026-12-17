// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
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

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

function previewBundle(ok: boolean, error?: string) {
  const result = ok
    ? {
        raw: { greeting: 'hello' },
        records: [{ greeting: 'hello' }],
        transformed: { greeting: 'hello' },
        fields: [
          {
            path: 'greeting',
            label: 'greeting',
            kind: 'string' as const,
            type: 'string',
            sample: 'hello',
          },
        ],
        recordCount: 1,
        meta: {
          url: 'https://example.com/data.json',
          status: 200,
          contentType: 'application/json',
          fetchedAt: new Date().toISOString(),
          warnings: [],
          durationMs: 7,
          fromCache: false,
        },
      }
    : undefined

  return {
    sources: [
      {
        key: 'source',
        name: 'New source',
        ok,
        ...(error ? { error } : {}),
        ...(result ? { result } : {}),
      },
    ],
    transformed: ok ? { source: { greeting: 'hello' } } : {},
    fields: ok
      ? [
          {
            path: 'source',
            label: 'New source',
            kind: 'object',
            type: 'object',
            sample: 'Object(1)',
          },
        ]
      : [],
    recordCount: ok ? 1 : 0,
    meta: {
      fetchedAt: new Date().toISOString(),
      warnings: ok ? [] : [`New source: ${error}`],
      durationMs: 7,
    },
  }
}

describe('the debug panel', () => {
  beforeEach(() => {
    setWidth(1440)
    const storage = new Map<string, string>()
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
        clear: () => storage.clear(),
        key: (index: number) => Array.from(storage.keys())[index] ?? null,
        get length() {
          return storage.size
        },
      },
    })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('can be shown and hidden, from the top bar and the keyboard', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ user: null })),
    )
    renderEditor()

    expect(screen.queryByRole('region', { name: 'Debug panel' })).toBeNull()

    fireEvent.click(screen.getByLabelText('Show debug panel'))
    expect(screen.getByRole('region', { name: 'Debug panel' })).toBeTruthy()

    fireEvent.click(screen.getByLabelText('Close debug panel'))
    expect(screen.queryByRole('region', { name: 'Debug panel' })).toBeNull()

    fireEvent.keyDown(window, { key: '`', ctrlKey: true })
    expect(screen.getByRole('region', { name: 'Debug panel' })).toBeTruthy()
  })

  it('shows the HTTP request and response in the Network tab', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : String(input)
        calls.push({ url, ...(init ? { init } : {}) })
        if (url === '/api/source/preview') return jsonResponse(previewBundle(true))
        return jsonResponse({ user: null })
      }),
    )

    renderEditor()

    const urlInput = screen.getByPlaceholderText('https://example.com/data.json')
    fireEvent.change(urlInput, { target: { value: 'https://example.com/data.json' } })
    fireEvent.click(screen.getByRole('button', { name: 'Run source' }))

    await waitFor(() => {
      expect(calls.some((call) => call.url === '/api/source/preview')).toBe(true)
    })
    const previewCall = calls.find((call) => call.url === '/api/source/preview')
    const body = JSON.parse(String(previewCall?.init?.body)) as {
      sources: Array<{ http?: { url: string } }>
    }
    expect(body.sources[0]?.http?.url).toBe('https://example.com/data.json')
    // The browser must not fetch the remote URL directly — that would hit CORS.
    expect(calls.some((call) => call.url.includes('example.com'))).toBe(false)

    fireEvent.click(screen.getByLabelText('Show debug panel'))
    fireEvent.click(screen.getByRole('tab', { name: /Network/ }))
    expect(screen.getAllByText('https://example.com/data.json').length).toBeGreaterThan(0)
    expect(screen.getAllByText('200').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/hello/).length).toBeGreaterThan(0)
  })

  it('opens on failure and lists the problem', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : String(input)
        if (url === '/api/source/preview') {
          return jsonResponse(previewBundle(false, 'The source responded with 503'))
        }
        return jsonResponse({ user: null })
      }),
    )

    renderEditor()

    fireEvent.change(screen.getByPlaceholderText('https://example.com/data.json'), {
      target: { value: 'https://example.com/data.json' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Run source' }))

    await waitFor(() => {
      expect(screen.getByRole('region', { name: 'Debug panel' })).toBeTruthy()
    })
    expect(screen.getAllByText(/The source responded with 503/).length).toBeGreaterThan(0)
  })
})
