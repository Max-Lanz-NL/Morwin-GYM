import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
const origin = process.env.GYM_URL || 'http://127.0.0.1:3218'
const errors = []
const shots = process.env.SHOTS
if (shots) await fs.mkdir(shots, { recursive: true })
const shot = async (p, id) => shots && p.screenshot({ path: shots + '/' + id + '.png', fullPage: true })
async function page(width, height) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    isMobile: width < 600,
    hasTouch: width < 600,
    locale: 'nl-NL',
    timezoneId: 'Europe/Amsterdam',
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(16000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  p.on('dialog', (d) => d.accept())
  await p.goto(origin, { timeout: 35000 })
  await p.getByText('Vandaag', { exact: true }).waitFor()
  return p
}
const btn = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' })
const click = async (p, name) => btn(p, name).click()
const fits = async (p) =>
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
let p
try {
  p = await page(390, 844)
  await fits(p)
  await shot(p, 'home')
  await p.waitForFunction(() => navigator.serviceWorker.controller !== null, {}, { timeout: 20000 })
  await click(p, /Borst & triceps/)
  await click(p, 'Start training')
  await click(p, 'Gewicht aanpassen')
  await p.getByLabel('Werkelijk gewicht').fill('40')
  await click(p, 'Gewicht opslaan')
  await shot(p, 'live')
  await click(p, 'Klaar')
  const slider = p.getByRole('slider')
  await slider.press('ArrowLeft')
  await slider.press('ArrowLeft')
  assert.equal(await slider.inputValue(), '10')
  await shot(p, 'reps')
  const timer = await p.locator('.badge').innerText()
  await p.context().setOffline(true)
  await p.waitForTimeout(1400)
  await p.reload()
  await click(p, 'Training hervatten')
  assert.equal(await slider.inputValue(), '10')
  assert.notEqual(await p.locator('.badge').innerText(), timer)
  await click(p, 'Set opslaan')
  await click(p, 'Rust overslaan')
  await p.getByText(/Set 2 van 3/i).waitFor()
  await click(p, 'Wissel oefening')
  await click(p, /Incline dumbbell press/)
  await click(p, 'Wissel oefening')
  await click(p, /Bankdrukken/)
  await p.getByText(/Set 2 van 3/i).waitFor()
  await click(p, 'Wissel oefening')
  await click(p, 'Training afronden')
  await p.getByText(/40 kg × 10/).waitFor()
  await p.context().setOffline(false)
  await click(p, 'Klaar')
  await click(p, 'Progressie')
  await click(p, 'Gewicht')
  await click(p, 'Gewicht registreren')
  await p.getByLabel('Gewicht (kg)', { exact: true }).fill('71,5')
  await click(p, 'Opslaan')
  await p.getByText('71,5 kg').first().waitFor()
  await click(p, 'Thema wisselen')
  await p.waitForSelector('html.dark')
  await fits(p)
  await shot(p, 'dark')
  console.log('Mobile session, offline reload, timer, slider, switching, history, weight and dark mode OK')
  await p.context().close()
  p = await page(1366, 900)
  await shot(p, 'desktop')
  await click(p, 'Planning')
  await click(p, 'Training maken')
  await p.getByPlaceholder('Bijv. Borst & triceps').fill('Testtraining')
  await click(p, 'Oefening toevoegen')
  await click(p, 'Voeg Bankdrukken toe')
  await p.getByLabel('Sets', { exact: true }).fill('2')
  await p.getByLabel('Sets', { exact: true }).press('Tab')
  await click(p, 'Training opslaan')
  await p.getByText(/2 × 8–12/).waitFor()
  await click(p, 'Dag bewerken')
  await click(p, 'Oefening toevoegen')
  await click(p, 'Voeg Leg press toe')
  await btn(p, 'Hoger').last().click()
  await shot(p, 'planning')
  await click(p, 'Training opslaan')
  await p.reload()
  await p.getByText('Testtraining', { exact: true }).waitFor()
  assert.equal(await p.locator('.rows b').first().innerText(), 'Leg press')
  await fits(p)
  await p.context().close()
  console.log('Desktop planner, ordering, persistence OK')
  for (const w of [320, 375, 430, 768]) {
    p = await page(w, 812)
    await fits(p)
    for (const name of ['Training', 'Progressie', 'Planning']) {
      await click(p, name)
      await fits(p)
    }
    await click(p, 'Menu')
    await click(p, 'Instellingen')
    await fits(p)
    await p.context().close()
  }
  console.log('Responsive layout OK')
  assert.deepEqual(errors, [])
} catch (error) {
  if (p && !p.isClosed()) {
    console.log(await p.locator('body').innerText())
    await shot(p, 'failure')
  }
  console.log(errors)
  throw error
} finally {
  await browser.close()
}
