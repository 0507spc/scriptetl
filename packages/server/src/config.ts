import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(here, '../../..')

function int(name: string, fallback: number): number {
  const raw = process.env[name]
  if (!raw) return fallback
  const parsed = Number.parseInt(raw, 10)
  return Number.isFinite(parsed) ? parsed : fallback
}

export const config = {
  port: int('PORT', 4000),
  host: process.env.HOST ?? '0.0.0.0',
  /** Where the SQLite file lives. `:memory:` is used by the test suite. */
  databaseUrl: process.env.DATABASE_URL ?? resolve(repoRoot, 'data/scriptetl.db'),
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '30d',
  /**
   * Origins allowed by CORS. Comma separated, e.g.
   * `WEB_ORIGIN=https://widgets.example.com,https://app.example.com`.
   */
  webOrigins: (process.env.WEB_ORIGIN ?? 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  /**
   * Allow any origin. On by default outside production so the app can be
   * opened from a phone or tablet on the same network.
   */
  allowAnyOrigin:
    (process.env.ALLOW_ANY_ORIGIN ?? (process.env.NODE_ENV === 'production' ? 'false' : 'true')) ===
    'true',
  /** Directory holding the built SPA, served in production. */
  staticDir: process.env.STATIC_DIR ?? resolve(repoRoot, 'packages/web/dist'),
  /** Default TTL for the fetch cache, in seconds. */
  defaultCacheTtl: int('DEFAULT_CACHE_TTL', 300),
  /** Hard ceiling on a proxied response body, in bytes. */
  maxFetchBytes: int('MAX_FETCH_BYTES', 5 * 1024 * 1024),
  isProduction: process.env.NODE_ENV === 'production',
}
