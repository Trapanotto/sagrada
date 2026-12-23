import { rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/** The visit downloads public/pack. Leave the originals it was made from out of the build. */
function withoutOriginals(): Plugin {
  let out = ''
  return {
    name: 'without-originals',
    apply: 'build',
    configResolved(config) {
      out = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      rmSync(join(out, 'materials'), { recursive: true, force: true })
      for (const name of ['fronts', 'familia', 'portal']) rmSync(join(out, 'atelier', name + '.sgz'), { force: true })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [withoutOriginals()],
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    // Keep the shared geometry library cacheable across scene changes.
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
})
