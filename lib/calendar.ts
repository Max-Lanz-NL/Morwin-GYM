import { type Data, type Settings, add, forDay, duration, index, today, nowTime } from './model.ts'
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
  const pref = s.windows?.[index(day)]
  const school = pref?.school
    ? Math.max(
        0,
        ...events.filter((e) => e.day === day && e.calendar === 'school').map((e) => minutes(e.end)),
      )
    : 0
  for (
    let m = Math.max(school, earliest, minutes(pref?.from || s.from));
    m + size <= minutes(pref?.until || s.until);
    m++
  ) {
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
      existing = data.events.find(
        (x) =>
          x.id === id ||
          (x.day === day &&
            (x.calendar === 'sport' || x.calendar === 'morwin-gym') &&
            x.id.startsWith('mg-auto-')),
      )
    const len = duration(p, d)
    if (existing) {
      lines[day] =
        'In agenda · ' +
        existing.day +
        ' ' +
        existing.start +
        '–' +
        existing.end +
        (minutes(existing.end) - minutes(existing.start) !== len + overhead(s)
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
      title: s.calendarTitle === 'training' && p.name.trim() ? p.name.trim() : 'Gym',
      start: t.start,
      end: t.end,
      calendar: 'sport',
    }
    lines[day] = t.start + '–' + t.end + ' · trainen vanaf ' + t.train
    added.push(event)
    next.events.push(event)
  }
  if (added.length && !next.calendars.some((c) => c.id === 'sport'))
    next.calendars.push({
      id: 'sport',
      title: 'Sport',
      visible: true,
      color: '#3e9d22',
      background: '#e6f8df',
    })
  return { next, lines, added }
}
