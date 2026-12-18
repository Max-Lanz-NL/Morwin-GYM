import { Board } from './board'
import { CalendarStatus } from './calendar-sync'
import { DemoButton } from './exercise-demo'
import { equal } from '../lib/merge'
import { useEffect, useState, useRef } from 'react'
import {
  ArrowRight,
  CalendarCheck,
  ChevronRight,
  Clock3,
  Plus,
  Play,
  SquarePen,
  Settings2,
  Sparkles,
  Dumbbell,
  House,
  CalendarDays,
} from 'lucide-react'
import {
  add,
  active,
  base,
  blank,
  days,
  duration,
  fmt,
  forDay,
  generate,
  index,
  list,
  makeItem,
  monday,
  muscles,
  prefs,
  ready,
  starter,
  starters,
  homeStarter,
  uid,
  history,
  type Plan,
  type Data,
  type Week,
} from '../lib/model'
import { equipment } from '../lib/catalog'
import { cloud } from '../lib/cloud'
import { proposal, overhead, minutes, time, type Workspace } from '../lib/calendar'
import { Dialog, PlanInfo, PlanRow, Start, Toggle, useApp, WeekNav, WeekStrip } from './ui'
import { Editor, prescription } from './library'
export function Variation() {
  const { edit, s, w } = useApp()
  return (
    <>
      {(
        [
          ['order', 'Volgorde afwisselen'],
          ['swap', 'Een alternatief inzetten'],
          ['rotate', 'Trainingsdagen wisselen'],
        ] as const
      ).map(([k, name]) => (
        <Toggle
          key={k}
          title={name}
          value={s[k]}
          on={(v) =>
            edit((d) => {
              d.settings.me = { ...s, [k]: v }
              ready(d, w, true)
            })
          }
        />
      ))}
      <small>Vastgezette oefeningen blijven staan. Zelf aangepaste weken blijven bewaard.</small>
    </>
  )
}
export function Home() {
  const { data, s, go, day, w, start, bookings, calendarStatus } = useApp()
  const [chosen, select] = useState(day),
    [picker, pick] = useState<Plan>()
  const t = active(data),
    p = forDay(data, chosen),
    fresh = !base(data).some(Boolean) && !p && !data.weeks[w]?.pause,
    logged = history(data).find((x) => x.day === chosen && x.planned)
  const today = day === chosen
  return (
    <div className="stack home">
      <div className="row heading">
        <div>
          <h1>{today ? 'Vandaag' : days[index(chosen)]}</h1>
          <p>{fmt(chosen)}</p>
        </div>
        <button className="icon outline" aria-label="Weekplanning" onClick={() => go('Planning', chosen)}>
          <CalendarDays />
        </button>
      </div>
      <WeekStrip week={w} chosen={chosen} select={select} />
      <div className="hero">
        <div className="heroCopy">
          <span className="eyebrow">
            <i />
            {t ? 'Bezig' : logged ? 'Afgerond' : fresh ? 'Aan de slag' : p ? 'Gepland' : 'Herstel'}
          </span>
          <h2>{t?.name || logged?.name || p?.name || (fresh ? 'Je eerste training' : 'Rustdag')}</h2>
          {t ? (
            <p>
              {t.items[t.current].name} · set{' '}
              {Math.min(t.items[t.current].sets, t.items[t.current].done.length + 1)}
            </p>
          ) : logged ? (
            <p>
              {logged.items.reduce((a, x) => a + x.done.length, 0)} sets ·{' '}
              {Math.ceil((logged.end - logged.start) / 60000)} min
            </p>
          ) : p ? (
            <>
              <PlanInfo p={p} />
              {(bookings[chosen] || calendarStatus) && <small>{bookings[chosen] || calendarStatus}</small>}
            </>
          ) : (
            <p>
              {fresh
                ? 'Kies hieronder een training of stel zelf je schema samen.'
                : 'Er staat geen training gepland.'}
            </p>
          )}
          {t ? (
            <button className="primary big" onClick={() => go('Live')}>
              <Play fill="currentColor" />
              Training hervatten
            </button>
          ) : logged ? (
            <button className="primary big" onClick={() => go('Progressie')}>
              Bekijk progressie
              <ArrowRight />
            </button>
          ) : p ? (
            <Start p={p} planned={today} label={today ? 'Start training' : 'Start als extra'} />
          ) : (
            <button className="primary big" onClick={() => go(fresh ? 'Planning' : 'Training', chosen)}>
              {fresh ? <CalendarDays /> : <Plus />}
              {fresh ? 'Maak je schema' : 'Extra training'}
            </button>
          )}
        </div>
      </div>
      <div className="row">
        <h2>{p && !t ? 'Oefeningen' : t ? 'Jouw training' : 'Snel starten'}</h2>
        <button className="link" onClick={() => go(p ? 'Planning' : 'Training', chosen)}>
          {p ? 'Aanpassen' : 'Alle trainingen'} <ChevronRight size={16} />
        </button>
      </div>
      <div className="panel rows">
        {t || p
          ? (t || p)!.items.map((x, i) => (
              <div className="row" key={i}>
                <span className="number">{String(i + 1).padStart(2, '0')}</span>
                <div className="grow">
                  <b>{x.name}</b>
                  <small>{prescription(x)}</small>
                </div>
                <DemoButton exercise={x} />
              </div>
            ))
          : [0, 1, 2].map((n) => (
              <PlanRow
                key={n}
                p={starter(n, s)}
                click={() => pick(starter(n, s))}
                extra={<Play size={19} />}
              />
            ))}
      </div>
      {picker && <Preview p={picker} close={() => pick(undefined)} />}
    </div>
  )
}
function Preview({ p, close }: { p: Plan; close: () => void }) {
  const { start } = useApp()
  return (
    <Dialog title={p.name} close={close}>
      <PlanInfo p={p} />
      {p.items.map((x, n) => (
        <div key={n} className="row">
          <div>
            <b>{x.name}</b>
            <small>{prescription(x)}</small>
          </div>
          <DemoButton exercise={x} />
        </div>
      ))}
      <button className="primary big" onClick={() => start(p)}>
        <Play />
        Start training
      </button>
      <small>Extra training · je vaste rooster blijft gelijk.</small>
    </Dialog>
  )
}
export function Training() {
  const { data, go, s, start, edit, notify, w } = useApp()
  const homeSection = useRef<HTMLHeadingElement>(null)
  const [savedId, remember] = useState('')
  const [p, set] = useState<Plan>(),
    [preview, pick] = useState<Plan>()
  return (
    <div className="stack">
      <h1>Training</h1>
      {active(data) && (
        <button className="primary big" onClick={() => go('Live')}>
          Training hervatten
        </button>
      )}
      <button
        className="secondary big"
        onClick={() => {
          remember('')
          set({ ...blank(), name: 'Vrije training' })
        }}
      >
        <Plus />
        Vrije training maken
      </button>
      <button
        className="secondary"
        onClick={() => {
          homeSection.current?.focus({ preventScroll: true })
          homeSection.current?.scrollIntoView({ block: 'start' })
        }}
      >
        <House /> Thuis trainen
      </button>
      <button className="secondary" onClick={() => go('Oefeningen')}>
        <Dumbbell />
        Oefeningenbibliotheek
      </button>
      {Object.keys(data.templates).length > 0 && (
        <>
          <h2>Mijn trainingen</h2>
          <div className="panel rows">
            {Object.entries(data.templates).map(([k, v]) => (
              <div key={k} className="row">
                <PlanRow p={v} click={() => pick(v)} />
                <button
                  className="icon"
                  aria-label="Training bewerken"
                  onClick={() => (k.length === 1 ? go('Planning', add(w, +k)) : (remember(k), set(v)))}
                >
                  <SquarePen />
                </button>
                {k.length > 1 && (
                  <button
                    className="link"
                    onClick={() => {
                      if (confirm('Opgeslagen training verwijderen?'))
                        edit((d) => {
                          delete d.templates[k]
                        })
                    }}
                  >
                    Wis
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      )}
      {Object.entries(data.weeks)
        .filter(([k, a]) => k >= w && a.manual && !a.pause && a.days.some(Boolean))
        .map(([k, a]) => (
          <div key={k} className="stack">
            <h2>Losse dagen vanaf {fmt(k, true)}</h2>
            <div className="panel rows">
              {a.days.map(
                (p, n) =>
                  p && (
                    <PlanRow
                      key={n}
                      p={p}
                      click={() => pick(p)}
                      extra={<strong>{fmt(add(k, n), true)}</strong>}
                    />
                  ),
              )}
            </div>
          </div>
        ))}
      {[false, true].map((home) => (
        <div className="stack" key={String(home)}>
          {home ? (
            <h2 ref={homeSection} className="homeHeading" tabIndex={-1}>
              Thuis trainen
            </h2>
          ) : (
            <h2>Kies een training</h2>
          )}
          <div className="panel rows">
            {starters.map((ids, n) => {
              if (homeStarter(ids) !== home) return null
              const plan = starter(n, s)
              return (
                <PlanRow
                  key={ids[0]}
                  p={plan}
                  material={home ? equipment(plan.items[0]) : undefined}
                  click={() => pick(plan)}
                />
              )
            })}
          </div>
        </div>
      ))}
      {preview && <Preview p={preview} close={() => pick(undefined)} />}
      {p && (
        <Dialog title="Vrije training" close={() => set(undefined)}>
          <Editor plan={p} set={set} />
          <button className="primary" disabled={!p.name.trim() || !p.items.length} onClick={() => start(p)}>
            Start training
          </button>
          <button
            className="secondary"
            disabled={!p.name.trim() || !p.items.length}
            onClick={() => {
              const key = savedId || uid()
              edit((d) => {
                d.templates[key] = p
              })
              set(undefined)
              notify('Training bewaard')
            }}
          >
            Bewaar als training
          </button>
        </Dialog>
      )}
    </div>
  )
}
export async function calendarWeek(
  d: Data,
  week: string,
  commit = false,
  expected?: { revision: number; added: Workspace['events'] },
) {
  if (!cloud) throw Error('Geen verbinding met Morwin Calendar.')
  const user = (await cloud.auth.getUser()).data.user
  if (!user) throw Error('Log in met je Morwin-account.')
  const r = await cloud.from('workspaces').select('data,revision').eq('user_id', user.id).maybeSingle()
  if (r.error || !r.data) throw Error('Open eerst Morwin Calendar en sla je agenda op.')
  if (expected !== undefined && expected.revision !== r.data.revision)
    throw Error('Je agenda is gewijzigd. Zoek opnieuw een vrij moment.')
  const plan = proposal(r.data.data as Workspace, d, week, prefs(d))
  if (expected && JSON.stringify(expected.added) !== JSON.stringify(plan.added))
    throw Error('Het beschikbare tijdstip is gewijzigd. Controleer de nieuwe tijden.')
  if (commit && plan.added.length) {
    const res = await cloud
      .from('workspaces')
      .update({ data: plan.next })
      .eq('user_id', user.id)
      .eq('revision', r.data.revision)
      .select('revision')
      .maybeSingle()
    if (res.error || !res.data) throw Error('Agenda gewijzigd of niet bereikbaar. Zoek opnieuw.')
  }
  return { ...plan, revision: r.data.revision }
}
export function Planning({ initial }: { initial: string }) {
  const { data, s, day, w, go, edit, notify, guest, bookings, calendarStatus, retryCalendar, status } =
    useApp()
  const [k, choose] = useState(initial || day),
    [draft, set] = useState<Plan>(),
    [mode, scope] = useState(true),
    [suggest, show] = useState(false),
    [tune, toggle] = useState(false)
  const [proposal, display] = useState<Awaited<ReturnType<typeof calendarWeek>>>(),
    [busy, wait] = useState(false)
  const week = monday(k),
    i = index(k),
    selected = data.weeks[week] || generate(data, week),
    p = selected.days[i],
    later = week >= w
  const source = useRef<{ date: string; plan: Plan | null; template?: Plan } | undefined>(undefined)
  useEffect(() => {
    if (!draft) source.current = undefined
    else if (!source.current || source.current.date !== k)
      source.current = { date: k, plan: p, template: data.templates[i] }
  }, [!!draft, k])
  function select(v: string) {
    choose(v)
    set(undefined)
    display(undefined)
  }
  useEffect(() => {
    const id = sessionStorage.getItem('gym-add')
    sessionStorage.removeItem('gym-add')
    const x = list(data).find((y) => y.id === id)
    if (x) set({ ...(p || blank()), items: [...(p?.items || []), makeItem(x, s)] })
  }, [])
  function save(value: Plan | null) {
    if (
      source.current &&
      (!equal(source.current.plan, p) || (mode && !equal(source.current.template, data.templates[i])))
    ) {
      if (
        !confirm(
          'Dit schema is intussen op een ander apparaat gewijzigd. Wil je jouw bewerking toch opslaan?',
        )
      )
        return
    }
    edit((d) => {
      if (mode) {
        if (value) d.templates[i] = value
        else delete d.templates[i]
        d.settings.me = { ...s, anchor: s.anchor || w }
        ready(d, w, true)
        if (week !== w && !d.weeks[week]?.manual) d.weeks[week] = generate(d, week)
      }
      if (!mode || d.weeks[week]?.manual) {
        const target = d.weeks[week] ?? structuredClone(selected)
        target.manual = true
        target.days[i] = value
        d.weeks[week] = target
      }
    })
    set(undefined)
    notify('Planning opgeslagen')
  }
  async function find(commit = false) {
    wait(true)
    try {
      if (status !== 'Gesynchroniseerd') throw Error('Synchroniseer eerst je trainingen.')
      const r = await calendarWeek(data, week, commit, commit ? proposal : undefined)
      if (commit) {
        display(undefined)
        notify(r.added.length + ' trainingen ingepland')
        retryCalendar()
        go('Home')
      } else display(r)
    } catch (e) {
      notify((e as Error).message)
      display(undefined)
    } finally {
      wait(false)
    }
  }
  return (
    <div className="stack">
      <div className="row">
        <h1>Planning</h1>
        <button className="icon outline" aria-label="Variatie" onClick={() => toggle(true)}>
          <Settings2 />
        </button>
      </div>
      <WeekNav week={week} on={(v) => select(add(v, i))} />
      <CalendarStatus />
      {later && !draft && !selected.pause && (
        <Board key={week} week={week} selected={selected} focus={i} select={(n) => select(add(week, n))} />
      )}
      <div className="planner">
        <div className="panel roster">
          {days.map((name, n) => {
            const a = selected.days[n]
            return (
              <button key={name} aria-pressed={i === n} onClick={() => select(add(week, n))}>
                <b>
                  {name.slice(0, 2)} {+add(week, n).slice(-2)}
                </b>
                <span>{selected.pause ? 'Pauze' : a?.name || 'Rustdag'}</span>
              </button>
            )
          })}
        </div>
        <div className="panel stack">
          <div className="row">
            <h2>{fmt(k)}</h2>
            {later && !draft && (
              <button
                className="icon"
                aria-label="Dag bewerken"
                onClick={() => {
                  scope(week === w && !selected.manual)
                  set(structuredClone(p || blank()))
                }}
              >
                <SquarePen />
              </button>
            )}
          </div>
          {draft ? (
            <>
              <label>
                Toepassen op
                <select value={mode ? 'all' : 'one'} onChange={(e) => scope(e.target.value === 'all')}>
                  <option value="all">Vast rooster vanaf de huidige week</option>
                  <option value="one">Alleen deze datum</option>
                </select>
              </label>
              <Editor plan={draft} set={set} />
              <small>
                {duration(draft, data)} min training · {duration(draft, data) + overhead(s)} min met reis en
                omkleden
              </small>
              <button
                className="primary"
                disabled={!draft.name.trim() || !draft.items.length}
                onClick={() => save(draft)}
              >
                Training opslaan
              </button>
              <div className="row">
                <button className="link" onClick={() => set(undefined)}>
                  Annuleren
                </button>
                <button className="link" onClick={() => save(null)}>
                  Maak rustdag
                </button>
              </div>
            </>
          ) : p && !selected.pause ? (
            <>
              <h3>{p.name}</h3>
              <PlanInfo p={p} />
              {p.items.map((x, n) => (
                <div key={n} className="row">
                  <div>
                    <b>{x.name}</b>
                    <small>{prescription(x)}</small>
                  </div>
                  <DemoButton exercise={x} />
                </div>
              ))}
              <small>
                {s.there} min heen · {s.before} min omkleden · {duration(p, data)} min trainen · {s.after} min
                omkleden · {s.back} min terug
              </small>
              {(bookings[k] || calendarStatus) && <b>{bookings[k] || calendarStatus}</b>}
              <Start p={p} planned={k === day} label={k === day ? 'Start training' : 'Start als extra'} />
            </>
          ) : (
            <>
              <h3>{selected.pause ? 'Pauzeweek' : 'Rustdag'}</h3>
              {later && !selected.pause && (
                <>
                  <button
                    className="primary"
                    onClick={() => {
                      scope(week === w && !selected.manual)
                      set(blank())
                    }}
                  >
                    <Plus />
                    Training maken
                  </button>
                  <label>
                    Of kies een training
                    <select
                      value=""
                      onChange={(e) => {
                        scope(week === w && !selected.manual)
                        set(
                          e.target.value.startsWith('s:')
                            ? starter(+e.target.value.slice(2), s)
                            : data.templates[e.target.value],
                        )
                      }}
                    >
                      <option value="" disabled>
                        Kies uit bibliotheek
                      </option>
                      {Object.entries(data.templates).map(([id, a]) => (
                        <option key={id} value={id}>
                          {a.name}
                        </option>
                      ))}
                      {starters.map(([name], j) => (
                        <option key={j} value={'s:' + j}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
            </>
          )}
        </div>
      </div>
      {later && (
        <>
          <button className="secondary" onClick={() => show(true)}>
            <Sparkles />
            Weekrooster voorstellen
          </button>
          <div className="panel stack">
            <Toggle
              title="Pauzeweek voor herstel of vakantie"
              value={selected.pause}
              on={(pause) =>
                edit((d) => {
                  d.weeks[week] = { ...selected, pause, manual: true }
                })
              }
            />
            {selected.manual && (
              <button
                className="link"
                onClick={() => {
                  if (confirm('Vervang deze aangepaste week door je vaste schema?'))
                    edit((d) => {
                      d.weeks[week] = generate(d, week)
                    })
                }}
              >
                Herstel vast rooster
              </button>
            )}
            {(!s.auto || !s.calendar || guest) && (
              <button
                disabled={busy}
                className="secondary"
                onClick={() => (guest || !s.calendar ? go('Instellingen') : void find())}
              >
                <CalendarCheck />
                {busy
                  ? 'Even geduld…'
                  : guest || !s.calendar
                    ? 'Koppel Morwin Calendar'
                    : 'Zoek vrije momenten'}
              </button>
            )}
          </div>
        </>
      )}
      {proposal && (
        <Dialog title="Morwin Calendar" close={() => display(undefined)}>
          {Object.entries(proposal.lines).map(([day, line]) => (
            <div key={day}>
              <b>{fmt(day)}</b>
              <p>{line}</p>
            </div>
          ))}
          {!proposal.added.length ? (
            <p>Geen nieuwe blokken beschikbaar.</p>
          ) : (
            <button disabled={busy} className="primary" onClick={() => void find(true)}>
              Voeg toe aan agenda
            </button>
          )}
        </Dialog>
      )}
      {suggest && (
        <Dialog title="Voorstel voor je vaste rooster" close={() => show(false)}>
          {[1, 2, 3].map((n, j) => (
            <PlanRow
              key={n}
              p={starter(n, s)}
              extra={<strong>{days[j * 2]}</strong>}
              click={() => {
                show(false)
                choose(add(week, j * 2))
                set(starter(n, s))
              }}
            />
          ))}
          <small>Overige dagen zijn rustdagen. Dit vervangt je vaste rooster vanaf de huidige week.</small>
          <button
            className="primary"
            onClick={() => {
              edit((d) => {
                days.forEach((_, i) => delete d.templates[i])
                ;[1, 2, 3].forEach((n, j) => (d.templates[j * 2] = starter(n, s)))
                d.settings.me = { ...s, anchor: w }
                ready(d, w, true)
              })
              select(w)
              show(false)
            }}
          >
            Voorstel gebruiken
          </button>
        </Dialog>
      )}
      {tune && (
        <Dialog title="Wekelijkse variatie" close={() => toggle(false)}>
          <Variation />
        </Dialog>
      )}
    </div>
  )
}
