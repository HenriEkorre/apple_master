import { defineConfig } from 'vitest/config'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  test: {
    alias: {
      axios: path.resolve(__dirname, 'api/node_modules/axios/index.js'),
    },
  },
})