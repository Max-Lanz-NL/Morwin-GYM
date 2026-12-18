// Run against local production builds. Two independent profiles use the real RPC bodies in isolated PostgreSQL.
// The sign-in and HTTP transport are fixtures. No request with fixture credentials goes to Supabase.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { fixture, user } from './fixture.mjs'
import { defaults, starter, today, monday, add, index, empty, ready, records, history } from '../lib/model.ts'
const db = await fixture(),
  browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
const sql = async (q, v = []) => (await db.query(q, v)).rows[0]
const errors = []
const day = today(),
  week = monday(day),
  next = add(week, 7)
const account = {
  id: user,
  email: 'test@example.invalid',
  aud: 'authenticated',
  role: 'authenticated',
  app_metadata: {},
  user_metadata: {},
}
const session = {
  access_token: 'local-fixture',
  refresh_token: 'local-only',
  token_type: 'bearer',
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: account,
}
const btn = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' })
const click = async (p, n) => btn(p, n).click()
const snapshot = async () => (await sql('select gym_snapshot() x')).x
const ws = async () => await sql('select data,revision from workspaces where user_id=$1', [user])
const cache = async (p) =>
  await p.evaluate(
    async (id) =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('morwin-gym-v1')
        req.onsuccess = () => {
          const r = req.result.transaction('accounts').objectStore('accounts').get(id)
          r.onsuccess = () => resolve(r.result?.data)
          r.onerror = reject
        }
      }),
    user,
  )
async function eventually(fn) {
  for (let j = 0; j < 90; j++) {
    if (await fn()) return
    await new Promise((r) => setTimeout(r, 200))
  }
  throw Error('Condition failed: ' + fn)
}
async function page(width, calendar = false) {
  const ctx = await browser.newContext({
    viewport: { width, height: 860 },
    isMobile: width < 600,
    hasTouch: width < 600,
    locale: 'nl-NL',
    timezoneId: 'Europe/Amsterdam',
  })
  await ctx.addInitScript(({ key, session }) => localStorage.setItem(key, JSON.stringify(session)), {
    key: calendar ? 'sb-localtest-auth-token' : 'morwin-gym-account',
    session,
  })
  await ctx.route('**/*', async (r) => {
    const url = new URL(r.request().url()),
      path = url.pathname
    if (url.hostname === '127.0.0.1' && !path.startsWith('/api/')) return r.continue()
    if (r.request().method() === 'OPTIONS')
      return r.fulfill({
        status: 200,
        headers: {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': '*',
          'access-control-allow-methods': 'GET,POST,OPTIONS',
        },
      })
    let json
    try {
      if (path === '/rest/v1/rpc/gym_snapshot') json = await snapshot()
      else if (path === '/rest/v1/rpc/gym_commit') {
        const { expected_generation, expected_revision, changes } = r.request().postDataJSON()
        json = (await sql('select gym_commit($1,$2,$3) x', [expected_generation, expected_revision, changes]))
          .x
      } else if (path === '/rest/v1/rpc/gym_calendar_sync')
        json = (await sql('select gym_calendar_sync() x')).x
      else if (path === '/auth/v1/user') json = account
      else if (path === '/api/workspace') json = await ws()
      else json = {}
      return await r.fulfill({ json, headers: { 'access-control-allow-origin': '*' } })
    } catch (e) {
      if (!String(e).includes('closed')) errors.push(String(e))
      await r.abort().catch(() => {})
    }
  })
  const p = await ctx.newPage()
  p.setDefaultTimeout(14000)
  p.on('dialog', (d) => d.accept())
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto('http://127.0.0.1:' + (calendar ? 3219 : 3218))
  if (!calendar) await p.getByText('Vandaag', { exact: true }).waitFor()
  return p
}
const focus = async (p) => p.evaluate(() => window.dispatchEvent(new Event('focus')))
let a, b, c
try {
  const initial = empty()
  initial.settings.me = {
    ...defaults,
    calendar: true,
    auto: true,
    anchor: week,
    favorites: ['bankdrukken'],
    from: '08:00',
    until: '23:55',
  }
  initial.exercises.test = { ...starter(1, defaults).items[0], id: 'test', name: 'Eigen oefening test' }
  initial.goals.goal = {
    id: 'goal',
    title: 'Kracht',
    kind: 'Trainingen',
    target: 10,
    year: +day.slice(0, 4),
    manual: 0,
  }
  initial.measurements.first = { kg: 66.5, day }
  ready(initial, week)
  await db.exec('set role authenticated')
  const start = await snapshot()
  await sql('select gym_commit($1,$2,$3)', [start.generation, start.revision, initial])
  await db.exec('reset role')
  a = await page(1400)
  b = await page(390)
  await click(a, 'Planning')
  await click(a, 'Training maken')
  await a.getByPlaceholder('Bijv. Borst & triceps').fill('Schermtest')
  await click(a, 'Oefening toevoegen')
  await click(a, 'Voeg Bankdrukken toe')
  await click(a, 'Training opslaan')
  await eventually(async () => !!(await snapshot()).data.templates[index(day)])
  await eventually(async () => (await ws()).data.events.some((e) => e.day === add(day, 7)))
  const event = (await ws()).data.events.find((e) => e.day === add(day, 7))
  assert.deepEqual(Object.keys(event).sort(), ['calendar', 'day', 'end', 'id', 'start', 'title'])
  assert.equal(event.title, 'Gym')
  assert.equal(event.calendar, 'sport')
  await focus(b)
  await b.getByText('Schermtest', { exact: true }).first().waitFor()
  const synced = await cache(b)
  for (const k of ['templates', 'weeks', 'settings', 'measurements', 'goals', 'exercises'])
    assert.deepEqual(synced[k], (await snapshot()).data[k])
  console.log(
    'PC -> phone, workouts, weeks, settings, favourites, exercises, measurements, goals, Calendar OK',
  )
  await click(b, 'Start training')
  await b.getByLabel('Werkelijk gewicht').fill('27,5')
  await click(b, 'Gewicht opslaan')
  await eventually(async () => Object.values((await snapshot()).data.sessions)[0]?.items[0].kg === 27.5)
  await focus(a)
  await click(a, 'Home')
  await btn(a, 'Training hervatten').waitFor()
  await b.context().setOffline(true)
  await click(b, 'Klaar')
  await b.getByRole('slider').press('ArrowLeft')
  await click(b, 'Set opslaan')
  await eventually(async () => Object.values((await cache(b)).sessions)[0].items[0].done.length === 1)
  assert.equal(Object.values((await snapshot()).data.sessions)[0].items[0].done.length, 0)
  await b.context().setOffline(false)
  await eventually(async () => Object.values((await snapshot()).data.sessions)[0].items[0].done.length === 1)
  await focus(a)
  await eventually(async () => Object.values((await cache(a)).sessions)[0]?.items[0].done.length === 1)
  await click(a, 'Training hervatten')
  if (await btn(a, 'Rust overslaan').count()) await click(a, 'Rust overslaan')
  await click(a, 'Wissel oefening')
  await click(a, 'Training afronden')
  await eventually(async () => history((await snapshot()).data).length === 1)
  await focus(b)
  await eventually(async () => history(await cache(b)).length === 1)
  const d = await cache(b),
    t = history(d)[0]
  assert.equal(t.items[0].done[0].kg, 27.5)
  assert.equal(t.items[0].done[0].reps, 11)
  assert.deepEqual(records(t, []), records(history((await snapshot()).data)[0], []))
  assert.equal((await sql('select count(*)::int as n from gym_workout_sets')).n, 1)
  console.log('Resume, offline set, reconnect, single entry, weight, reps, history and records OK')
  await click(a, 'Klaar')
  await click(a, 'Instellingen')
  await a.locator('summary').filter({ hasText: 'Morwin Calendar' }).click()
  const field = a.getByLabel('Titel in Calendar')
  assert.equal(await field.inputValue(), 'gym')
  await field.selectOption('training')
  await eventually(
    async () => (await ws()).data.events.find((x) => x.id === event.id)?.title === 'Schermtest',
  )
  await focus(b)
  await eventually(async () => (await cache(b)).settings.me.calendarTitle === 'training')
  const named = (await ws()).data.events.find((x) => x.id === event.id)
  assert.deepEqual(named, { ...event, title: 'Schermtest' })
  console.log('Title selection synced, Sport and times unchanged')
  await a.context().close()
  await b.context().close()
  await db.exec('select gym_internal.tick();select gym_internal.tick()')
  assert.equal((await ws()).data.events.filter((e) => e.day === event.day).length, 1)
  if (process.env.CALENDAR_UI) {
    c = await page(1380, true)
    await c.waitForTimeout(1400)
    const search = c.locator('input[placeholder*="Zoek"]').first()
    await search.fill('Schermtest')
    await c.locator('.search-results button').first().click()
    await c.getByRole('link', { name: /Beheer in Morwin Gym/ }).waitFor()
    assert.equal(await c.getByRole('dialog').locator('input').count(), 0)
    await c.getByRole('dialog').getByText('Schermtest', { exact: true }).waitFor()
    console.log('Calendar displays simple linked Gym event')
  }
  assert.deepEqual(errors, [])
} catch (e) {
  for (const p of [c, b, a])
    if (p && !p.isClosed()) console.log((await p.locator('body').innerText()).slice(0, 630))
  console.log(errors)
  throw e
} finally {
  await browser.close()
  await db.close()
}
