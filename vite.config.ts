import { cpSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/** Copy only what the visit downloads, leaving source scans and Blender exports out of the build. */
function copyRuntimeAssets(): Plugin {
  let root = ''
  let out = ''
  return {
    name: 'copy-runtime-assets',
    apply: 'build',
    configResolved(config) {
      root = config.root
      out = resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const pub = join(root, 'public')
      for (const dir of ['bereiche', 'pack', 'walks'])
        cpSync(join(pub, dir), join(out, dir), { recursive: true })
      mkdirSync(join(out, 'atelier'), { recursive: true })
      for (const name of ['indirect.sgz', 'portraits.sgz'])
        cpSync(join(pub, 'atelier', name), join(out, 'atelier', name))
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [copyRuntimeAssets()],
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    copyPublicDir: false,
    // Keep the shared geometry library cacheable across scene changes.
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
})
