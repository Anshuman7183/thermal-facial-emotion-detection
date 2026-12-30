import { existsSync, readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

interface VercelRules {
  rewrites: { source: string }[]
  headers: { source: string; headers: { key: string; value: string }[] }[]
}

/**
 * Makes `vite preview` follow vercel.json: the same headers, and an error for a missing file.
 * Requests to `/api/` go on to the proxy in vite.config.ts.
 * So the browser tests run under the same rules as the live site.
 */
export function vercelRules(): Plugin {
  return {
    name: 'vercel-rules',
    configurePreviewServer(server) {
      const rules = JSON.parse(
        readFileSync(new URL('vercel.json', import.meta.url), 'utf8'),
      ) as VercelRules
      // Our patterns are plain regular expressions, so they mean the same here as on Vercel.
      const matches = (source: string, path: string) => new RegExp(`^${source}$`).test(path)

      server.middlewares.use((request, response, next) => {
        const path = new URL(request.url ?? '/', 'http://localhost').pathname
        for (const rule of rules.headers) {
          if (!matches(rule.source, path)) continue
          for (const { key, value } of rule.headers) response.setHeader(key, value)
        }
        const isFile = existsSync(new URL(`dist${path}`, import.meta.url))
        if (isFile || rules.rewrites.some((rule) => matches(rule.source, path))) {
          next()
          return
        }
        response.statusCode = 404
        response.removeHeader('Cache-Control')
        response.end('Not found')
      })
    },
  }
}
