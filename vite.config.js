import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { openPencil } from '@open-pencil/core/node/vite'
export default defineConfig({
  plugins: [vue(), openPencil()],
  build: { target: 'safari18', modulePreload: false, chunkSizeWarningLimit: 4500 }
})
