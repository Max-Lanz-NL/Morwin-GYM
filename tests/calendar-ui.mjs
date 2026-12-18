import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
const day = '2027-01-05'
const lesson = {
  id: 'a',
  title: '1 Engels',
  day,
  start: '08:15',
  end: '09:05',
  location: 'A11',
  calendar: 'school',
}
const data = {
  events: [
    lesson,
    { ...lesson, id: 'b', start: '09:20', end: '10:15', title: '2 Economie', location: 'B22' },
    {
      id: 'mg-auto-' + crypto.randomUUID(),
      day,
      start: '16:00',
      end: '17:20',
      title: 'Benen & biceps',
      calendar: 'sport',
    },
  ],
  calendars: [
    { id: 'school', title: 'School', visible: true, color: '#2457ff', background: '#e5edff' },
    { id: 'sport', title: 'Sport', visible: true, color: '#87259d', background: '#f1e4ff', icon: 'heart' },
  ],
  preferences: { dark: false, group: true },
  tasks: [],
}
const errors = []
let p
try {
  for (const width of [390, 1366, 320]) {
    const phone = width < 600,
      ctx = await browser.newContext({
        viewport: { width, height: 820 },
        isMobile: phone,
        hasTouch: phone,
        locale: 'nl-NL',
        timezoneId: 'Europe/Amsterdam',
      })
    p = await ctx.newPage()
    p.setDefaultTimeout(5000)
    p.on('pageerror', (e) => errors.push(e.message))
    await p.clock.setFixedTime(new Date('2027-01-05T08:45:00+01:00'))
    const user = {
      id: '11111111-1111-4111-8111-111111111111',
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
      expires_at: Math.floor(new Date('2027-01-05T11:00:00+01:00').getTime() / 1000),
      user,
    }
    await ctx.addInitScript(
      (session) => localStorage.setItem('sb-localtest-auth-token', JSON.stringify(session)),
      session,
    )
    data.preferences.onboarding = { version: 1, status: 'completed', step: 4 }
    await ctx.route('**/*', (r) => {
      const u = new URL(r.request().url())
      if (u.hostname === '127.0.0.1' && !u.pathname.startsWith('/api/')) return r.continue()
      return r.fulfill({
        json:
          u.pathname === '/api/workspace'
            ? { data, revision: 1 }
            : u.pathname === '/auth/v1/user'
              ? user
              : {},
        headers: { 'access-control-allow-origin': '*' },
      })
    })
    await p.goto('http://127.0.0.1:3219/?day=' + day)
    const school = p
      .locator(phone ? '.phone-entry [data-lesson-day]' : '.event-main[data-lesson-day]')
      .first()
    const popup = p.locator('dialog.lesson-peek')
    await school.waitFor()
    assert.equal(await popup.count(), 0)
    assert.equal(await p.locator('.day-status').count(), 0)
    const cdp = await ctx.newCDPSession(p)
    const touch = async (type, x, y) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y }] })
    async function hold(target = school) {
      await target.scrollIntoViewIfNeeded()
      const r = await target.boundingBox(),
        x = r.x + r.width * 0.5,
        y = r.y + r.height * 0.5
      if (phone) await touch('touchStart', x, y)
      else {
        await p.mouse.move(x, y)
        await p.mouse.down()
      }
      await p.waitForTimeout(730)
      assert.equal(await popup.count(), 0)
      await popup.waitFor()
      if (phone) await touch('touchEnd')
      else await p.mouse.up()
      await p.waitForTimeout(180)
      assert.ok(await popup.isVisible())
      const body = await popup.innerText()
      assert.match(body, /Engels/)
      assert.match(body, /Economie/)
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/peek-' + width + '.png' })
    }
    await hold()
    if (phone) await p.touchscreen.tap(26, 36)
    else await p.mouse.click(26, 36)
    await popup.waitFor({ state: 'hidden' })
    assert.equal(await p.locator('.overlay').count(), 0)
    if (phone) {
      const b = await school.boundingBox()
      await touch('touchStart', b.x + 60, b.y + 30)
      await touch('touchMove', b.x + 60, b.y + 4)
      await p.waitForTimeout(1080)
      assert.equal(await popup.count(), 0)
      await touch('touchEnd')
      await school.tap()
      await p.getByRole('dialog', { name: 'Schoolrooster' }).waitFor()
      await p.getByRole('button', { name: 'Sluiten', exact: true }).click()
      const block = p.locator('.phone-entry button').filter({ hasText: 'Benen & biceps' })
      assert.equal(await block.evaluate((e) => e.style.background), 'rgb(241, 228, 255)')
      await block.tap()
      const details = p.getByRole('dialog', { name: 'Afspraak' })
      await details.getByText('Benen & biceps').waitFor()
      assert.equal(await details.locator('input').count(), 0)
      await p.getByRole('button', { name: 'Sluiten', exact: true }).click()
      await p.getByRole('button', { name: 'Week', exact: true }).click()
      await hold(p.locator('.mobile-week-event[data-lesson-day]').first())
      await popup.locator('h2').tap()
      await popup.waitFor({ state: 'hidden' })
    } else {
      await school.click()
      await p.locator('.school-details').waitFor()
      await p.locator('[data-school-close]').click()
      await school.press('Shift+Enter')
      await popup.waitFor()
      await p.keyboard.press('Escape')
      await popup.waitFor({ state: 'hidden' })
    }
    console.log(width, 'long press, release, dismiss, normal tap, custom Sport OK')
    await ctx.close()
  }
  assert.deepEqual(errors, [])
} catch (e) {
  console.log(errors)
  if (p && !p.isClosed()) console.log((await p.locator('body').innerText()).slice(0, 440))
  throw e
} finally {
  await browser.close()
}
