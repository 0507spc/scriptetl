import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { buildApp } from '../src/app.js'
import { closeDb } from '../src/db/index.js'

let app: Awaited<ReturnType<typeof buildApp>>

beforeAll(async () => {
  app = await buildApp({ logger: false, serveStatic: false })
  await app.ready()
})

afterAll(async () => {
  await app?.close()
  closeDb()
})

async function register(email: string) {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/register',
    payload: { email, password: 'correct horse battery' },
  })
  return response
}

describe('accounts', () => {
  it('registers a new account and returns a token', async () => {
    const response = await register('ada@example.com')
    expect(response.statusCode).toBe(201)
    const body = response.json()
    expect(body.token).toBeTruthy()
    expect(body.user.email).toBe('ada@example.com')
  })

  it('rejects a duplicate email', async () => {
    await register('dup@example.com')
    const response = await register('dup@example.com')
    expect(response.statusCode).toBe(409)
    expect(response.json().error).toBe('email_taken')
  })

  it('rejects a weak password', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'weak@example.com', password: 'short' },
    })
    expect(response.statusCode).toBe(400)
  })

  it('rejects an invalid email', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: { email: 'not-an-email', password: 'correct horse battery' },
    })
    expect(response.statusCode).toBe(400)
  })

  it('signs in with the right password', async () => {
    await register('login@example.com')
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'login@example.com', password: 'correct horse battery' },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json().token).toBeTruthy()
  })

  it('refuses the wrong password', async () => {
    await register('wrong@example.com')
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'wrong@example.com', password: 'not the password' },
    })
    expect(response.statusCode).toBe(401)
    expect(response.json().error).toBe('invalid_credentials')
  })

  it('gives the same answer for an unknown account', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'nobody@example.com', password: 'correct horse battery' },
    })
    expect(response.statusCode).toBe(401)
    expect(response.json().error).toBe('invalid_credentials')
  })

  it('reads the session from the token', async () => {
    const registered = await register('me@example.com')
    const token = registered.json().token
    const response = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${token}` },
    })
    expect(response.statusCode).toBe(200)
    expect(response.json().user.email).toBe('me@example.com')
  })

  it('rejects requests without a token', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/auth/me' })
    expect(response.statusCode).toBe(401)
  })
})
