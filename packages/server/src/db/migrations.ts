import type { Db } from './index.js'

export interface Migration {
  id: string
  name: string
  up: (db: Db) => void
}

export const migrations: Migration[] = [
  {
    id: '0001_init',
    name: 'initial schema',
    up: (db) => {
      db.exec(`
        CREATE TABLE users (
          id            TEXT PRIMARY KEY,
          email         TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          created_at    TEXT NOT NULL
        );

        CREATE TABLE projects (
          id             TEXT PRIMARY KEY,
          owner_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          name           TEXT NOT NULL,
          source_json    TEXT,
          elements_json  TEXT NOT NULL DEFAULT '[]',
          settings_json  TEXT NOT NULL,
          is_public      INTEGER NOT NULL DEFAULT 0,
          share_token    TEXT UNIQUE,
          created_at     TEXT NOT NULL,
          updated_at     TEXT NOT NULL
        );

        CREATE INDEX idx_projects_owner ON projects(owner_id);
        CREATE INDEX idx_projects_share ON projects(share_token);

        CREATE TABLE fetch_cache (
          cache_key    TEXT PRIMARY KEY,
          status       INTEGER NOT NULL,
          content_type TEXT,
          body         TEXT NOT NULL,
          fetched_at   TEXT NOT NULL,
          expires_at   TEXT NOT NULL
        );

        CREATE INDEX idx_fetch_cache_expiry ON fetch_cache(expires_at);
      `)
    },
  },
  {
    id: '0003_project_sources',
    name: 'projects hold several sources',
    up: (db) => {
      db.exec(`
        ALTER TABLE projects ADD COLUMN sources_json TEXT;
        UPDATE projects
           SET sources_json = source_json
         WHERE source_json IS NOT NULL;
      `)
    },
  },
  {
    id: '0002_sources',
    name: 'standalone shared sources',
    up: (db) => {
      db.exec(`
        CREATE TABLE sources (
          id             TEXT PRIMARY KEY,
          owner_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          name           TEXT NOT NULL,
          source_json    TEXT NOT NULL,
          is_public      INTEGER NOT NULL DEFAULT 0,
          share_token    TEXT UNIQUE,
          created_at     TEXT NOT NULL,
          updated_at     TEXT NOT NULL
        );

        CREATE INDEX idx_sources_owner ON sources(owner_id);
        CREATE INDEX idx_sources_share ON sources(share_token);
      `)
    },
  },
]
