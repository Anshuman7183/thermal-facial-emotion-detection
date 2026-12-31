import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { fullTitle, PAGES } from './src/lib/pages.ts'

const SITE = 'https://thermal-facial-emotion-detection.vercel.app'

/** Search engines and chat apps read the HTML and don't run the site, so each page gets its own. */
export function htmlOf(html: string, path: keyof typeof PAGES): string {
  const { title, description } = PAGES[path]
  const values = { TITLE: fullTitle(title), DESCRIPTION: description, ADDRESS: SITE + path }
  return html.replace(
    /%(TITLE|DESCRIPTION|ADDRESS)%/g,
    (_, name: keyof typeof values) => values[name],
  )
}

/** Writes one HTML file for each page. vercel.json sends each address to its file. */
export function pages(): Plugin {
  const fileOf = (path: string) => fileURLToPath(new URL(`dist${path}`, import.meta.url))
  return {
    name: 'pages',
    // While developing there is one HTML file for everything.
    transformIndexHtml: {
      order: 'pre',
      handler: (html, { server }) => (server ? htmlOf(html, '/') : html),
    },
    closeBundle() {
      const html = readFileSync(fileOf('/index.html'), 'utf8')
      for (const path of Object.keys(PAGES) as (keyof typeof PAGES)[]) {
        const file = fileOf(path === '/' ? '/index.html' : `${path}.html`)
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, htmlOf(html, path))
      }
    },
  }
}
