import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

import { apiRequest, getToken, onUnauthorized, setToken } from './api'
import { AuthContext } from './auth-context'
import type { AuthContextValue, AuthUser } from './auth-context'

interface AuthResponse {
  token: string
  user: AuthUser
}

/**
 * Session state.
 *
 * The token lives in localStorage so a reload keeps the user signed in; the
 * server remains the authority on whether it is still valid.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<AuthContextValue['status']>('loading')

  useEffect(() => {
    let cancelled = false

    async function restore() {
      if (!getToken()) {
        setStatus('anonymous')
        return
      }
      try {
        const response = await apiRequest<{ user: AuthUser }>('/api/auth/me')
        if (cancelled) return
        setUser(response.user)
        setStatus('authenticated')
      } catch {
        if (cancelled) return
        setToken(null)
        setUser(null)
        setStatus('anonymous')
      }
    }

    void restore()
    return () => {
      cancelled = true
    }
  }, [])

  const authenticate = useCallback(async (path: string, email: string, password: string) => {
    const response = await apiRequest<AuthResponse>(path, {
      method: 'POST',
      body: { email, password },
    })
    setToken(response.token)
    setUser(response.user)
    setStatus('authenticated')
  }, [])

  const signIn = useCallback(
    (email: string, password: string) => authenticate('/api/auth/login', email, password),
    [authenticate],
  )

  const signUp = useCallback(
    (email: string, password: string) => authenticate('/api/auth/register', email, password),
    [authenticate],
  )

  const signOut = useCallback(async () => {
    setToken(null)
    setUser(null)
    setStatus('anonymous')
  }, [])

  // A rejected session anywhere in the app ends the session here too.
  useEffect(() => {
    onUnauthorized(() => {
      setUser(null)
      setStatus('anonymous')
    })
    return () => onUnauthorized(null)
  }, [])

  const value = useMemo(
    () => ({ user, status, signIn, signUp, signOut }),
    [user, status, signIn, signUp, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
