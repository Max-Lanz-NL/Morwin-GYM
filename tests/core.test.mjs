import test from 'node:test'
import assert from 'node:assert/strict'
import { targets, muscles, primaryColor, helperColor, searchTerms } from '../lib/muscles.ts'
import { catalog, alternatives, equipment } from '../lib/catalog.ts'
import {
  begin,
  needsWeight,
  liveItem,
  parseLoad,
  generate,
  ready,
  empty,
  defaults,
  starter,
  starters,
  homeStarter,
  register,
  records,
  streak,
  duration,
  recommend,
  monday,
  add,
  today,
  nowTime,
  stored,
  kg,
} from '../lib/model.ts'
import { proposal, minutes, overhead, slot } from '../lib/calendar.ts'
import { pose, demoFor } from '../lib/motion.ts'
import { reconcile } from '../lib/merge.ts'
const w = '2027-01-04',
  next = add(w, 7)
function seed() {
  const d = empty()
  d.settings.me = { ...defaults, anchor: w }
  d.templates[0] = starter(1, defaults)
  return d
}
test('local catalogue has unique IDs and complete presets', () => {
  assert.equal(catalog.length, new Set(catalog.map((x) => x.id)).size)
  assert.ok(catalog.length >= 128)
  for (let n = 0; n < starters.length; n++) assert.ok(duration(starter(n, defaults)) > 0)
  for (const x of catalog) for (const y of alternatives(x, catalog)) assert.equal(x.group, y.group)
})
test('new profile has no enforced workout; generated weeks and manual edits persist', () => {
  const d = empty()
  ready(d, w)
  assert.ok(d.weeks[w].days.every((x) => x === null))
  const a = seed()
  ready(a, w)
  a.weeks[next].manual = true
  a.weeks[next].days[0].name = 'Eigen'
  a.templates[0].name = 'Nieuw'
  ready(a, w, true)
  assert.equal(a.weeks[w].days[0].name, 'Nieuw')
  assert.equal(a.weeks[next].days[0].name, 'Eigen')
})
test('variation respects pinned lifts, exercise class and stable dates', () => {
  const d = seed()
  d.settings.me.swap = true
  d.templates[0].items[0].fixed = true
  const p = generate(d, next).days[0],
    q = d.templates[0]
  assert.deepEqual(p.items[0], q.items[0])
  assert.notDeepEqual(p, q)
  assert.deepEqual(p, generate(d, next).days[0])
  assert.deepEqual(p.items.map((x) => x.group).sort(), q.items.map((x) => x.group).sort())
})
test('two full comparable workouts at 40 kg unlock 42.5, poor form cancels', () => {
  const d = seed(),
    p = d.templates[0]
  p.items = p.items.slice(0, 1)
  const x = p.items[0]
  x.kg = 40
  for (let n = 0; n < 2; n++) {
    const t = begin(p, d, w, true)
    for (let j = 0; j < 3; j++) {
      t.pending = { reps: 12, kg: 40, poor: false, time: Date.now() }
      register(t)
      register(t)
    }
    assert.equal(t.items[0].done.length, 3)
    t.end = n + 1
    d.sessions[n] = t
    assert.equal(recommend(x, d).next, n ? 42.5 : 0)
  }
  d.sessions[1].items[0].done[0].poor = true
  assert.equal(recommend(x, d).next, 0)
})
test('history and strength records survive template changes', () => {
  const d = seed(),
    a = begin(d.templates[0], d, w, true)
  a.end = 1
  a.items[0].done.push({ kg: 30, reps: 9, poor: false, time: 1 })
  const b = structuredClone(a)
  b.end = 2
  b.items[0].done[0].reps = 11
  b.items[0].done.push({ kg: 35, reps: 7, poor: false, time: 2 })
  d.templates[0].items[0].name = 'renamed'
  assert.equal(records(b, [a]).length, 2)
  assert.equal(a.items[0].name, 'Bankdrukken')
})
test('planned rest and recovery preserve streak', () => {
  const d = seed()
  ready(d, w)
  d.weeks[next].pause = true
  const t = begin(d.templates[0], d, w, true)
  t.end = 2
  t.items.forEach((x) => (x.done = Array(x.sets).fill({ reps: 10, kg: 4 })))
  d.sessions[t.id] = t
  assert.equal(streak(d, next), 1)
})
test('Calendar avoids existing events, adds 20 minutes, never duplicates or mutates input', () => {
  const d = seed()
  d.templates[0].minutes = 60
  ready(d, w)
  const ws = {
      events: [{ day: w, id: 'school', start: '15:45', end: '16:55' }],
      calendars: [],
      preferences: { dark: true },
      tasks: [{ id: 'one' }],
    },
    n = new Date('2027-01-03T13:00:00Z')
  const r = proposal(ws, d, w, defaults, n)
  assert.equal(r.added[0].start, '16:55')
  assert.equal(r.added[0].end, '18:15')
  assert.equal(ws.events.length, 1)
  assert.deepEqual(r.next.tasks, ws.tasks)
  assert.equal(proposal(r.next, d, w, defaults, n).added.length, 0)
  assert.equal(slot(ws.events, w, 60, { ...defaults, until: '18:14' }), undefined)
})
test('Europe/Amsterdam summer and winter offsets, Sunday boundary', () => {
  assert.equal(nowTime(new Date('2027-03-28T01:00Z')), '03:00')
  assert.equal(nowTime(new Date('2027-01-01T10:00Z')), '11:00')
  assert.equal(monday('2027-01-10'), w)
  assert.equal(today(new Date('2027-06-30T22:30Z')), '2027-07-01')
})
test('independent edits merge, identical replay is clean, conflicts require choice', () => {
  const d = seed(),
    a = structuredClone(d),
    b = structuredClone(d)
  a.measurements.a = { day: w, kg: 60 }
  b.goals.b = { title: 'B' }
  assert.ok(reconcile(d, a, b).data.goals.b)
  assert.deepEqual(reconcile(d, a, a).changes, {})
  b.measurements.a = { day: w, kg: 61 }
  assert.equal(reconcile(d, a, b).conflicts.length, 1)
  assert.equal(reconcile(d, a, b, 'local').data.measurements.a.kg, 60)
  delete a.measurements.a
  assert.equal(reconcile(b, a, b).changes.measurements.a, null)
})
test('lb displayed without changing stored kilograms', () => {
  const s = { ...defaults, unit: 'lb' }
  assert.ok(Math.abs(stored(kg(40, s), s) - 40) < 0.01)
})

import { allowed } from '../lib/push-policy.ts'
test('push only targets supported HTTPS services', () => {
  assert.ok(allowed('https://web.push.apple.com/example'))
  assert.ok(allowed('https://fcm.googleapis.com/fcm/send/example'))
  for (const url of [
    'http://web.push.apple.com/test',
    'https://unauthorized.example/test',
    'https://fcm.googleapis.com.example/test',
    'https://web.push.apple.com:444/test',
    'bad',
  ])
    assert.equal(allowed(url), false)
})

test('repeated exercise within one session cannot trigger a suggestion', () => {
  const d = seed(),
    p = d.templates[0]
  p.items[0].kg = 40
  const t = begin(p, d, w, true)
  t.end = 1
  t.items[0].done = Array(3).fill({ kg: 40, reps: 12, poor: false, time: 2 })
  t.items.push(structuredClone(t.items[0]))
  d.sessions[t.id] = t
  assert.equal(recommend(p.items[0], d).next, 0)
})
test('offer a rep increase for bodyweight and keep a manual override', () => {
  const d = seed(),
    p = starter(4, defaults)
  for (let j = 0; j < 2; j++) {
    const t = begin(p, d, w, true)
    t.end = j + 1
    t.items[0].done = Array(3).fill({ kg: 0, reps: 12, poor: false, time: 2 })
    d.sessions[t.id] = t
  }
  const i = p.items[0],
    advice = recommend(i, d)
  assert.equal(advice.next, 13)
  d.decisions[i.id] = { key: advice.key, kg: 0, hi: 14 }
  assert.equal(begin(p, d, w, true).items[0].hi, 14)
})
test('manual edits to working weight supersede last workout', () => {
  const d = seed(),
    p = d.templates[0],
    x = p.items[0]
  x.kg = 30
  const t = begin(p, d, w, true)
  t.end = 1
  d.sessions[t.id] = t
  t.pending = { kg: 32.5, reps: 10, time: 2, poor: false }
  register({ ...t, end: 0 })
  assert.equal(recommend(x, d).current, 32.5)
  x.kg = 25
  assert.equal(recommend(x, d).current, 25)
})

test('every exercise has a moving demonstration with stable geometry', () => {
  for (const item of catalog) {
    assert.equal(demoFor(item), item)
    const start = pose(item, 0)
    assert.ok(
      pose(item, 1).points.some((p, i) => p.distanceTo(start.points[i]) > 3),
      item.name,
    )
    for (const side of [true, false])
      for (let n = 0; n <= 20; n++) {
        const frame = pose(item, n / 20, side)
        assert.ok(
          frame.parts.every(
            ({ a, b, r, w }) => r > 0 && w > 0 && Number.isFinite(a.lengthSq() + b.lengthSq()),
          ),
          item.name,
        )
        if (item.family === 'squat') assert.ok(frame.points[0].y >= frame.points[2].y - 2)
        if (item.id === 'leg-press') assert.ok(frame.points[2].y > frame.points[0].y)
      }
  }
  assert.equal(demoFor({ id: 'mine', demoId: catalog[0].id }), catalog[0])
  assert.equal(demoFor({ id: 'mine' }), undefined)
})
test('first load is required even with a template, then kept for this exercise', () => {
  const d = seed(),
    p = d.templates[0]
  p.items[0].kg = 20
  const first = begin(p, d, w, true),
    i = first.items[0]
  assert.ok(needsWeight(i))
  assert.equal(i.kg, 20)
  assert.equal(needsWeight({ ...i, body: true, kg: 0 }), false)
  assert.equal(needsWeight({ ...i, weightConfirmed: true, kg: 0 }), true)
  i.kg = 37.5
  i.weightConfirmed = true
  assert.equal(needsWeight(i), false)
  first.pending = { kg: i.kg, reps: 9, time: 2, poor: false }
  register(first)
  first.end = 3
  d.sessions[first.id] = first
  const again = liveItem(p.items[0], d)
  assert.equal(again.kg, 37.5)
  assert.equal(needsWeight(again), false)
  assert.ok(needsWeight(liveItem(p.items[1], d)))
  assert.ok(needsWeight(liveItem({ ...p.items[0], gear: 'Machine' }, d)))
  i.done = []
  assert.ok(needsWeight(liveItem(p.items[0], d)))
})
test('weight entry accepts decimals in the chosen unit and rejects invalid weights', () => {
  for (const input of ['0', '0,0', '', '-1', '1e2', '40kg', '1.2.3', '1501'])
    assert.equal(parseLoad(input, defaults), null)
  for (const input of ['7,5', '7.5', ' 7,5 ']) assert.equal(parseLoad(input, defaults), 7.5)
  const lb = { ...defaults, unit: 'lb' }
  assert.equal(parseLoad('20', lb), stored(20, lb))
})

test('two blocks for the same exercise in one plan only ask for a starting weight once', () => {
  const d = seed(),
    p = d.templates[0]
  p.items = [p.items[0], { ...p.items[0], kg: 0 }]
  const t = begin(p, d, w, true)
  t.pending = { kg: 22.5, reps: 9, time: 2, poor: false }
  register(t)
  assert.equal(needsWeight(t.items[1]), false)
  assert.equal(t.items[1].kg, 22.5)
})

import { transfer } from '../lib/transfer.ts'
test('board swaps, reorders, copies independently, last move creates rest', () => {
  const p = starter(1, defaults),
    q = starter(2, defaults)
  const a = [p, null, q, null, null, null, null]
  const b = transfer(a, { day: 0 }, 2)
  assert.deepEqual(b[0], q)
  assert.deepEqual(b[2], p)
  const c = transfer(b, { day: 2, idx: 0 }, 2, 1)
  assert.equal(c[2].items[1].id, p.items[0].id)
  const copy = transfer(c, { day: 2, idx: 0 }, 1, undefined, true)
  assert.equal(copy[1].items.length, 1)
  copy[1].items[0].sets = 11
  assert.notEqual(copy[2].items[0].sets, 11)
  assert.equal(transfer(copy, { day: 1, idx: 0 }, 2)[1], null)
})
test('privacy, weekday window and school finish', () => {
  const d = seed()
  ready(d, w)
  const s = { ...defaults, windows: { 0: { school: true, from: '12:00', until: '19:00' } } }
  const events = [{ day: w, id: 'class', start: '15:45', end: '16:55', calendar: 'school' }]
  const r = proposal(
    { events, calendars: [], tasks: [], preferences: {} },
    d,
    w,
    s,
    new Date('2027-01-03T11:00Z'),
  )
  assert.equal(r.added[0].title, 'Gym')
  assert.equal(r.added[0].calendar, 'sport')
  const calendars = [
    { id: 'sport', title: 'Sport', color: '#223344', visible: false, icon: 'work', background: '#22334424' },
  ]
  const named = proposal(
    { events, calendars, tasks: [], preferences: {} },
    d,
    w,
    { ...s, calendarTitle: 'training' },
    new Date('2027-01-03T11:00Z'),
  )
  assert.equal(named.added[0].title, d.templates[0].name)
  assert.deepEqual(named.next.calendars, calendars)
  assert.equal(named.added[0].note, undefined)
  assert.equal(r.added[0].start, '16:55')
  assert.equal(r.added[0].note, undefined)
  assert.equal(slot(events, w, 120, s), undefined)
})
test('timing learns from completed sets, caps outliers and respects overrides', () => {
  const d = seed(),
    p = d.templates[0]
  const start = duration(p, d)
  const a = begin(p, d, w, true)
  a.start = 0
  let time = 0
  for (const x of a.items)
    for (let k = 0; k < x.sets; k++) {
      const started = time + 120000
      time = started + 90000
      x.done.push({ kg: 10, reps: 10, time, started, poor: false })
    }
  a.end = time
  d.sessions[a.id] = a
  assert.ok(duration(p, d) > start)
  assert.equal(duration({ ...p, minutes: 60 }, d), 60)
})
test('settings from two devices merge independent changes and pause for conflicts', () => {
  const a = seed(),
    b = structuredClone(a),
    c = structuredClone(a)
  b.settings.me.theme = 'Donker'
  c.settings.me.auto = true
  const r = reconcile(a, b, c)
  assert.equal(r.data.settings.me.auto, true)
  assert.equal(r.data.settings.me.theme, 'Donker')
  assert.equal(r.conflicts.length, 0)
  c.settings.me.theme = 'Licht'
  assert.ok(reconcile(a, b, c).conflicts.length)
})

test('each movement highlights exactly its main and assisting muscle roles', () => {
  for (const x of catalog) {
    const set = targets(x)
    const keys = [...set.main, ...set.assist]
    assert.ok(set.main.length > 0 && keys.every((key) => muscles[key]), x.name)
    assert.equal(new Set(keys).size, keys.length, x.name)
    const colors = new Set(pose(x, 0.5).parts.map((p) => p.color))
    assert.ok(colors.has(primaryColor), x.name)
    assert.equal(colors.has(helperColor), set.assist.length > 0, x.name)
  }
  assert.ok(searchTerms(catalog.find((x) => x.id === 'kettlebell-rdl')).includes('hamstrings'))
  assert.deepEqual(targets(catalog.find((x) => x.id === 'bankdrukken')).main, ['chest'])
})
test('home plans, substitutions and subsequent weeks respect available equipment', () => {
  const home = catalog.filter((x) => x.home)
  for (const gear of ['Lichaamsgewicht', 'Dumbbells', 'Kettlebell']) {
    assert.ok(home.filter((x) => equipment(x) === gear).length >= 13)
  }
  for (const x of home) {
    for (const y of alternatives(x, catalog)) {
      assert.ok(y.home)
      assert.equal(equipment(x), equipment(y))
    }
  }
  assert.ok(starters.filter(homeStarter).length >= 8)
  starters.forEach((ids, n) => {
    if (!homeStarter(ids)) return
    const plan = starter(n, defaults)
    const gear = equipment(plan.items[0])
    assert.ok(plan.items.every((x) => x.home && equipment(x) === gear))
    assert.ok(plan.items.every((x) => x.body === !needsWeight(x)))
    const d = seed()
    d.templates[0] = plan
    d.settings.me.swap = true
    for (let i = 1; i <= 8; i++)
      assert.ok(generate(d, add(w, 7 * i)).days[0].items.every((x) => x.home && equipment(x) === gear))
  })
})

test('alternating demonstrations return to the same stance with adequate floor clearance', () => {
  for (const x of catalog) {
    const start = pose(x, 0).points
    assert.ok(
      pose(x, 0, true).points.every((p, i) => p.distanceTo(start[i]) < 1),
      x.name,
    )
    for (const side of [true, false]) {
      for (let n = 0; n <= 40; n++) {
        const frame = pose(x, n / 40, side)
        assert.ok(
          frame.points.every((p) => p.y >= 2),
          x.name,
        )
        if (x.id === 'glute-bridge-march') {
          assert.ok(
            [2, 6].every((j) => frame.points[j].y > frame.points[0].y),
            x.name,
          )
        }
        if (x.id === 'mountain-climber') {
          assert.ok(
            [2, 6].every((j) => frame.points[j].y >= 7),
            x.name,
          )
        }
      }
    }
  }
})
