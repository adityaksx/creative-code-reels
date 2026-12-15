import { readFile } from 'node:fs/promises'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { tracks } from './shared/music.mjs'

function bundleMusic() {
  return {
    name: 'bundle-rose-music',
    apply: 'build',
    async generateBundle() {
      await Promise.all(Object.values(tracks).map(async ({ file }) => {
        const fileName = `music/${file}`
        const source = await readFile(new URL(fileName, import.meta.url))
        this.emitFile({ type: 'asset', fileName, source })
      }))
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), mode === 'single' ? viteSingleFile() : bundleMusic()],
  build: { assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096, chunkSizeWarningLimit: 2000 },
}))
