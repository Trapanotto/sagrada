import { cpSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defineConfig, transformWithEsbuild, type Plugin } from 'vite'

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
    },
  }
}

function preflight(): Plugin {
  return {
    name: 'visit-preflight',
    async transformIndexHtml(html, { bundle }) {
      if (!html.includes('<!-- visit-preflight -->')) return
      const { plaza } = JSON.parse(readFileSync('src/walkFiles.json', 'utf8'))
      // Only the active route should discover its modules during HTML parsing.
      const quick = Object.values(bundle ?? {}).find(asset =>
        asset.type === 'chunk' && asset.facadeModuleId?.endsWith('/src/quickWalk.ts'))
      const modules = quick?.type === 'chunk' ? [quick.fileName, ...quick.imports] : []
      const { code } = await transformWithEsbuild(readFileSync('src/preflight.ts', 'utf8'), 'preflight.ts', {
        format: 'iife',
        minify: true,
        define: { PLAZA_FILE: JSON.stringify(plaza.file), WALK_MODULES: JSON.stringify(modules) },
      })
      return html.replace('<!-- visit-preflight -->', () => '<script>' + code + '</script>')
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [preflight(), copyRuntimeAssets()],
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
          if (id.includes('vite/preload-helper')) return 'loader'
          if (id.endsWith('/src/depot.ts')) return 'downloads'
          if (id.includes('workshop.worker.ts?worker')) return 'carving'
          if (id.includes('/node_modules/three/')) return 'three'
          if (/\/src\/(bridgePlan|floorPlan|engine\/stream\.(vert|frag))/.test(id)) return 'world'
          if (id.endsWith('?raw') && id.includes('/src/engine/')) return 'shaders'
          if (id.endsWith('/src/below.ts')) return 'below'
          if (id.endsWith('/src/site.ts')) return 'scene'
        },
      },
    },
  },
})
