/**
 * Authentication helpers.
 *
 * Passwords are hashed with argon2. Sessions are stateless JWTs signed with
 * the server secret.
 */

import { hash, verify } from '@node-rs/argon2'
import type { FastifyReply, FastifyRequest } from 'fastify'

export interface SessionUser {
  id: string
  email: string
}

/** Hash a password with argon2id. */
export async function hashPassword(password: string): Promise<string> {
  return hash(password, {
    memoryCost: 19456,
    timeCost: 2,
    outputLen: 32,
    parallelism: 1,
  })
}

/** Check a password against an argon2 hash. */
export async function verifyPassword(stored: string, password: string): Promise<boolean> {
  try {
    return await verify(stored, password)
  } catch {
    return false
  }
}

export interface TokenPayload {
  sub: string
  email: string
}

/**
 * Verify the request's bearer token and return the session user.
 *
 * Replies with 401 and returns `null` when the token is missing or invalid.
 */
export async function requireUser(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<SessionUser | null> {
  try {
    await request.jwtVerify()
  } catch {
    reply.code(401).send({ error: 'unauthorized', message: 'Sign in to continue' })
    return null
  }

  const payload = request.user as TokenPayload
  if (!payload?.sub) {
    reply.code(401).send({ error: 'unauthorized', message: 'Sign in to continue' })
    return null
  }

  return { id: payload.sub, email: payload.email }
}
