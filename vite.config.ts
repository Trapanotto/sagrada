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
      for (const dir of ['bereiche', 'pack', 'walks', 'views', 'gallery'])
        cpSync(join(pub, dir), join(out, dir), { recursive: true })
      for (const name of ['app.webmanifest', 'icon-192.png', 'icon-512.png'])
        cpSync(join(pub, name), join(out, name))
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
    // Keep the scene and shader sources cacheable across changes to the visitor UI.
    rollupOptions: {
      input: { index: resolve('index.html'), tour: resolve('tour.html') },
      output: {
        manualChunks(id) {
          // The first interactive screen must not pull in Three.js or the scene.
          if (id.endsWith('/src/depot.ts') || id.includes('vite/preload-helper')) return 'downloads'
          if (id.includes('workshop.worker.ts?worker')) return 'carving'
          if (id.includes('/node_modules/three/')) return 'three'
          if (id.endsWith('?raw') && id.includes('/src/engine/')) return 'shaders'
          if (id.endsWith('/src/below.ts')) return 'below'
          if (id.endsWith('/src/site.ts')) return 'scene'
        },
      },
    },
  },
})
