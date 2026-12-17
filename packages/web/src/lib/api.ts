/**
 * Thin wrapper around `fetch` that handles JSON, auth headers, and errors.
 */

const TOKEN_KEY = 'scriptetl.token'

export function getToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null): void {
  if (token) window.localStorage.setItem(TOKEN_KEY, token)
  else window.localStorage.removeItem(TOKEN_KEY)
}

/**
 * Called when the server rejects the session.
 * The app registers a handler that signs the user out and explains why.
 */
let unauthorizedHandler: (() => void) | null = null

export function onUnauthorized(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
  /** Let the request outlive the page, used when flushing an edit on unload. */
  keepalive?: boolean
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { accept: 'application/json' }
  if (options.body !== undefined) headers['content-type'] = 'application/json'

  const token = getToken()
  if (token) headers.authorization = `Bearer ${token}`

  const response = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
    ...(options.keepalive ? { keepalive: true } : {}),
  })

  const text = await response.text()
  const payload = text ? (safeJson(text) as unknown) : null

  if (!response.ok) {
    const detail = (payload ?? {}) as { error?: string; message?: string }
    if (response.status === 401 && !path.startsWith('/api/auth/')) {
      setToken(null)
      unauthorizedHandler?.()
    }
    throw new ApiError(
      response.status,
      detail.error ?? 'request_failed',
      detail.message ?? `Request failed with status ${response.status}`,
    )
  }

  return payload as T
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return { message: text }
  }
}
