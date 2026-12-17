import { type Data, type Settings, add, forDay, duration, today, nowTime } from './model.ts'
export type Event = {
  day: string
  start: string
  end: string
  id: string
  title: string
  calendar: string
  note?: string
}
export type Workspace = {
  events: Event[]
  calendars: {
    id: string
    title: string
    color: string
    visible: boolean
    background: string
    icon?: string
  }[]
  tasks: unknown[]
  preferences: unknown
}
export const minutes = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3, 5))
export const time = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')
export const overhead = (s: Settings) => s.there + s.before + s.after + s.back
export function slot(events: Event[], day: string, len: number, s: Settings, earliest = 0) {
  const size = len + overhead(s)
  for (let m = Math.max(earliest, minutes(s.from)); m + size <= minutes(s.until); m++) {
    if (!events.some((e) => day === e.day && m < minutes(e.end) && m + size > minutes(e.start)))
      return { start: time(m), train: time(m + s.there + s.before), end: time(m + size) }
  }
}
export function proposal(data: Workspace, d: Data, w: string, s: Settings, now = new Date()) {
  if (
    !Array.isArray(data.events) ||
    !Array.isArray(data.calendars) ||
    !Array.isArray(data.tasks) ||
    !data.preferences
  )
    throw Error('Open eerst Morwin Calendar en sla je agenda op.')
  const next = structuredClone(data),
    lines: Record<string, string> = {},
    added: Event[] = []
  for (let i = 0; i < 7; i++) {
    const day = add(w, i),
      p = forDay(d, day)
    if (!p || day < today(now)) continue
    const id = 'morwin-gym-' + day,
      existing = data.events.find((x) => x.id === id)
    const len = duration(p)
    if (existing) {
      lines[day] =
        'In agenda · ' +
        existing.day +
        ' ' +
        existing.start +
        '–' +
        existing.end +
        (existing.title !== p.name || minutes(existing.end) - minutes(existing.start) !== len + overhead(s)
          ? ' · controleer wijziging in Calendar'
          : '')
      continue
    }
    const t = slot(
      next.events,
      day,
      len,
      s,
      day === today(now) ? Math.ceil((minutes(nowTime(now)) + 1) / 5) * 5 : 0,
    )
    if (!t) {
      lines[day] = 'Geen vrij blok van ' + (len + overhead(s)) + ' min'
      continue
    }
    const event = {
      day,
      id,
      title: p.name,
      start: t.start,
      end: t.end,
      calendar: 'morwin-gym',
      note: 'Morwin Gym · training ' + t.train + '–' + time(minutes(t.train) + len) + ' · planning ' + day,
    }
    lines[day] = t.start + '–' + t.end + ' · trainen vanaf ' + t.train
    added.push(event)
    next.events.push(event)
  }
  if (added.length && !next.calendars.some((c) => c.id === 'morwin-gym'))
    next.calendars.push({
      id: 'morwin-gym',
      title: 'Morwin Gym',
      icon: 'sport',
      visible: true,
      color: '#DC2626',
      background: '#fee2e2',
    })
  return { next, lines, added }
}
