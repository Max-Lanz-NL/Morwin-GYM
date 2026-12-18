import { CalendarStatus } from './calendar-sync'
import { days as weekdays } from '../lib/model'
import { useEffect, useState } from 'react'
import { ChevronRight, Download, RefreshCw, LogOut, Send } from 'lucide-react'
import { currentDevice, subscribe, unsubscribe } from '../lib/push'
import { cloud } from '../lib/cloud'
import { base, days, kg, stored, list, makeItem, ready, type Settings, type Plan } from '../lib/model'
import { overhead } from '../lib/calendar'
import { Variation } from './planning'
import { useApp, Num, Toggle, Dialog } from './ui'
import { download } from './store'
export function Account() {
  const { guest, remove, account, notify } = useApp()
  const [issue, error] = useState(''),
    [login, show] = useState(false),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [busy, wait] = useState(false)
  async function sign(google: boolean) {
    if (!cloud) return
    wait(true)
    error('')
    try {
      const r = google
        ? await cloud.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: location.origin + '/', queryParams: { prompt: 'select_account' } },
          })
        : await cloud.auth.signInWithPassword({ email, password })
      if (r.error) throw r.error
    } catch {
      error('Aanmelden mislukt. Controleer je account en internetverbinding.')
    } finally {
      wait(false)
    }
  }
  return (
    <div className="stack">
      {issue && <p role="alert">{issue}</p>}
      <h3>{guest ? 'Op dit apparaat' : account}</h3>
      {guest ? (
        <>
          <p>
            Lokale trainingen blijven apart van je account. Log vóór je eerste training in om apparaten te
            koppelen.
          </p>
          {cloud ? (
            <>
              <button className="primary" disabled={busy} onClick={() => sign(true)}>
                Doorgaan met Google
              </button>
              <button className="link" onClick={() => show(!login)}>
                Met bestaand e-mailadres inloggen
              </button>
              {login && (
                <form
                  className="stack"
                  onSubmit={(e) => {
                    e.preventDefault()
                    void sign(false)
                  }}
                >
                  <label>
                    E-mailadres
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>
                  <label>
                    Wachtwoord
                    <input
                      type="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                  <button className="secondary" disabled={busy}>
                    Inloggen
                  </button>
                </form>
              )}
            </>
          ) : (
            <small>Supabase is op deze installatie niet ingesteld.</small>
          )}
        </>
      ) : (
        <button className="secondary" onClick={() => remove(true).catch((e) => error(e.message))}>
          <LogOut />
          Uitloggen op dit apparaat
        </button>
      )}
    </div>
  )
}
function PushControl() {
  const { guest } = useApp()
  const [enabled, set] = useState(false),
    [busy, wait] = useState(false),
    [feedback, report] = useState('')
  useEffect(() => {
    currentDevice()
      .then((sub) => set(!!sub))
      .catch(() => {})
  }, [])
  if (guest) return <small>Log in voor pushmeldingen op dit apparaat.</small>
  return (
    <>
      <button
        disabled={busy}
        className="secondary"
        onClick={async () => {
          wait(true)
          report('')
          try {
            if (enabled) await unsubscribe()
            else await subscribe()
            set(!enabled)
            report(
              enabled
                ? 'Pushmeldingen zijn uit.'
                : 'Aangemeld op dit apparaat. Kies hierboven je herinneringen.',
            )
          } catch (e) {
            report((e as Error).message)
          } finally {
            wait(false)
          }
        }}
      >
        {enabled ? 'Push op dit apparaat uitschakelen' : 'Push op dit apparaat inschakelen'}
      </button>
      {feedback && <small role="status">{feedback}</small>}
    </>
  )
}
export function SettingsPage() {
  const { data, s, edit, remove, guest, go, status, sync, notify } = useApp()
  function patch(v: Partial<Settings>) {
    edit((d) => {
      d.settings.me = { ...s, ...v }
    })
  }
  const toggle = (key: keyof Settings, title: string) => (
    <Toggle title={title} value={!!s[key]} on={(v) => patch({ [key]: v })} />
  )
  return (
    <div className="stack">
      <h1>Instellingen</h1>
      <div className="panel">
        <Account />
      </div>
      <details className="panel">
        <summary>Weergave en eenheden</summary>
        <div className="stack">
          <label>
            Thema
            <select value={s.theme} onChange={(e) => patch({ theme: e.target.value })}>
              <option>Systeem</option>
              <option>Licht</option>
              <option>Donker</option>
            </select>
          </label>
          <label>
            Gewicht
            <select value={s.unit} onChange={(e) => patch({ unit: e.target.value })}>
              <option>kg</option>
              <option>lb</option>
            </select>
          </label>
        </div>
      </details>
      <details className="panel">
        <summary>Training en progressie</summary>
        <div className="stack">
          <button className="secondary" onClick={() => go('Planning')}>
            Trainingsdagen wijzigen <ChevronRight />
          </button>
          <Variation />
          <div className="fields">
            <Num title="Rust (sec)" value={s.rest} min={15} max={600} on={(rest) => patch({ rest })} />
            <Num
              title={'Stap (' + s.unit + ')'}
              value={kg(s.step, s)}
              min={0.1}
              max={50}
              step={0.01}
              on={(v) => patch({ step: stored(v, s) })}
            />
          </div>
          <small>
            Standaardwaarden voor nieuwe oefeningen. Bij isolatieoefeningen is de rust 30 seconden korter.
          </small>
          <Num
            title="Vergelijkbare trainingen voor een advies"
            value={s.hits}
            min={2}
            max={10}
            on={(hits) => patch({ hits })}
          />
          {toggle('beep', 'Geluid na rust')}
          {toggle('vibrate', 'Trillen indien ondersteund')}
          {toggle('wake', 'Scherm wakker houden indien mogelijk')}
        </div>
      </details>
      <details className="panel">
        <summary>Morwin Calendar</summary>
        <div className="stack">
          {guest && <small>Log in om je online agenda te gebruiken.</small>}
          {toggle('calendar', 'Beschikbaarheid gebruiken')}
          {s.calendar && (
            <>
              {toggle('auto', 'Automatisch inplannen')}
              <p>
                {s.auto
                  ? 'Gym zoekt ook als de apps gesloten zijn een vrij blok.'
                  : 'Bevestig vrije momenten via Planning.'}{' '}
                De opmaak volgt je agenda Sport.
              </p>
              <label>
                Titel in Calendar
                <select
                  value={s.calendarTitle}
                  onChange={(e) =>
                    patch({ calendarTitle: e.target.value === 'training' ? 'training' : 'gym' })
                  }
                >
                  <option value="gym">Gym</option>
                  <option value="training">Naam van de training</option>
                </select>
              </label>
              <small>
                {s.calendarTitle === 'training'
                  ? 'Bijvoorbeeld Benen & biceps. Alleen de naam en de tijden zijn zichtbaar.'
                  : 'Alleen Gym en de tijden zijn zichtbaar.'}{' '}
                De keuze geldt voor toekomstige automatische blokken en nieuwe handmatige boekingen.
              </small>
            </>
          )}
          <div className="fields">
            <label>
              Vanaf
              <input
                type="time"
                value={s.from}
                onChange={(e) => {
                  if (e.target.value) patch({ from: e.target.value })
                }}
              />
            </label>
            <label>
              Tot
              <input
                type="time"
                value={s.until}
                onChange={(e) => {
                  if (e.target.value) patch({ until: e.target.value })
                }}
              />
            </label>
            {(
              [
                ['there', 'Heenreis'],
                ['before', 'Omkleden vooraf'],
                ['after', 'Omkleden na'],
                ['back', 'Terugreis'],
              ] as const
            ).map(([k, t]) => (
              <Num key={k} title={t + ' (min)'} value={s[k]} max={180} on={(v) => patch({ [k]: v })} />
            ))}
          </div>
          <details className="timeWindows">
            <summary>Voorkeuren per weekdag</summary>
            <p>
              De tijden gelden voor het hele blok. Kies bijvoorbeeld als eindtijd 18.00 uur om voor het eten
              terug te zijn.
            </p>
            {weekdays.map((day, i) => {
              const win = s.windows?.[i]
              const update = (v: Partial<NonNullable<typeof win>> | null) => {
                const windows = { ...s.windows }
                if (!v) delete windows[i]
                else windows[i] = { ...(win || { from: s.from, until: s.until, school: false }), ...v }
                patch({ windows })
              }
              return (
                <div className="dayWindow" key={day}>
                  <Toggle
                    title={day + (win ? '' : ' · standaard')}
                    value={!!win}
                    on={(v) => update(v ? {} : null)}
                  />
                  {win && (
                    <>
                      <div className="fields">
                        <label>
                          Vanaf
                          <input
                            aria-label={day + ' vanaf'}
                            type="time"
                            value={win.from}
                            onChange={(e) => e.target.value && update({ from: e.target.value })}
                          />
                        </label>
                        <label>
                          Tot
                          <input
                            aria-label={day + ' tot'}
                            type="time"
                            value={win.until}
                            onChange={(e) => e.target.value && update({ until: e.target.value })}
                          />
                        </label>
                      </div>
                      <Toggle
                        title="Na de laatste les"
                        value={win.school}
                        on={(school) => update({ school })}
                      />
                      {win.from >= win.until && <b>Kies een latere eindtijd.</b>}
                    </>
                  )}
                </div>
              )
            })}
          </details>
          <CalendarStatus />
          <small>Europe/Amsterdam · {overhead(s)} minuten extra per training</small>
          {s.from >= s.until && <b>Kies een eindtijd na de starttijd.</b>}
          <button className="secondary" onClick={() => go('Planning')}>
            Naar planning
          </button>
          <a href="https://agenda-schoolpulse.vercel.app" target="_blank" rel="noreferrer">
            Open Morwin Calendar ↗
          </a>
        </div>
      </details>
      <details className="panel">
        <summary>Herinneringen</summary>
        <div className="stack">
          {toggle('trainingReminder', 'Training van vandaag')}
          {toggle('weekReminder', 'Volgende week staat klaar')}
          {toggle('weightReminder', 'Wekelijks wegen')}
          <label>
            Weegdag
            <select value={s.weighDay} onChange={(e) => patch({ weighDay: +e.target.value })}>
              {days.map((k, i) => (
                <option key={k} value={i}>
                  {k}
                </option>
              ))}
            </select>
          </label>
          <small>
            Herinneringen staan in de app. Je kunt ook pushmeldingen om 08.00 uur krijgen, op zaterdag voor de
            nieuwe week. Op iPhone open je Gym eerst vanaf je beginscherm. Bezorging hangt af van je apparaat
            en verbinding.
          </small>
          <PushControl />
        </div>
      </details>
      <details className="panel">
        <summary>AI-coach</summary>
        <div className="stack">
          {toggle('coach', 'AI-coach gebruiken')}
          <button className="secondary" onClick={() => go('AI-coach')}>
            Open coach
          </button>
        </div>
      </details>
      <details className="panel">
        <summary>Offline, synchronisatie en privacy</summary>
        <div className="stack">
          <p>
            {status} · Je trainingen worden lokaal in deze browser opgeslagen. Gebruik een eigen apparaat.
          </p>
          {!guest && (
            <>
              {toggle('sync', 'Automatisch synchroniseren')}
              <button className="secondary" disabled={!s.sync} onClick={() => void sync()}>
                <RefreshCw />
                Nu synchroniseren
              </button>
            </>
          )}
          <button className="secondary" onClick={() => download(data)}>
            <Download />
            Exporteer gymgegevens
          </button>
          <button
            className="danger"
            onClick={() => {
              if (
                confirm(
                  'Alle gymgegevens ' +
                    (guest ? 'op dit apparaat' : 'van dit account op alle apparaten') +
                    ' wissen? Je Morwin Calendar en de afspraken daarin blijven staan. Dit kan niet ongedaan worden gemaakt.',
                )
              )
                void remove(false).catch((e) => notify(e.message))
            }}
          >
            Gymgegevens wissen
          </button>
        </div>
      </details>
    </div>
  )
}
export function Coach() {
  const { guest, s, edit, data, notify, w, go } = useApp()
  const [question, input] = useState(''),
    [include, toggle] = useState(false),
    [answer, output] = useState(''),
    [plans, preview] = useState<(Plan | null)[]>(),
    [busy, wait] = useState(false)
  async function ask() {
    if (!cloud || guest) return
    wait(true)
    preview(undefined)
    try {
      const { data: auth } = await cloud.auth.getSession()
      const r = await fetch('/api/coach', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + auth.session?.access_token,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question,
          schedule: include
            ? base(data).map((p) => p?.items.map((i) => [i.name, i.sets, i.lo, i.hi, i.rest]))
            : undefined,
        }),
      })
      const result = await r.json()
      output(result.answer)
      if (r.ok && Array.isArray(result.week) && result.week.length === 7) {
        const week = result.week.map((ids: string[], i: number) => {
          const items = ids
            .map((id) => list(data).find((x) => x.id === id))
            .filter(Boolean)
            .map((x) => makeItem(x!, s))
          return items.length ? { name: 'Training ' + days[i], items, minutes: 0, groups: [] } : null
        })
        if (week.some(Boolean)) preview(week)
      }
    } catch {
      notify('De coach is nu niet bereikbaar.')
    } finally {
      wait(false)
    }
  }
  return (
    <div className="stack">
      <h1>AI-coach</h1>
      <div className="panel stack">
        {!process.env.NEXT_PUBLIC_COACH_AVAILABLE ? (
          <p>Er is nog geen AI-provider ingesteld. Je kunt wel een weekvoorstel maken in Planning.</p>
        ) : guest ? (
          <p>Log eerst in bij Instellingen.</p>
        ) : !s.coach ? (
          <button className="secondary" onClick={() => go('Instellingen')}>
            Coach inschakelen in Instellingen
          </button>
        ) : (
          <>
            <label>
              Je vraag
              <textarea
                placeholder="Bekijk mijn schema of stel een nieuwe week voor…"
                maxLength={1000}
                value={question}
                onChange={(e) => input(e.target.value)}
              />
            </label>
            <Toggle title="Mijn vaste weekrooster meesturen" value={include} on={toggle} />
            <small>
              OpenAI ontvangt je vraag
              {include ? ' en per dag de oefeningen, sets, herhalingsdoelen en rusttijden' : ''}. Laat
              persoonlijke of medische gegevens weg.
            </small>
            <button className="primary" disabled={!question.trim() || busy} onClick={ask}>
              <Send />
              {busy ? 'Even geduld…' : 'Vraag stellen'}
            </button>
            <p style={{ whiteSpace: 'pre-line' }}>{answer}</p>
            {plans && (
              <>
                {plans.map((p, i) => (
                  <div key={i}>
                    <b>{days[i]}</b>
                    <p>{p?.items.map((x) => x.name).join(' · ') || 'Rustdag'}</p>
                  </div>
                ))}
                <button
                  className="secondary"
                  onClick={() => {
                    if (confirm('Je vaste rooster vervangen door dit voorstel?')) {
                      edit((d) => {
                        plans.forEach((p, i) => {
                          if (p) d.templates[i] = p
                          else delete d.templates[i]
                        })
                        d.settings.me = { ...s, anchor: w }
                        ready(d, w, true)
                      })
                      go('Planning')
                    }
                  }}
                >
                  Vast rooster vervangen
                </button>
              </>
            )}
          </>
        )}
        <button className="secondary" onClick={() => go('Planning')}>
          Open planning
        </button>
      </div>
    </div>
  )
}
