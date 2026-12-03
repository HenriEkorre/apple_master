import { defineConfig } from 'vitest/config'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const apiAxios = path.resolve(__dirname, 'api/node_modules/axios/index.js')
const rootAxios = path.resolve(__dirname, 'node_modules/axios/index.js')

export default defineConfig({
  test: {
    alias: {
      axios: fs.existsSync(apiAxios) ? apiAxios : rootAxios,
    },
  },
})