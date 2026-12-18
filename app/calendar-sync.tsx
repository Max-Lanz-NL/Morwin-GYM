import { useEffect, useState } from 'react'
import { cloud } from '../lib/cloud'
import { useApp } from './ui'
import type { Settings } from '../lib/model'
export function useCalendar(
  id: string,
  s: Settings | null,
  status: string,
  revision: number | undefined,
  conflict: string,
  day: string,
  sync: () => Promise<void>,
) {
  const [report, set] = useState<{ lines: Record<string, string>; syncedAt?: string }>({ lines: {} })
  const [state, show] = useState(''),
    [request, ask] = useState(0)
  const enabled = id !== 'device' && !!s?.calendar
  const waiting = 'Wordt gesynchroniseerd…'
  const failed = 'Synchronisatie mislukt'
  useEffect(() => {
    if (!enabled) {
      set({ lines: {} })
      show('')
      return
    }
    if (conflict || status !== 'Gesynchroniseerd') {
      show(
        conflict
          ? 'Los eerst het synchronisatieconflict op'
          : status.startsWith('Offline') || status.startsWith('Sync mislukt')
            ? failed
            : status === 'Sync uit'
              ? 'Synchronisatie uit'
              : waiting,
      )
      return
    }
    let cancelled = false,
      running = false
    async function load() {
      if (!cloud || running || cancelled || document.hidden) return
      running = true
      try {
        if (!navigator.onLine || (await cloud.auth.getSession()).data.session?.user.id !== id) throw Error()
        const { data, error } = await cloud.rpc('gym_calendar_sync').abortSignal(AbortSignal.timeout(14000))
        if (error || !data?.lines) throw Error()
        if (!cancelled) {
          set(data)
          show('')
        }
      } catch {
        if (!cancelled) show(failed)
      } finally {
        running = false
      }
    }
    show(waiting)
    const start = setTimeout(load, 350),
      timer = setInterval(load, 30000)
    document.addEventListener('visibilitychange', load)
    window.addEventListener('online', load)
    return () => {
      cancelled = true
      clearTimeout(start)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', load)
      window.removeEventListener('online', load)
    }
  }, [id, enabled, status, revision, conflict, day, request])
  return {
    bookings: state ? {} : report.lines,
    calendarStatus: state,
    lastCalendar: report.syncedAt
      ? new Date(report.syncedAt).toLocaleString('nl-NL', {
          timeZone: 'Europe/Amsterdam',
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '',
    retryCalendar: () => {
      show(waiting)
      void sync().finally(() => ask((n) => n + 1))
    },
  }
}
export function CalendarStatus() {
  const { guest, s, calendarStatus: status, lastCalendar, retryCalendar } = useApp()
  if (guest || !s.calendar) return null
  return (
    <div className="calendarStatus">
      <div>
        <b>Morwin Calendar</b>
        <small aria-live="polite">
          {status || (s.auto ? 'Automatisch plannen aan' : 'Handmatig plannen')}
          {lastCalendar ? ' · Laatste synchronisatie ' + lastCalendar : ''}
        </small>
      </div>
      <button className="secondary" disabled={status.startsWith('Wordt')} onClick={retryCalendar}>
        Nu synchroniseren
      </button>
    </div>
  )
}
