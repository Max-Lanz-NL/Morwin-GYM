'use client'
import { useEffect, useRef, useState } from 'react'
import {
  ChartNoAxesCombined,
  House,
  Dumbbell,
  CalendarDays,
  Settings,
  BookOpen,
  Target,
  MessagesSquare,
  CloudOff,
  ChevronRight,
  Menu,
  UserRound,
  Bell,
  Sun,
  Moon,
} from 'lucide-react'
import { MorwinMark } from './mark'
import { cloud } from '../lib/cloud'
import {
  today,
  monday,
  active,
  begin,
  prefs,
  add,
  index,
  forDay,
  history,
  ready,
  recommend,
  type Plan,
} from '../lib/model'
import { useGym, download } from './store'
import { Context, Dialog } from './ui'
import { Home, Training, Planning, calendarWeek } from './planning'
import { Library } from './library'
import { Progress, Summary, Goals, Advice } from './progress'
import { Live } from './live'
import { Account, SettingsPage, Coach } from './settings'
import { minutes, time } from '../lib/calendar'
const main = [
  ['Home', House],
  ['Training', Dumbbell],
  ['Planning', CalendarDays],
  ['Progressie', ChartNoAxesCombined],
] as const
const other = [
  ['Oefeningen', BookOpen],
  ['Doelen', Target],
  ['AI-coach', MessagesSquare],
  ['Instellingen', Settings],
] as const
function Brand() {
  return (
    <div className="brand">
      <MorwinMark width={37} height={29} />
      <span>
        Morwin <strong>Gym</strong>
      </span>
    </div>
  )
}
function Loading() {
  return (
    <div className="loading">
      <Brand />
      <p>Trainingen laden…</p>
    </div>
  )
}
export default function Page() {
  const [user, set] = useState<{ id: string; email: string }>()
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production')
      navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {})
    const device = { id: 'device', email: 'Lokaal profiel' }
    if (!cloud) {
      set(device)
      return
    }
    const { data } = cloud.auth.onAuthStateChange((_, session) => {
      set(session ? { id: session.user.id, email: session.user.email || 'Mijn account' } : device)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  return user ? <Gym key={user.id} id={user.id} account={user.email} /> : <Loading />
}
function Gym({ id, account }: { id: string; account: string }) {
  const store = useGym(id),
    { edit, data, status, guest, conflict } = store
  const [day, date] = useState(() => today()),
    [page, set] = useState('Home'),
    [param, pass] = useState(''),
    [modal, show] = useState(''),
    [msg, message] = useState(''),
    [candidate, review] = useState<{ p: Plan; planned: boolean }>(),
    [bookings, book] = useState<Record<string, string>>({})
  const timer = useRef(0),
    w = monday(day),
    s = data ? prefs(data) : null,
    t = data && active(data)
  function notify(m: string) {
    message(m)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => message(''), 5000)
  }
  function go(name: string, day = '') {
    set(name)
    pass(day)
    show('')
    window.scrollTo(0, 0)
  }
  function launch(p: Plan, planned = false) {
    if (!data || !p.items.length) return
    const session = begin(p, data, day, planned)
    edit((d) => {
      if (!active(d)) d.sessions[session.id] = session
    })
    review(undefined)
    go('Live')
  }
  function start(p: Plan, planned = false) {
    if (!data) return
    if (t) {
      go('Live')
      notify('Je hebt nog een actieve training.')
      return
    }
    if (p.items.some((i) => recommend(i, data).next)) review({ p, planned })
    else launch(p, planned)
  }
  useEffect(() => {
    const refresh = () => date(today())
    const id = setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    if (location.search.includes('error=') || location.hash.includes('error='))
      notify('Inloggen niet gelukt. Probeer het opnieuw.')
    return () => {
      clearInterval(id)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    function render() {
      document.documentElement.classList.toggle(
        'dark',
        s?.theme === 'Donker' || (s?.theme !== 'Licht' && mq.matches),
      )
    }
    render()
    mq.addEventListener('change', render)
    return () => mq.removeEventListener('change', render)
  }, [s?.theme])
  useEffect(() => {
    if (data && !conflict && (!data.weeks[w] || !data.weeks[add(w, 7)])) edit((d) => ready(d, w))
  }, [w, !!data, conflict, !!data?.weeks[w], !!data?.weeks[add(w, 7)]])
  const calendarKey = JSON.stringify([
    data?.weeks[w],
    data?.weeks[add(w, 7)],
    s?.calendar,
    s?.auto,
    s?.from,
    s?.until,
    s?.there,
    s?.before,
    s?.after,
    s?.back,
  ])
  useEffect(() => {
    if (
      !data ||
      !s ||
      !s.calendar ||
      guest ||
      status !== 'Gesynchroniseerd' ||
      page !== 'Home' ||
      !data.weeks[w] ||
      conflict
    ) {
      if (!s?.calendar) book({})
      return
    }
    let stop = false
    const refresh = async () => {
      try {
        const times: Record<string, string> = {}
        for (const k of [w, add(w, 7)]) {
          if (stop) return
          if ((await cloud?.auth.getSession())?.data.session?.user.id !== id || stop) return
          const r = await calendarWeek(data, k, s.auto)
          for (const e of r.next.events)
            if (e.id.startsWith('morwin-gym-') && (s.auto || !r.added.includes(e)))
              times[e.day] =
                'Trainen om ' +
                time(minutes(e.start) + s.there + s.before) +
                ' · blok ' +
                e.start +
                '–' +
                e.end
          if (s.auto && !stop)
            for (const [date, line] of Object.entries(r.lines))
              if (line.startsWith('Geen')) times[date] = line
          if (!s.auto) break
        }
        if (!stop) book(times)
      } catch (e) {
        if (!stop) notify((e as Error).message)
      }
    }
    const tid = setTimeout(refresh, 500)
    return () => {
      clearTimeout(tid)
      stop = true
    }
  }, [calendarKey, status, page, day, conflict])
  const reminders: string[] = []
  if (data && s) {
    const plan = forDay(data, day)
    if (s.trainingReminder && plan && !history(data).some((x) => x.planned && x.day === day))
      reminders.push('Vandaag · ' + plan.name)
    if (s.weekReminder && data.weeks[add(w, 7)] && index(day) === 5)
      reminders.push('Je volgende trainingsweek staat klaar.')
    if (
      s.weightReminder &&
      index(day) === s.weighDay &&
      !Object.values(data.measurements).some((r) => r.day === day)
    )
      reminders.push('Tijd voor je wekelijkse weegmoment.')
  }
  useEffect(() => {
    if (!reminders.length || page === 'Live') return
    const key = 'gym-reminder-' + id
    if (localStorage.getItem(key) === day) return
    localStorage.setItem(key, day)
    notify(reminders.join(' · '))
  }, [day, reminders.join(), page])
  if (!data || !s)
    return store.storageError ? (
      <p>Lokale opslag niet beschikbaar. Geef je browser toegang tot opslag en herlaad de pagina.</p>
    ) : (
      <Loading />
    )
  function theme() {
    edit((d) => {
      d.settings.me = {
        ...prefs(d),
        theme: document.documentElement.classList.contains('dark') ? 'Licht' : 'Donker',
      }
    })
  }
  const buttons = (items: typeof main | typeof other) =>
    items.map(([name, Icon]) => (
      <button key={name} aria-current={page === name ? 'page' : undefined} onClick={() => go(name)}>
        <Icon />
        {name}
      </button>
    ))
  return (
    <Context.Provider value={{ ...store, data, go, account, start, day, w, s, notify, bookings }}>
      {page === 'Live' && t ? (
        <Live session={t} leave={() => go('Home')} summary={(id) => go('Samenvatting', id)} />
      ) : (
        <>
          <aside>
            <Brand />
            <nav>{buttons(main)}</nav>
            <div className="sideLabel">Beheer</div>
            <nav>{buttons(other)}</nav>
            <button className="profile" onClick={() => show('account')}>
              <span className="tile">
                <UserRound />
              </span>
              <span className="grow">
                <b>{guest ? 'Inloggen' : account}</b>
                <small>{status}</small>
              </span>
              <ChevronRight size={17} />
            </button>
          </aside>
          <div className="shell">
            <header>
              <Brand />
              <span className="crumb">
                Morwin Gym <ChevronRight size={15} />
                <b>{page}</b>
              </span>
              <div className="inline">
                <button className="icon" aria-label="Thema wisselen" onClick={theme}>
                  <Moon className="whenLight" />
                  <Sun className="whenDark" />
                </button>
                <button className="icon" aria-label="Herinneringen" onClick={() => show('bell')}>
                  <Bell />
                  {!!reminders.length && <i className="redDot" />}
                </button>
                <button className="icon mobile" aria-label="Menu" onClick={() => show('menu')}>
                  <Menu />
                </button>
              </div>
            </header>
            <main className={page === 'Planning' ? 'wide' : ''}>
              {!guest && status !== 'Gesynchroniseerd' && (
                <small className="inline">
                  <CloudOff size={16} />
                  {status}
                </small>
              )}
              {page === 'Training' ? (
                <Training />
              ) : page === 'Planning' ? (
                <Planning initial={param} />
              ) : page === 'Progressie' ? (
                <Progress initial={param} />
              ) : page === 'Oefeningen' ? (
                <div className="stack">
                  <h1>Oefeningen</h1>
                  <Library />
                </div>
              ) : page === 'Doelen' ? (
                <Goals />
              ) : page === 'AI-coach' ? (
                <Coach />
              ) : page === 'Instellingen' ? (
                <SettingsPage />
              ) : page === 'Samenvatting' && data.sessions[param] ? (
                <Summary t={data.sessions[param]} />
              ) : (
                <Home key={day} />
              )}
            </main>
          </div>
          <nav className="bottom">{buttons(main)}</nav>
        </>
      )}
      {modal === 'menu' && (
        <Dialog title="Meer" close={() => show('')}>
          <nav>{buttons(other)}</nav>
          <button className="secondary" onClick={() => show('account')}>
            <UserRound />
            {guest ? 'Inloggen' : account}
          </button>
          <small>{status}</small>
        </Dialog>
      )}
      {modal === 'account' && (
        <Dialog title="Morwin-account" close={() => show('')}>
          <Account />
        </Dialog>
      )}
      {modal === 'bell' && (
        <Dialog title="Herinneringen" close={() => show('')}>
          {reminders.length ? (
            reminders.map((x) => <p key={x}>{x}</p>)
          ) : (
            <p>Geen herinneringen voor vandaag.</p>
          )}
          <button className="secondary" onClick={() => go('Instellingen')}>
            Instellingen
          </button>
        </Dialog>
      )}
      {candidate && (
        <Dialog title="Advies voor vandaag" close={() => review(undefined)}>
          {candidate.p.items.map((i) => (
            <Advice i={i} key={i.id} />
          ))}
          <button className="primary" onClick={() => launch(candidate.p, candidate.planned)}>
            Start training
          </button>
        </Dialog>
      )}
      {conflict && (
        <Dialog title="Synchronisatie controleren">
          <p>
            {conflict === 'reset'
              ? 'De online gegevens zijn gewist. Exporteer eventuele lokale wijzigingen voordat je verdergaat.'
              : 'Op twee apparaten is hetzelfde onderdeel aangepast. Kies welke versie je wilt bewaren voor de conflicterende onderdelen.'}
          </p>
          <button className="secondary" onClick={() => download(data)}>
            Exporteer lokale versie
          </button>
          <button className="primary" onClick={() => store.sync('remote')}>
            Online versie gebruiken
          </button>
          {conflict !== 'reset' && (
            <button className="secondary" onClick={() => store.sync('local')}>
              Lokale versie gebruiken
            </button>
          )}
        </Dialog>
      )}
      {(msg || store.storageError) && (
        <div className="toast" role="status">
          {store.storageError ? 'Opslag mislukt. Houd de app open en exporteer je gegevens.' : msg}
        </div>
      )}
    </Context.Provider>
  )
}
