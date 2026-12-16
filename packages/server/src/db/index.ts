import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import Database from 'better-sqlite3'

import { config } from '../config.js'
import { migrations } from './migrations.js'

export type Db = Database.Database

let instance: Db | null = null

/**
 * Open (or reuse) the SQLite connection and bring the schema up to date.
 * Migrations are forward-only and recorded in a `migrations` table.
 */
export function getDb(): Db {
  if (instance) return instance

  const isMemory =
    config.databaseUrl === ':memory:' || config.databaseUrl.startsWith('file::memory:')
  if (!isMemory) {
    mkdirSync(dirname(config.databaseUrl), { recursive: true })
  }

  const db = new Database(config.databaseUrl)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  migrate(db)
  instance = db
  return db
}

export function closeDb(): void {
  instance?.close()
  instance = null
}

function migrate(db: Db): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS migrations (
      id TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    )
  `)

  const applied = new Set(
    db
      .prepare<[], { id: string }>('SELECT id FROM migrations')
      .all()
      .map((row) => row.id),
  )

  for (const migration of migrations) {
    if (applied.has(migration.id)) continue
    const run = db.transaction(() => {
      migration.up(db)
      db.prepare('INSERT INTO migrations (id, applied_at) VALUES (?, ?)').run(
        migration.id,
        new Date().toISOString(),
      )
    })
    run()
  }
}

/** Test helper: build an isolated in-memory database. */
export function createTestDb(): Db {
  const db = new Database(':memory:')
  db.pragma('foreign_keys = ON')
  migrate(db)
  return db
}
