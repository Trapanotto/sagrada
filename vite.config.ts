import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    // Keep the shared geometry library cacheable across scene changes.
    rollupOptions: { output: { manualChunks: { three: ['three'] } } },
  },
})
