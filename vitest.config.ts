import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // The server tests run against an isolated in-memory database. Setting the
    // variable here (rather than in the test files) means it is in place
    // before the config module is imported.
    env: {
      DATABASE_URL: ':memory:',
      JWT_SECRET: 'test-secret',
    },
    include: ['packages/*/test/**/*.test.{ts,tsx}'],
    // Process stylesheets so jsdom can apply them. The layout tests check
    // that the inspector is really visible at each width.
    css: true,
  },
})
