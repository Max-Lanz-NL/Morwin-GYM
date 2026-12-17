import sharp from 'sharp'
import fs from 'node:fs/promises'
import crypto from 'node:crypto'
for (const size of [180, 192, 512])
  await sharp('public/icon.svg')
    .resize(size)
    .png()
    .toFile('public/' + (size === 180 ? 'apple-touch-icon' : 'gym-' + size) + '.png')
const content = await fs.readFile('scripts/worker.js', 'utf8')
await fs.writeFile('public/sw.js', content.replace('__BUILD__', crypto.randomUUID()))
