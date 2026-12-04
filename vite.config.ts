import { readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

function precacheList(): Plugin {
  return {
    name: 'ktrax-precache',
    apply: 'build',
    closeBundle() {
      const dist = resolve('dist')
      const files: string[] = []
      const walk = (dir: string) => {
        for (const entry of readdirSync(dir)) {
          const path = join(dir, entry)
          if (statSync(path).isDirectory()) {
            walk(path)
            continue
          }
          const rel = relative(dist, path).split(sep).join('/')
          if (rel === 'precache.json' || rel === 'sw.js') continue
          files.push(`./${rel}`)
        }
      }
      walk(dist)
      writeFileSync(join(dist, 'precache.json'), JSON.stringify(files))
    },
  }
}

const base = process.env.VITE_BASE?.trim() || './'

export default defineConfig({
  base,
  plugins: [react(), precacheList()],
  server: {
    host: '127.0.0.1',
    port: 43123,
  },
  preview: {
    host: '127.0.0.1',
    port: 43123,
  },
})
