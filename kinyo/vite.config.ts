import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
  resolve: {
    dedupe: ['@kinyo/ui'],
    alias: [
      { find: /^@kinyo\/template$/, replacement: fileURLToPath(new URL('./packages/template/src/index.tsx', import.meta.url)) },
      { find: /^@kinyo\/yugioh$/, replacement: fileURLToPath(new URL('./packages/yugioh/src/index.ts', import.meta.url)) },
    ],
  },
})
