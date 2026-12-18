import { catalog, alternatives, type Exercise } from './catalog.ts'
export const days = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag']
const zone = 'Europe/Amsterdam'
export const today = (d = new Date()) => d.toLocaleDateString('sv-SE', { timeZone: zone })
export const nowTime = (d = new Date()) =>
  d.toLocaleTimeString('nl-NL', { timeZone: zone, hour: '2-digit', minute: '2-digit' })
export const date = (day: string) => new Date(day + 'T12:00:00Z')
export const add = (day: string, n: number) => new Date(+date(day) + n * 86400000).toISOString().slice(0, 10)
export const index = (d: string) => (date(d).getUTCDay() + 6) % 7
export const monday = (d: string) => add(d, -index(d))
export const fmt = (day: string, short = false) =>
  date(day).toLocaleDateString('nl-NL', {
    timeZone: 'UTC',
    day: 'numeric',
    month: short ? 'short' : 'long',
    ...(!short && { weekday: 'long' }),
  })
export const uid = () => crypto.randomUUID()
export const clock = (sec: number) =>
  [Math.floor(sec / 60), sec % 60].map((n) => String(n).padStart(2, '0')).join(':')
export const unique = <T>(a: T[]) => Array.from(new Set(a))
export const defaults = {
  theme: 'Systeem',
  unit: 'kg',
  rest: 90,
  step: 2.5,
  hits: 2,
  order: true,
  swap: false,
  rotate: false,
  beep: true,
  vibrate: true,
  wake: true,
  auto: false,
  calendar: false,
  calendarTitle: 'gym' as 'gym' | 'training',
  windows: {} as Record<string, { from: string; until: string; school: boolean }>,
  from: '16:00',
  until: '22:00',
  before: 5,
  after: 5,
  there: 5,
  back: 5,
  weightReminder: false,
  weekReminder: false,
  trainingReminder: false,
  weighDay: 0,
  coach: false,
  favorites: [] as string[],
  anchor: '',
  sync: true,
}
export type Settings = typeof defaults
export type Item = Exercise & {
  sets: number
  lo: number
  hi: number
  kg: number
  rest: number
  step: number
  fixed: boolean
}
export type Plan = { estimate?: number; name: string; items: Item[]; minutes: number; groups: string[] }
export type Week = { seed?: boolean; days: (Plan | null)[]; pause: boolean; manual?: boolean }
export type Result = { started?: number; kg: number; reps: number; time: number; poor: boolean }
export type LiveItem = Item & {
  weightConfirmed?: boolean
  initialKg?: number
  initialHi?: number
  done: Result[]
  skip: boolean
}
export type Session = {
  id: string
  name: string
  day: string
  planned: boolean
  start: number
  end: number
  items: LiveItem[]
  current: number
  until: number
  pending: Result | null
  expected: number
}
export type Goal = { title: string; kind: string; target: number; year: number; id: string; manual: number }
export type Data = {
  settings: Record<string, Settings>
  templates: Record<string, Plan>
  weeks: Record<string, Week>
  sessions: Record<string, Session>
  measurements: Record<string, { day: string; kg: number }>
  goals: Record<string, Goal>
  exercises: Record<string, Exercise>
  decisions: Record<string, { key: string; kg: number; hi: number }>
}
export const empty = (): Data => ({
  settings: {},
  templates: {},
  weeks: {},
  sessions: {},
  measurements: {},
  goals: {},
  exercises: {},
  decisions: {},
})
export const prefs = (d: Data) => ({ ...defaults, ...d.settings.me })
export const list = (d: Data) => [...catalog, ...Object.values(d.exercises)]
export const history = (d: Data) =>
  Object.values(d.sessions)
    .filter((s) => s.end)
    .sort((a, b) => b.end - a.end)
export const active = (d: Data) => Object.values(d.sessions).find((s) => !s.end)
export const kg = (n: number, s: Settings) => +(n * (s.unit === 'kg' ? 1 : 2.20462262)).toFixed(2)
export const stored = (n: number, s: Settings) => +(n / (s.unit === 'kg' ? 1 : 2.20462262)).toFixed(4)
export const mass = (n: number, s: Settings) => kg(n, s).toLocaleString('nl-NL') + ' ' + s.unit
export const blank = (): Plan => ({ name: '', items: [], minutes: 0, groups: [] })
export const muscles = (p: Plan) =>
  unique([...p.groups, ...p.items.map((x) => x.group)].map((v) => v.trim()).filter(Boolean))
export const makeItem = (x: Exercise, s: Settings): Item => ({
  ...x,
  sets: 3,
  lo: x.type === 'Samengesteld' ? 8 : 10,
  hi: x.type === 'Samengesteld' ? 12 : 15,
  kg: 0,
  rest: x.type === 'Samengesteld' ? s.rest : Math.max(15, s.rest - 30),
  step: s.step,
  fixed: false,
})
// Learn from recent plausible intervals. A manually selected number of minutes always wins.
export function duration(p: Plan, d?: Data) {
  if (p.minutes || !p.items.length) return p.minutes || 0
  if (!d && p.estimate) return p.estimate
  const log = d ? history(d).slice(0, 24) : []
  const smooth = (prior: number, samples: number[]) =>
    (prior * 4 + samples.slice(0, 12).reduce((a, b) => a + b, 0)) / (4 + Math.min(samples.length, 12))
  const transitions: number[] = [],
    elapsed: number[] = []
  const observed = new Map<string, { work: number[]; pause: number[] }>()
  for (const session of log) {
    const events = session.items
      .flatMap((x) => x.done.map((r) => ({ x, r })))
      .sort((a, b) => a.r.time - b.r.time)
    for (const [j, { x, r }] of events.entries()) {
      const list = observed.get(x.id) || { work: [], pause: [] }
      observed.set(x.id, list)
      const prev = events[j - 1]
      const effort = r.started ? (r.time - r.started) / 1000 : 0
      if (effort >= 8 && effort <= 150) list.work.push(effort)
      if (!prev) continue
      const gap = (r.time - prev.r.time) / 1000
      const pause = gap - (effort >= 8 && effort <= 150 ? effort : 45)
      if (pause >= 5 && pause <= 360) {
        if (prev.x === x) list.pause.push(pause - x.rest)
        else transitions.push(pause)
      }
    }
    const sec = (session.end - session.start) / 1000
    if (
      session.items.length === p.items.length &&
      p.items.every((x) => session.items.some((y) => y.id === x.id && y.done.length === x.sets)) &&
      sec > 120 &&
      sec < 14400
    )
      elapsed.push(sec)
  }
  const seconds =
    180 +
    p.items.reduce((n, x) => {
      const seen = observed.get(x.id)
      return (
        n +
        x.sets * smooth(45, seen?.work || []) +
        (x.sets - 1) * Math.max(5, x.rest + smooth(0, seen?.pause || []))
      )
    }, 0) +
    Math.max(0, p.items.length - 1) * smooth(75, transitions)
  return Math.ceil(
    smooth(
      seconds,
      elapsed.filter((t) => t >= 0.5 * seconds && t <= seconds * 1.7),
    ) / 60,
  )
}
// Cache estimates on the actual plan shared with the background scheduler.
export function refreshEstimates(d: Data, from = monday(today())) {
  const plans = new Set([
    ...Object.values(d.templates),
    ...Object.entries(d.weeks)
      .filter(([w]) => w >= from)
      .flatMap(([, w]) => w.days),
  ])
  const memo = new Map<string, number>()
  for (const p of plans)
    if (p) {
      if (p.minutes) {
        delete p.estimate
        continue
      }
      const key = JSON.stringify(p.items.map((x) => [x.id, x.sets, x.rest]))
      const value = memo.get(key) ?? duration(p, d)
      memo.set(key, value)
      p.estimate = value
    }
}
export const starters = [
  ['Full body', 'goblet-squat', 'chest-press', 'seated-cable-row', 'seated-leg-curl', 'dead-bug'],
  ['Borst & triceps', 'bankdrukken', 'incline-dumbbell-press', 'cable-fly', 'triceps-pushdown'],
  ['Rug & biceps', 'lat-pulldown', 'chest-supported-row', 'reverse-pec-deck', 'dumbbell-curl'],
  ['Benen & schouders', 'leg-press', 'seated-leg-curl', 'hip-thrust', 'shoulder-press', 'lateral-raise'],
  ['Zonder materiaal', 'split-squat', 'push-up', 'glute-bridge', 'bird-dog', 'crunch'],
  [
    'Thuis · Benen & billen',
    'air-squat',
    'reverse-lunge',
    'single-leg-glute-bridge',
    'fire-hydrant',
    'calf-raise',
  ],
  ['Thuis · Core', 'dead-bug', 'plank-shoulder-tap', 'heel-slides', 'bird-dog', 'reverse-crunch'],
  [
    'Thuis · Bovenlichaam',
    'knie-push-up',
    'prone-y-raise',
    'smalle-push-up',
    'reverse-snow-angel',
    'arm-reach',
  ],
  [
    'Thuis · Dumbbells',
    'goblet-squat',
    'dumbbell-floor-press',
    'bent-over-dumbbell-row',
    'dumbbell-rdl',
    'standing-dumbbell-press',
  ],
  [
    'Thuis · Benen & biceps',
    'dumbbell-squat',
    'hammer-curl',
    'dumbbell-reverse-lunge',
    'alternating-dumbbell-curl',
    'dumbbell-glute-bridge',
  ],
  [
    'Thuis · Kettlebell full body',
    'kettlebell-goblet-squat',
    'kettlebell-floor-press',
    'kettlebell-row',
    'kettlebell-rdl',
    'suitcase-march',
  ],
  [
    'Thuis · Kettlebell kracht',
    'kettlebell-reverse-lunge',
    'kettlebell-shoulder-press',
    'kettlebell-glute-bridge',
    'kettlebell-curl',
    'goblet-march',
  ],
]
export const homeStarter = (ids: string[]) =>
  ids.slice(1).every((id) => catalog.find((x) => x.id === id)?.home)
export function starter(n: number, s: Settings): Plan {
  let [name, ...ids] = starters[n]
  return {
    ...blank(),
    name,
    items: ids.map((id) =>
      makeItem(
        catalog.find((x) => x.id === id)!,
        s,
      ),
    ),
  }
}
export const base = (d: Data) => days.map((_, i) => d.templates[i] ?? null)
export function generate(d: Data, week: string): Week {
  const s = prefs(d),
    n = Math.max(0, Math.round((+date(week) - +date(s.anchor || week)) / 604800000))
  const plans = structuredClone(base(d))
  if (!n) return { days: plans, pause: false }
  const prev = d.weeks[add(week, -7)]?.days
  if (s.rotate) {
    const pos = plans.flatMap((p, i) => (p && !p.items.some((x) => x.fixed) ? [i] : []))
    const alt = plans.map((p, i) => (pos.includes(i) ? plans[pos[(pos.indexOf(i) + n) % pos.length]] : p))
    const overlap = (a: Plan | null | undefined, b: Plan | null) =>
      a && b && muscles(a).some((g) => muscles(b).includes(g))
    if (!alt.some((p, i) => overlap(i ? alt[i - 1] : prev?.[6], p)) && !overlap(alt[6], plans[0]))
      plans.splice(0, 7, ...alt)
  }
  for (const p of plans) {
    if (!p) continue
    if (s.swap && n % 2) {
      const choices = p.items
        .filter((x) => !x.fixed && x.type !== 'Samengesteld')
        .map((x) => ({
          x,
          options: alternatives(x, list(d)).filter((a) => !p.items.some((y) => y.id === a.id)),
        }))
        .filter((c) => c.options.length)
      const choice = choices[Math.floor(n / 2) % choices.length]
      if (choice) {
        const alt = choice.options[Math.floor(n / 2) % choice.options.length]
        Object.assign(choice.x, alt, { kg: 0, step: s.step })
      }
    }
    if (s.order)
      for (const type of unique(p.items.map((x) => x.type))) {
        const slots = p.items.flatMap((x, i) => (!x.fixed && x.type === type ? [i] : []))
        const original = p.items.slice()
        slots.forEach((v, i) => (p.items[v] = original[slots[(i + n) % slots.length]]))
      }
  }
  return { days: plans, pause: false }
}
export function ready(d: Data, w: string, refresh = false) {
  for (const key of unique([w, add(w, 7), ...Object.keys(d.weeks).filter((k) => refresh && k > w)]).sort())
    if (!d.weeks[key] || (d.weeks[key].seed && !d.weeks[key].manual) || (refresh && !d.weeks[key].manual))
      d.weeks[key] = generate(d, key)
}
export function forDay(d: Data, day: string) {
  const w = d.weeks[monday(day)]
  return w && !w.pause ? w.days[index(day)] : null
}
export function performances(id: string, log: Session[]) {
  return log.flatMap((s) => s.items.filter((i) => i.id === id && i.done.length).map((x) => ({ s, x })))
}
export function recommend(item: Item, d: Data) {
  const log = performances(item.id, history(d)),
    s = prefs(d)
  const last = log[0]?.x
  const actual = last?.done.at(-1)?.kg
  const key = log[0]?.s.id || ''
  const decision = d.decisions[item.id]
  let current = item.kg || actual || 0,
    hi = item.hi
  const samePlan =
    last &&
    last.lo === item.lo &&
    last.sets === item.sets &&
    last.gear === item.gear &&
    (last.initialHi ?? last.hi) === item.hi &&
    (last.initialKg ?? item.kg) === item.kg
  if ((samePlan || item === last) && decision && decision.key === key)
    return { current: decision.kg, hi: decision.hi, next: 0, key }
  if (samePlan && item.body) hi = last.hi
  else if (samePlan && actual && last.kg === actual) current = actual
  const recent = log.slice(0, s.hits)
  const comparable =
    recent.length === s.hits &&
    new Set(recent.map(({ s }) => s.id)).size === s.hits &&
    recent.every(
      ({ x }) =>
        x.sets === item.sets &&
        x.hi === hi &&
        x.lo === item.lo &&
        x.gear === item.gear &&
        x.done.length === x.sets &&
        x.done.every((r) => !r.poor && r.kg === current),
    )
  const win = comparable && recent.every(({ x }) => x.done.every((r) => r.reps >= hi))
  const low = comparable && recent.every(({ x }) => x.done.every((r) => r.reps < item.lo))
  const next = item.body
    ? win && hi < 100
      ? hi + 1
      : 0
    : current
      ? win
        ? current + item.step
        : low
          ? Math.max(0, current - item.step)
          : 0
      : 0
  return { current, hi, next, key }
}
// Actual completed sets count as experience. A template weight is only a suggestion.
export function liveItem(i: Item, d: Data): LiveItem {
  const a = recommend(i, d)
  const previous = performances(i.id, history(d)).find(
    ({ x }) => !x.body && x.gear === i.gear && x.done.some((r) => r.kg > 0),
  )
  return {
    ...i,
    initialKg: i.kg,
    initialHi: i.hi,
    kg: i.body ? 0 : a.current,
    hi: a.hi,
    done: [],
    skip: false,
    weightConfirmed: !!previous || i.body,
  }
}
export function needsWeight(i: LiveItem) {
  return !i.body && (!(i.kg > 0) || (i.weightConfirmed === false && !i.done.length))
}
export function parseLoad(input: string, s: Settings) {
  const v = input.trim()
  if (!/^(?:\d+(?:[.,]\d{1,3})?|[.,]\d{1,3})$/.test(v)) return null
  const val = stored(Number(v.replace(',', '.')), s)
  return val > 0 && val <= 1500 ? val : null
}
export function begin(p: Plan, d: Data, day: string, planned: boolean): Session {
  return {
    id: uid(),
    day,
    planned,
    start: Date.now(),
    end: 0,
    current: 0,
    until: 0,
    pending: null,
    name: p.name,
    expected: duration(p, d),
    items: p.items.map((i) => liveItem(i, d)),
  }
}
export function register(s: Session) {
  const i = s.items[s.current]
  if (!s.pending || i.done.length >= i.sets || s.end) return
  i.done.push(s.pending)
  i.weightConfirmed = true
  i.kg = s.pending.kg
  // The same movement can occur twice in a custom workout.
  for (const other of s.items) {
    if (other.id === i.id && other.gear === i.gear && needsWeight(other) && i.kg > 0) {
      other.kg = other.kg || i.kg
      other.weightConfirmed = true
    }
  }
  s.pending = null
}
export function records(s: Session, log: Session[]) {
  return s.items.flatMap((i) => {
    const earlier = performances(
      i.id,
      log.filter((t) => t.end < s.end),
    )
      .flatMap((a) => a.x.done)
      .filter((r) => r.reps && !r.poor)
    const ok = i.done.filter((r) => r.reps && !r.poor)
    const top = Math.max(...ok.map((r) => r.kg))
    const out: string[] = []
    if (earlier.length && top > Math.max(...earlier.map((r) => r.kg))) out.push(i.name + ' · zwaarste set')
    if (
      unique(ok.map((r) => r.kg)).some(
        (k) =>
          earlier.some((r) => r.kg === k) &&
          Math.max(...ok.filter((r) => r.kg === k).map((r) => r.reps)) >
            Math.max(...earlier.filter((r) => r.kg === k).map((r) => r.reps)),
      )
    )
      out.push(i.name + ' · meer herhalingen')
    return out
  })
}
export function weekly(d: Data, w: string) {
  const plans = d.weeks[w],
    log = history(d).filter((s) => monday(s.day) === w),
    planned = plans && !plans.pause ? plans.days.flatMap((p, i) => (p ? [add(w, i)] : [])) : []
  const completed = planned.filter((day) =>
    log.some((s) => s.day === day && s.planned && s.items.every((i) => i.done.length === i.sets)),
  ).length
  return { log, planned, completed }
}
export function streak(d: Data, w: string) {
  let count = 0
  for (const key of Object.keys(d.weeks)
    .filter((k) => k <= w)
    .sort()
    .reverse()) {
    const { planned, completed } = weekly(d, key)
    if (!planned.length) continue
    if (completed === planned.length) count++
    else if (key !== w) break
  }
  return count
}
