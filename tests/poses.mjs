import { chromium } from 'playwright'
import { stripTypeScriptTypes } from 'node:module'
import fs from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'
const dir = process.env.SHOTS || 'test-results'
await fs.mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (e) => {
  if (e.type() === 'error') errors.push(e.text())
})
try {
  await page.route('**/*', async (r) => {
    const file = new URL(r.request().url()).pathname.slice(1)
    if (!file)
      return r.fulfill({
        contentType: 'text/html',
        body: '<script type="importmap">{"imports":{"three":"/three.module.js"}}</script><canvas style="width:224px;height:176px"></canvas>',
      })
    if (['three.module.js', 'three.core.js'].includes(file))
      return r.fulfill({ path: 'node_modules/three/build/' + file, contentType: 'text/javascript' })
    if (!['renderer', 'motion', 'catalog.ts', 'motion.ts', 'muscles.ts'].includes(file)) return r.abort()
    const src = await fs.readFile('lib/' + file.replace('.ts', '') + '.ts', 'utf8')
    return r.fulfill({ body: stripTypeScriptTypes(src), contentType: 'text/javascript' })
  })
  await page.goto('http://localhost/')
  const count = await page.evaluate(async () => {
    const { catalog } = await import('/catalog.ts')
    const { createPlayer } = await import('/renderer')
    window.source = catalog
    window.make = createPlayer
    return catalog.length
  })
  for (let start = 0; start < count; start += 12) {
    const data = await page.evaluate((start) => {
      const out = document.createElement('canvas'),
        canvas = document.querySelector('canvas'),
        c = out.getContext('2d')
      out.width = 448 * 3
      out.height = 201 * 4
      c.fillStyle = '#f0f3f6'
      c.fillRect(0, 0, out.width, out.height)
      window.source.slice(start, start + 12).forEach((item, i) => {
        const player = window.make(canvas, item)
        const x = (i % 3) * 448,
          y = Math.floor(i / 3) * 201
        c.fillStyle = '#213043'
        c.font = '14px Arial'
        c.fillText(item.name, x + 10, y + 18)
        for (const phase of [0, 1]) {
          player.render(phase)
          c.drawImage(canvas, x + phase * 224, y + 22)
        }
        player.dispose()
      })
      return out.toDataURL()
    }, start)
    await fs.writeFile(path.join(dir, 'poses-' + start + '.png'), Buffer.from(data.split(',')[1], 'base64'))
    console.log(start)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
