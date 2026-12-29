import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defaultClientConditions } from 'vite'
import { defineConfig } from 'vitest/config'
import { vercelRules } from './vercel-rules.ts'

export default defineConfig({
  plugins: [react(), tailwindcss(), vercelRules()],
  // ONNX Runtime then loads its own files from the addresses in src/engine/files.ts.
  resolve: { conditions: ['onnxruntime-web-use-extern-wasm', ...defaultClientConditions] },
  // ES modules let the worker load only the runtime it needs.
  worker: { format: 'es' },
  // One .env file for the whole project, in the repo root. Only VITE_ names reach the browser.
  envDir: '../..',
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test-setup.ts'],
  },
})
