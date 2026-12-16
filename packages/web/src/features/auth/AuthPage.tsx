/**
 * Sign in / create account.
 *
 * A single screen with a segmented control, so signing up is one tap away.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { IconSparkle } from '../../components/icons'
import { Button, Field, Segmented, TextInput } from '../../components/ui'
import { useAuth } from '../../lib/auth-context'
import './AuthPage.css'

type Mode = 'signin' | 'signup'

export function AuthPage() {
  const { signIn, signUp } = useAuth()
  const navigate = useNavigate()

  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setBusy(true)
    try {
      if (mode === 'signin') await signIn(email, password)
      else await signUp(email, password)
      navigate('/', { replace: true })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="auth__card">
        <div className="auth__brand">
          <span className="auth__mark" aria-hidden>
            <IconSparkle size={20} />
          </span>
          <h1 className="auth__title">Scriptable ETL</h1>
          <p className="auth__subtitle">
            Build Scriptable widgets from live data — visually, on any device.
          </p>
        </div>

        <Segmented
          value={mode}
          onChange={(next) => {
            setMode(next)
            setError(null)
          }}
          options={[
            { value: 'signin', label: 'Sign in' },
            { value: 'signup', label: 'Create account' },
          ]}
        />

        <form className="auth__form" onSubmit={submit}>
          <Field label="Email">
            <TextInput
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
            />
          </Field>

          <Field label="Password" hint={mode === 'signup' ? 'At least 8 characters.' : undefined}>
            <TextInput
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              required
            />
          </Field>

          {error ? (
            <p className="auth__error" role="alert">
              {error}
            </p>
          ) : null}

          <Button type="submit" variant="filled" size="lg" fullWidth loading={busy}>
            {mode === 'signin' ? 'Sign in' : 'Create account'}
          </Button>
        </form>
      </div>
    </div>
  )
}
