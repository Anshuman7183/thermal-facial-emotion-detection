import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { vercelRules } from './vercel-rules'

export default defineConfig({
  plugins: [react(), tailwindcss(), vercelRules()],
  // One .env file for the whole project, in the repo root. Only VITE_ names reach the browser.
  envDir: '../..',
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test-setup.ts'],
  },
})
