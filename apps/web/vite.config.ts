import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defaultClientConditions } from 'vite'
import { defineConfig } from 'vitest/config'
import { pages } from './pages-plugin.ts'
import { vercelRules } from './vercel-rules.ts'

// On the live site, vercel.json sends /api to Render. On this computer, Vite sends it here.
const api = {
  '/api': {
    target: process.env.API_URL ?? 'http://localhost:8010',
    rewrite: (path: string) => path.replace(/^\/api/, ''),
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss(), pages(), vercelRules()],
  // ONNX Runtime then loads its own files from the addresses in src/engine/files.ts.
  resolve: { conditions: ['onnxruntime-web-use-extern-wasm', ...defaultClientConditions] },
  // ES modules let the worker load only the runtime it needs.
  worker: { format: 'es' },
  server: { proxy: api },
  preview: { proxy: api },
  // The site itself has no settings. Vite would put VITE_ names from a .env file into the code.
  envDir: false,
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test-setup.ts'],
  },
})
