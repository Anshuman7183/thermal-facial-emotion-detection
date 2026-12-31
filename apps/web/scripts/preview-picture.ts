/** Makes public/preview.png, for links in chats, from the drawn face. Needs `pnpm preview --port 4273`. */
import { chromium } from '@playwright/test'

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.emulateMedia({ reducedMotion: 'reduce' })
await page.goto('http://localhost:4273/')
await page.evaluate(() => {
  const canvas = document.querySelector('canvas')
  if (!canvas) throw new Error('No face')
  const text = document.createElement('div')
  // The site's own rules block styles inside HTML text, so they are set one by one.
  const name = document.createElement('h1')
  name.append('Thermal Facial', document.createElement('br'), 'Emotion Detection')
  name.style.cssText = 'font-size:96px'
  const about = document.createElement('p')
  about.append(
    'Who faces the front of a class, and what can the heat of a face tell? A research demo in your browser.',
  )
  about.style.cssText = 'font-size:32px;line-height:1.4;margin-top:36px;max-width:17em'
  text.append(name, about)
  text.style.cssText = 'position:absolute;left:56px;top:110px;width:640px'
  const frame = document.createElement('div')
  frame.style.cssText = 'position:fixed;inset:0;background:var(--color-ground);z-index:99'
  canvas.style.cssText =
    'position:absolute;right:0;top:0;width:480px;height:630px;image-rendering:pixelated'
  frame.append(canvas, text)
  // The face draws itself again at its new size.
  document.body.append(frame)
})
await page.waitForTimeout(1500)
await page.screenshot({ path: 'public/preview.png' })
await browser.close()
