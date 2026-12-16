import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

import { lanUrls } from '../server/src/lib/lan.js'

const resolvePath = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

export default defineConfig(({ command }) => {
  const port = Number.parseInt(process.env.WEB_PORT ?? '5173', 10)

  if (command === 'serve') {
    for (const url of lanUrls(port)) {
      console.log(`  \x1b[36m➜\x1b[0m  Network:   ${url}`)
    }
  }

  return {
    plugins: [react()],
    resolve: {
      // Order matters: the more specific entry point comes first.
      alias: [
        { find: '@scriptetl/etl/codegen', replacement: resolvePath('../etl/src/codegen/index.ts') },
        { find: '@scriptetl/etl', replacement: resolvePath('../etl/src/index.ts') },
        { find: '@scriptetl/shared', replacement: resolvePath('../shared/src/index.ts') },
        { find: '@', replacement: resolvePath('./src') },
      ],
    },
    server: {
      // Listen on every interface so a phone or tablet on the same network
      // can reach the dev server.
      host: true,
      port,
      // Vite rejects requests whose Host header is not a known host. On a
      // local network the host is whatever name the device used, so allow
      // them all. This only applies to the development server.
      allowedHosts: true,
      cors: {
        origin: true,
      },
      proxy: {
        '/api': {
          target: process.env.API_URL ?? 'http://localhost:4000',
          changeOrigin: true,
        },
      },
    },
    preview: {
      host: true,
      port,
      allowedHosts: true,
    },
    build: {
      outDir: 'dist',
      sourcemap: true,
      rollupOptions: {
        output: {
          manualChunks: {
            // The HTML parser is only needed for HTML sources and local files.
            'html-parser': ['node-html-parser'],
          },
        },
      },
    },
  }
})
